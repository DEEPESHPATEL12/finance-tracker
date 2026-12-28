-- Safe to run more than once.

-- One row per supported currency: how many units one US dollar buys.
CREATE TABLE IF NOT EXISTS exchange_rates (
  currency CHAR(3) PRIMARY KEY,
  per_usd  NUMERIC(18,8) NOT NULL CHECK (per_usd > 0),
  rate_date DATE  -- NULL while the approximate starting rates below are in use
);

-- Approximate starting rates, so the app works before its first online update.
INSERT INTO exchange_rates (currency, per_usd) VALUES
  ('USD', 1), ('INR', 88), ('EUR', 0.88), ('GBP', 0.76), ('CAD', 1.39)
ON CONFLICT (currency) DO NOTHING;

CREATE TABLE IF NOT EXISTS users (
  id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(254) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  currency      CHAR(3)      NOT NULL DEFAULT 'INR' REFERENCES exchange_rates(currency), -- totals are shown in this
  income_goal   NUMERIC(14,2) CHECK (income_goal > 0),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wallets (
  id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id         INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            VARCHAR(40) NOT NULL,
  type            VARCHAR(10) NOT NULL CHECK (type IN ('bank', 'cash', 'card', 'upi', 'savings')),
  currency        CHAR(3) NOT NULL REFERENCES exchange_rates(currency),
  last4           CHAR(4) CHECK (last4 ~ '^[0-9]{4}$'),
  opening_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, name),
  UNIQUE (id, user_id)
);

CREATE TABLE IF NOT EXISTS categories (
  id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name           VARCHAR(40) NOT NULL,
  kind           VARCHAR(7) NOT NULL CHECK (kind IN ('income', 'expense')),
  monthly_budget NUMERIC(14,2) CHECK (monthly_budget > 0),
  UNIQUE (user_id, kind, name),
  UNIQUE (id, user_id, kind),
  CHECK (kind = 'expense' OR monthly_budget IS NULL)
);

-- The composite foreign keys make the database itself guarantee that a
-- transaction's wallet and category belong to the same user, and that an
-- expense can never be filed under an income category.
CREATE TABLE IF NOT EXISTS transactions (
  id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wallet_id   INT NOT NULL,
  category_id INT NOT NULL,
  kind        VARCHAR(7) NOT NULL CHECK (kind IN ('income', 'expense')),
  amount      NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  note        VARCHAR(140) NOT NULL DEFAULT '',
  occurred_on DATE NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (wallet_id, user_id) REFERENCES wallets (id, user_id),
  FOREIGN KEY (category_id, user_id, kind) REFERENCES categories (id, user_id, kind)
);

CREATE TABLE IF NOT EXISTS transfers (
  id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_wallet_id INT NOT NULL,
  to_wallet_id   INT NOT NULL,
  amount         NUMERIC(14,2) NOT NULL CHECK (amount > 0),          -- leaves, in the sender's currency
  received       NUMERIC(14,2) NOT NULL CHECK (received > 0),        -- arrives, in the receiver's currency
  occurred_on    DATE NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (from_wallet_id <> to_wallet_id),
  FOREIGN KEY (from_wallet_id, user_id) REFERENCES wallets (id, user_id),
  FOREIGN KEY (to_wallet_id, user_id) REFERENCES wallets (id, user_id)
);

CREATE TABLE IF NOT EXISTS goals (
  id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          VARCHAR(60) NOT NULL,
  target_amount NUMERIC(14,2) NOT NULL CHECK (target_amount > 0),
  saved_amount  NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (saved_amount >= 0),
  target_date   DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS transactions_user_date ON transactions (user_id, occurred_on DESC, id DESC);
CREATE INDEX IF NOT EXISTS transactions_wallet    ON transactions (wallet_id, occurred_on);
CREATE INDEX IF NOT EXISTS transactions_category  ON transactions (category_id, occurred_on);
CREATE INDEX IF NOT EXISTS transfers_user_date    ON transfers (user_id, occurred_on DESC);
CREATE INDEX IF NOT EXISTS transfers_from         ON transfers (from_wallet_id);
CREATE INDEX IF NOT EXISTS transfers_to           ON transfers (to_wallet_id);
CREATE INDEX IF NOT EXISTS goals_user             ON goals (user_id);

-- Every change to a wallet as one signed amount, in that wallet's currency.
CREATE OR REPLACE VIEW movements AS
SELECT user_id, wallet_id, occurred_on, CASE kind WHEN 'income' THEN amount ELSE -amount END AS amount FROM transactions
UNION ALL
SELECT user_id, from_wallet_id, occurred_on, -amount FROM transfers
UNION ALL
SELECT user_id, to_wallet_id, occurred_on, received FROM transfers;

-- Multiply an amount in any currency by to_base to get the user's main currency.
CREATE OR REPLACE VIEW user_rates AS
SELECT u.id AS user_id, r.currency, base.per_usd / r.per_usd AS to_base
FROM users u
JOIN exchange_rates base ON base.currency = u.currency
CROSS JOIN exchange_rates r;

-- Balances are always calculated from the records, never stored, so they
-- cannot drift out of step with the transactions.
CREATE OR REPLACE VIEW wallet_balances AS
SELECT w.id AS wallet_id, w.user_id, w.currency, w.opening_balance,
       w.opening_balance + COALESCE((SELECT SUM(m.amount) FROM movements m WHERE m.wallet_id = w.id), 0) AS balance
FROM wallets w;
