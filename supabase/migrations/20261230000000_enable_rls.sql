-- Enable Row Level Security (RLS) on all tables in schema public.
-- Because OPERASIONAL KERMA accesses PostgreSQL exclusively through its Express/Prisma backend
-- (using the database owner role, which bypasses RLS), leaving no anon/authenticated policies
-- denies all direct public access via Supabase Data API (PostgREST) without affecting the app.

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'roles',
    'permissions',
    'role_permissions',
    'users',
    'activity_types',
    'personnel',
    'countries',
    'locations',
    'venues',
    'counterparts',
    'activities',
    'activity_personnel',
    'activity_counterparts',
    'activity_documents',
    'activity_reports',
    'activity_report_documents',
    'activity_documentation',
    'activity_reviews',
    'activity_timeline',
    'counterpart_archives',
    'archive_documents',
    'archive_activity_relations',
    'notifications',
    'audit_logs',
    'system_settings'
  ]
  LOOP
    IF EXISTS (
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    END IF;
  END LOOP;
END $$;
