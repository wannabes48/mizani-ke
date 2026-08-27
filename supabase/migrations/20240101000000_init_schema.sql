CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TYPE user_role AS ENUM ('picker', 'aggregator_owner', 'recycler', 'lender', 'admin');
CREATE TYPE org_type AS ENUM ('aggregator', 'recycler', 'lender');
CREATE TYPE source_type AS ENUM ('household_pickup', 'aggregator_sale');
CREATE TYPE event_status AS ENUM ('pending', 'verified', 'disputed', 'corrected');
CREATE TYPE ledger_direction AS ENUM ('credit', 'debit');
CREATE TYPE ledger_source AS ENUM ('mpesa', 'stripe', 'simulated', 'manual_adjustment');

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  org_type org_type NOT NULL,
  county text NOT NULL,
  contact_phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone_number text UNIQUE NOT NULL,
  full_name text NOT NULL,
  role user_role NOT NULL,
  organization_id uuid REFERENCES organizations(id),
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE material_types (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  code text UNIQUE NOT NULL,
  display_name text NOT NULL,
  unit text NOT NULL DEFAULT 'kg',
  reference_price_per_unit integer NOT NULL,
  is_ewaste boolean NOT NULL DEFAULT false
);

CREATE TABLE collection_events (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  seller_org_id uuid NOT NULL REFERENCES organizations(id),
  buyer_org_id uuid NOT NULL REFERENCES organizations(id),
  source_type source_type NOT NULL,
  status event_status NOT NULL DEFAULT 'pending',
  total_amount integer NOT NULL,
  latitude numeric,
  longitude numeric,
  photo_url text,
  correction_of_id uuid REFERENCES collection_events(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE collection_event_items (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  collection_event_id uuid NOT NULL REFERENCES collection_events(id),
  material_type_id uuid NOT NULL REFERENCES material_types(id),
  quantity numeric(10,2) NOT NULL,
  unit_price integer NOT NULL,
  line_total integer NOT NULL
);

CREATE TABLE ledger_transactions (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  collection_event_id uuid REFERENCES collection_events(id),
  direction ledger_direction NOT NULL,
  amount integer NOT NULL,
  source ledger_source NOT NULL DEFAULT 'simulated',
  external_reference text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE credit_scores (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  score integer NOT NULL CHECK (score >= 0 AND score <= 100),
  model_version text NOT NULL DEFAULT 'rules-v1',
  computed_at timestamptz NOT NULL DEFAULT now(),
  is_current boolean NOT NULL DEFAULT true
);

CREATE TABLE score_factors (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  credit_score_id uuid NOT NULL REFERENCES credit_scores(id),
  factor_code text NOT NULL,
  raw_value numeric NOT NULL,
  weighted_contribution numeric NOT NULL
);

CREATE TABLE lender_accounts (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  api_key_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE score_lookup_requests (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  lender_account_id uuid NOT NULL REFERENCES lender_accounts(id),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  credit_score_id uuid NOT NULL REFERENCES credit_scores(id),
  requested_at timestamptz NOT NULL DEFAULT now()
);

-- Trigger for append-only collection_events where core data cannot be changed
CREATE OR REPLACE FUNCTION prevent_collection_event_update()
RETURNS TRIGGER AS $$
BEGIN
  -- We allow status updates (e.g., from pending to verified)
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

CREATE TRIGGER collection_event_append_only
BEFORE UPDATE ON collection_events
FOR EACH ROW
EXECUTE FUNCTION prevent_collection_event_update();

-- Enable RLS
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_event_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE score_factors ENABLE ROW LEVEL SECURITY;

-- Note: Since we don't have a live auth context in Phase 0, we can add permissive policies for testing if needed,
-- but the prompt specifies scoping to organization_id.
-- Let's create dummy RLS for now assuming auth.jwt()->>'organization_id' works in Supabase.
-- Since the Next.js app will be used, we might need a way to bypass it or set up RLS carefully.
