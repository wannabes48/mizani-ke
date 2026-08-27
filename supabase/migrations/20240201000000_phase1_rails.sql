CREATE TYPE offer_status AS ENUM ('pending', 'accepted', 'declined', 'expired');

CREATE TABLE financing_offers (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  lender_account_id uuid NOT NULL REFERENCES lender_accounts(id),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  credit_score_id uuid NOT NULL REFERENCES credit_scores(id),
  offer_amount integer NOT NULL,      -- KES cents
  interest_rate_bps integer NOT NULL, -- basis points, e.g. 1500 = 15%
  term_days integer NOT NULL,
  status offer_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);

CREATE TABLE manual_adjustments (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  ledger_transaction_id uuid NOT NULL REFERENCES ledger_transactions(id),
  admin_user_id uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE financing_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE manual_adjustments ENABLE ROW LEVEL SECURITY;

-- Allow orphaned transactions for manual reconciliation
ALTER TABLE ledger_transactions ALTER COLUMN organization_id DROP NOT NULL;
