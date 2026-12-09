-- Additive mappings preserve all existing CRM records and identifiers.
CREATE TABLE store_admins (
  id {{PK}},
  store_id TEXT UNIQUE NOT NULL,
  user_id INTEGER UNIQUE NOT NULL
);
CREATE TABLE store_contacts (
  id {{PK}},
  identity_key TEXT UNIQUE NOT NULL,
  contact_id INTEGER NOT NULL
);
CREATE TABLE store_events (
  id {{PK}},
  event_key TEXT UNIQUE NOT NULL,
  entity_id TEXT NOT NULL,
  contact_id INTEGER,
  order_id INTEGER,
  deal_id INTEGER,
  created_at TEXT DEFAULT {{NOW}}
);
