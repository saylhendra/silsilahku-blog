-- Run ONCE as a database admin, e.g.:
--   psql "<admin connection>" -v app_password="'<strong password>'" -f deploy/create-db-role.sql
-- Creates a least-privilege role that owns only the silsilahku database.
CREATE ROLE silsilahku_app LOGIN PASSWORD :app_password NOSUPERUSER NOCREATEDB NOCREATEROLE;
ALTER DATABASE silsilahku_db OWNER TO silsilahku_app;
REVOKE ALL ON DATABASE silsilahku_db FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE silsilahku_db TO silsilahku_app;
\connect silsilahku_db
ALTER SCHEMA public OWNER TO silsilahku_app;
