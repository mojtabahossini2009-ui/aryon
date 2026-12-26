BEGIN;

-- Private study tasks, separate from shared daily tasks.
CREATE TABLE IF NOT EXISTS public.study_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(250) NOT NULL,
    subject VARCHAR(150) NOT NULL DEFAULT '',
    due_date DATE NOT NULL,
    done BOOLEAN NOT NULL DEFAULT FALSE,
    kind VARCHAR(40) NOT NULL DEFAULT 'تکلیف',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_study_tasks_user_due
ON public.study_tasks(user_id, due_date);

-- Private notes used by the study and personal notes screen.
CREATE TABLE IF NOT EXISTS public.study_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    tag VARCHAR(60) NOT NULL DEFAULT 'عمومی',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_study_notes_user_updated
ON public.study_notes(user_id, updated_at DESC);

-- Saved versions of the generated study plan.
CREATE TABLE IF NOT EXISTS public.study_plan_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL DEFAULT 'برنامه مطالعاتی',
    daily_available_hours INTEGER NOT NULL DEFAULT 3,
    plan_content JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT study_plan_snapshots_hours_check
        CHECK (daily_available_hours BETWEEN 1 AND 8),
    CONSTRAINT study_plan_snapshots_content_check
        CHECK (jsonb_typeof(plan_content) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_study_plan_snapshots_user_created
ON public.study_plan_snapshots(user_id, created_at DESC);

-- Idempotency ledger: one-time import of the old browser data.
CREATE TABLE IF NOT EXISTS public.study_migrations (
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    migration_key VARCHAR(100) NOT NULL,
    migrated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, migration_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.study_tasks, public.study_notes, public.study_plan_snapshots, public.study_migrations
TO aryon_app;

COMMIT;
