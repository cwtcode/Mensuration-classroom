CREATE TABLE IF NOT EXISTS mensuration_teachers (
  owner text PRIMARY KEY,
  username text NOT NULL,
  username_key text NOT NULL UNIQUE,
  password text NOT NULL,
  must_change boolean NOT NULL DEFAULT true,
  failed integer NOT NULL DEFAULT 0,
  locked_until bigint
);
ALTER TABLE mensuration_sessions DROP CONSTRAINT IF EXISTS mensuration_sessions_role_check;
ALTER TABLE mensuration_sessions ADD CONSTRAINT mensuration_sessions_role_v2 CHECK (role IN ('student','teacher','admin'));
