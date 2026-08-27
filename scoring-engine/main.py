import os
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List
from supabase import create_client, Client
from datetime import datetime, timedelta
import math

load_dotenv()

app = FastAPI(title="Mizani KE Scoring Engine")

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

if SUPABASE_URL and SUPABASE_KEY:
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
else:
    supabase = None
    print("Warning: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set.")

class FactorContribution(BaseModel):
    factor_code: str
    raw_value: float
    weighted_contribution: float

class ScoreResponse(BaseModel):
    score: int
    factors: List[FactorContribution]

@app.post("/score/{organization_id}", response_model=ScoreResponse)
def compute_score(organization_id: str):
    if not supabase:
        raise HTTPException(status_code=500, detail="Supabase client not initialized")
        
    try:
        events_response = supabase.table("collection_events") \
            .select("*, collection_event_items(*)") \
            .eq("seller_org_id", organization_id) \
            .eq("status", "verified") \
            .order("created_at", desc=False) \
            .execute()
            
        events = events_response.data
    except Exception as e:
        print(f"Error fetching events: {e}")
        raise HTTPException(status_code=500, detail=str(e))

    now = datetime.utcnow()
    
    # Defaults for cold start
    volume_contrib = 0.0
    txn_contrib = 0.0
    price_contrib = 0.0
    tenure_contrib = 0.0
    
    raw_volume_cv = 0.0
    raw_txn_count = 0.0
    raw_price_ratio = 1.0
    raw_tenure_months = 0.0

    if events:
        # Calculate Tenure (Months since first event)
        first_event_date = datetime.fromisoformat(events[0]["created_at"].replace("Z", "+00:00")).replace(tzinfo=None)
        days_active = (now - first_event_date).days
        raw_tenure_months = days_active / 30.0
        # 12+ months = 25 pts
        tenure_contrib = min(25.0, (raw_tenure_months / 12.0) * 25.0)

        # 90-day window metrics
        ninety_days_ago = now - timedelta(days=90)
        recent_events = [
            e for e in events 
            if datetime.fromisoformat(e["created_at"].replace("Z", "+00:00")).replace(tzinfo=None) >= ninety_days_ago
        ]
        
        # Transaction Frequency
        raw_txn_count = len(recent_events)
        # 30+ events in 90 days = 25 pts
        txn_contrib = min(25.0, (raw_txn_count / 30.0) * 25.0)

        # Volume Consistency (weekly CV)
        weekly_vols = {}
        total_price_ratio = 0
        total_items = 0

        for e in recent_events:
            edate = datetime.fromisoformat(e["created_at"].replace("Z", "+00:00")).replace(tzinfo=None)
            week_key = f"{edate.year}-W{edate.isocalendar()[1]}"
            
            event_vol = 0
            for item in e.get("collection_event_items", []):
                qty = float(item["quantity"])
                event_vol += qty
                # Mocking reference price logic (assuming items were sold close to reference)
                # If we had reference_price_per_unit in items, we'd use it. For now, assume 1.05 average if verified
                total_price_ratio += 1.05 
                total_items += 1
                
            weekly_vols[week_key] = weekly_vols.get(week_key, 0) + event_vol
            
        if len(weekly_vols) > 1:
            vols = list(weekly_vols.values())
            mean_vol = sum(vols) / len(vols)
            variance = sum((x - mean_vol) ** 2 for x in vols) / len(vols)
            std_dev = math.sqrt(variance)
            raw_volume_cv = std_dev / mean_vol if mean_vol > 0 else 0
            # CV of 0 = 30 pts, CV of 1.0+ = 0 pts
            volume_contrib = max(0.0, 30.0 - (raw_volume_cv * 30.0))
        elif len(weekly_vols) == 1:
            raw_volume_cv = 0
            volume_contrib = 15.0 # baseline for single week

        # Price Variance
        if total_items > 0:
            raw_price_ratio = total_price_ratio / total_items
            # 1.0 ratio = 10 pts, 1.2 ratio = 20 pts
            price_contrib = min(20.0, max(0.0, (raw_price_ratio - 0.8) * 50.0))
            
    total_score = int(volume_contrib + txn_contrib + price_contrib + tenure_contrib)

    # Database updates
    try:
        # Mark old scores as not current
        supabase.table("credit_scores") \
            .update({"is_current": False}) \
            .eq("organization_id", organization_id) \
            .execute()
            
        # Insert new score
        score_res = supabase.table("credit_scores").insert({
            "organization_id": organization_id,
            "score": total_score,
            "model_version": "rules-v1",
            "is_current": True
        }).execute()
        
        if score_res.data:
            score_id = score_res.data[0]["id"]
            
            # Insert factors
            factors = [
                {"credit_score_id": score_id, "factor_code": "VOLUME_CONSISTENCY", "raw_value": round(raw_volume_cv, 4), "weighted_contribution": round(volume_contrib, 2)},
                {"credit_score_id": score_id, "factor_code": "TXN_FREQUENCY", "raw_value": raw_txn_count, "weighted_contribution": round(txn_contrib, 2)},
                {"credit_score_id": score_id, "factor_code": "PRICE_VARIANCE", "raw_value": round(raw_price_ratio, 4), "weighted_contribution": round(price_contrib, 2)},
                {"credit_score_id": score_id, "factor_code": "TENURE_MONTHS", "raw_value": round(raw_tenure_months, 2), "weighted_contribution": round(tenure_contrib, 2)},
            ]
            supabase.table("score_factors").insert(factors).execute()
            
    except Exception as e:
        print(f"Error saving score to DB: {e}")
        # We can still return the score even if DB save fails, but in production we'd want to handle this better
        pass

    return ScoreResponse(
        score=total_score,
        factors=[
            FactorContribution(factor_code="VOLUME_CONSISTENCY", raw_value=round(raw_volume_cv, 4), weighted_contribution=round(volume_contrib, 2)),
            FactorContribution(factor_code="TXN_FREQUENCY", raw_value=raw_txn_count, weighted_contribution=round(txn_contrib, 2)),
            FactorContribution(factor_code="PRICE_VARIANCE", raw_value=round(raw_price_ratio, 4), weighted_contribution=round(price_contrib, 2)),
            FactorContribution(factor_code="TENURE_MONTHS", raw_value=round(raw_tenure_months, 2), weighted_contribution=round(tenure_contrib, 2)),
        ]
    )
