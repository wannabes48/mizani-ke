CREATE TABLE score_overrides (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  admin_user_id uuid NOT NULL REFERENCES users(id),
  previous_score integer NOT NULL,
  new_score integer NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE score_overrides ENABLE ROW LEVEL SECURITY;
