-- Update the immutability trigger to allow status updates but block core data changes

CREATE OR REPLACE FUNCTION prevent_collection_event_update()
RETURNS TRIGGER AS $$
BEGIN
  -- We allow status updates (e.g., from pending to verified via webhook)
  -- But we block any updates to the core transaction data
  IF OLD.seller_org_id != NEW.seller_org_id OR 
     OLD.buyer_org_id != NEW.buyer_org_id OR 
     OLD.total_amount != NEW.total_amount OR
     OLD.source_type != NEW.source_type THEN
    RAISE EXCEPTION 'Cannot modify core collection_event data once created. Use correction events instead.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
