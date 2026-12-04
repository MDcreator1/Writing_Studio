CREATE TABLE account_recent_projects (
  owner_id uuid NOT NULL,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  linked boolean NOT NULL DEFAULT false,
  opened_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner_id, project_id)
);
CREATE INDEX account_recent_projects_order ON account_recent_projects(owner_id,opened_at DESC);
INSERT INTO schema_migrations(version) VALUES(10);
