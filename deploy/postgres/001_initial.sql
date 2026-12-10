BEGIN;
CREATE TABLE IF NOT EXISTS accounts(name text PRIMARY KEY, digest text NOT NULL, revision bigint NOT NULL DEFAULT 0 CHECK(revision >= 0), save jsonb, backup jsonb);
CREATE TABLE IF NOT EXISTS sessions(token text PRIMARY KEY, name text NOT NULL REFERENCES accounts(name) ON DELETE CASCADE, expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS releases(id text, version text, manifest jsonb NOT NULL, files jsonb NOT NULL, state text NOT NULL CHECK(state IN ('draft','published')), PRIMARY KEY(id,version));
CREATE TABLE IF NOT EXISTS publications(id text PRIMARY KEY, version text NOT NULL, prior text, FOREIGN KEY(id,version) REFERENCES releases(id,version));
CREATE TABLE IF NOT EXISTS scores(category text NOT NULL, run text PRIMARY KEY, nickname text NOT NULL, seconds double precision NOT NULL CHECK(seconds>0), deaths integer NOT NULL CHECK(deaths>=0));
CREATE INDEX IF NOT EXISTS scores_category_seconds ON scores(category,seconds);
COMMIT;
