-- ============================================================
-- SPAR POSM Tracker - Migration 003: Branch messaging
-- One conversation per branch between the branch and the
-- marketing team (admins + marketing users).
-- Run in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe to run more than once.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.messages (
    id SERIAL PRIMARY KEY,
    branch_id INTEGER NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    sender_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
    sender_name TEXT NOT NULL,
    sender_role TEXT NOT NULL CHECK (sender_role IN ('admin', 'user', 'branch')),
    body TEXT NOT NULL DEFAULT '',
    attachment_url TEXT,
    attachment_name TEXT,
    read_by_branch INTEGER NOT NULL DEFAULT 0,
    read_by_hq INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_messages_branch_id ON public.messages(branch_id, id);
CREATE INDEX IF NOT EXISTS idx_messages_unread_hq ON public.messages(read_by_hq) WHERE read_by_hq = 0;

-- The API server uses the service_role key (bypasses RLS); no anon access.
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
