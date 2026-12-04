CREATE TABLE project_sessions (
  project_id uuid PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  session_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  device_name text NOT NULL,
  ip_address text NOT NULL,
  expires_at timestamptz NOT NULL
);
INSERT INTO schema_migrations(version) VALUES(9);
