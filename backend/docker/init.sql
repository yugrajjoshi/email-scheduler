-- Runs automatically on first container boot (fresh volume only)
-- Ensures the postgres user password is set correctly with md5 hashing
ALTER USER postgres WITH PASSWORD 'password';
