-- Create stages table
CREATE TABLE IF NOT EXISTS stages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0
);

-- Create custom_fields table
CREATE TABLE IF NOT EXISTS custom_fields (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT 'text'
);

-- Create leads table
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  location TEXT,
  campaign TEXT,
  platform TEXT,
  status TEXT REFERENCES stages(id) ON DELETE SET NULL,
  budget NUMERIC,
  notes TEXT,
  next_follow_up TIMESTAMPTZ,
  date_created TIMESTAMPTZ DEFAULT NOW(),
  custom_fields JSONB DEFAULT '{}'::jsonb
);

-- Create history_logs table
CREATE TABLE IF NOT EXISTS history_logs (
  id TEXT PRIMARY KEY,
  lead_id TEXT REFERENCES leads(id) ON DELETE CASCADE,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  type TEXT NOT NULL,
  note TEXT NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_platform ON leads(platform);
CREATE INDEX IF NOT EXISTS idx_history_logs_lead ON history_logs(lead_id);

-- Create whatsapp_templates table
CREATE TABLE IF NOT EXISTS whatsapp_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  template_text TEXT NOT NULL
);
