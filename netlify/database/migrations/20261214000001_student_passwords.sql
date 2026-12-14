-- Student accounts sign in with a username and a password.
-- Access keys are no longer used, so `secret` becomes optional and the new columns carry the credentials.
ALTER TABLE mensuration_students ALTER COLUMN secret DROP NOT NULL;
ALTER TABLE mensuration_students ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE mensuration_students ADD COLUMN IF NOT EXISTS username_key text;
ALTER TABLE mensuration_students ADD COLUMN IF NOT EXISTS password text;
ALTER TABLE mensuration_students ADD COLUMN IF NOT EXISTS must_change boolean NOT NULL DEFAULT true;
ALTER TABLE mensuration_students ADD COLUMN IF NOT EXISTS failed integer NOT NULL DEFAULT 0;
ALTER TABLE mensuration_students ADD COLUMN IF NOT EXISTS locked_until bigint;
CREATE UNIQUE INDEX IF NOT EXISTS mensuration_students_username_key ON mensuration_students(username_key);
