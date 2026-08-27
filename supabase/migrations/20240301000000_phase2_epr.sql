-- We must commit the implicit transaction to alter enum types
COMMIT;
ALTER TYPE org_type ADD VALUE IF NOT EXISTS 'manufacturer';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'manufacturer';
BEGIN;

CREATE TYPE compliance_status AS ENUM ('draft', 'submitted', 'accepted');

CREATE TABLE epr_obligations (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  manufacturer_org_id uuid NOT NULL REFERENCES organizations(id),
  material_type_id uuid NOT NULL REFERENCES material_types(id),
  period_start date NOT NULL,
  period_end date NOT NULL,
  obligated_quantity_kg numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE epr_obligation_suppliers (
  epr_obligation_id uuid NOT NULL REFERENCES epr_obligations(id),
  recycler_org_id uuid NOT NULL REFERENCES organizations(id),
  PRIMARY KEY (epr_obligation_id, recycler_org_id)
);

ALTER TABLE collection_events ADD COLUMN epr_obligation_id uuid REFERENCES epr_obligations(id);

CREATE TABLE compliance_reports (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  epr_obligation_id uuid NOT NULL REFERENCES epr_obligations(id),
  reported_quantity_kg numeric(12,2) NOT NULL DEFAULT 0,
  status compliance_status NOT NULL DEFAULT 'draft',
  export_url text,
  generated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE epr_obligations ENABLE ROW LEVEL SECURITY;
ALTER TABLE epr_obligation_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_reports ENABLE ROW LEVEL SECURITY;

-- Note: The permissive RLS policy from Phase 1 covers all tables automatically 
-- due to its syntax: CREATE POLICY "Allow all" ON table FOR ALL USING (true);
-- But we need to explicitly create it for these new tables just in case.

CREATE POLICY "Allow all operations for everyone" ON epr_obligations FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations for everyone" ON epr_obligation_suppliers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations for everyone" ON compliance_reports FOR ALL USING (true) WITH CHECK (true);
