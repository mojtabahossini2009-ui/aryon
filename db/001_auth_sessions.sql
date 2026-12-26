-- Run once in pgAdmin Query Tool while connected to database: aryon
BEGIN;

CREATE TABLE IF NOT EXISTS public.auth_sessions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id ON public.auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON public.auth_sessions(expires_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.auth_sessions TO aryon_app;
GRANT USAGE, SELECT ON SEQUENCE public.auth_sessions_id_seq TO aryon_app;

COMMIT;
