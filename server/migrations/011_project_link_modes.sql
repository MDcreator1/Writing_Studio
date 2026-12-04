CREATE TABLE project_link_modes (
  project_id uuid PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  cloud_only boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX project_link_modes_owner ON project_link_modes(owner_id);
INSERT INTO schema_migrations(version) VALUES(11);
