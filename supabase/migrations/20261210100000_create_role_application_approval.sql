-- Role applications: applicants submit evidence; privileged roles are granted only after admin approval.
CREATE TABLE IF NOT EXISTS public.role_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  requested_role public.app_role NOT NULL CHECK (requested_role IN ('booster', 'marketer', 'employee')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'needs_changes', 'approved', 'rejected')),
  experience_years numeric(4,1) NOT NULL DEFAULT 0 CHECK (experience_years >= 0 AND experience_years <= 80),
  skill_level text NOT NULL CHECK (skill_level IN ('beginner', 'intermediate', 'advanced', 'expert')),
  skills text[] NOT NULL DEFAULT '{}',
  experience_summary text NOT NULL CHECK (char_length(trim(experience_summary)) BETWEEN 30 AND 5000),
  availability text,
  portfolio_urls text[] NOT NULL DEFAULT '{}',
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(social_links) = 'object'),
  additional_answers jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(additional_answers) = 'object'),
  reviewer_note text,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT role_application_review_consistency CHECK (
    (status IN ('approved', 'rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
    OR status IN ('pending', 'needs_changes')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS role_applications_one_active_per_role
  ON public.role_applications(user_id, requested_role)
  WHERE status IN ('pending', 'needs_changes', 'approved');

CREATE INDEX IF NOT EXISTS role_applications_review_queue
  ON public.role_applications(status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.role_application_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.role_applications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  object_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  content_type text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.role_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_application_evidence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Applicants read own role applications"
  ON public.role_applications FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Applicants submit role applications"
  ON public.role_applications FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND requested_role IN ('booster', 'marketer', 'employee')
  );

CREATE POLICY "Applicants edit applications awaiting review"
  ON public.role_applications FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND status IN ('pending', 'needs_changes'))
  WITH CHECK (user_id = (SELECT auth.uid()) AND status IN ('pending', 'needs_changes'));

CREATE POLICY "Admins manage role applications"
  ON public.role_applications FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Applicants read own application evidence"
  ON public.role_application_evidence FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Applicants attach evidence to own pending application"
  ON public.role_application_evidence FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND object_path LIKE (SELECT auth.uid())::text || '/' || application_id::text || '/%'
    AND content_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
    AND char_length(file_name) BETWEEN 1 AND 255
    AND EXISTS (
      SELECT 1 FROM public.role_applications a
      WHERE a.id = application_id
        AND a.user_id = (SELECT auth.uid())
        AND a.status IN ('pending', 'needs_changes')
    )
  );

CREATE POLICY "Admins manage role application evidence"
  ON public.role_application_evidence FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- Private bucket: evidence is never publicly readable.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'role-application-evidence',
  'role-application-evidence',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 10485760,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Applicants upload evidence into own folder"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'role-application-evidence'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "Applicants read own evidence files"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'role-application-evidence'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "Admins read role application evidence files"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'role-application-evidence'
    AND public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

CREATE OR REPLACE FUNCTION public.guard_role_application_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.user_id IS DISTINCT FROM (SELECT auth.uid())
         OR NEW.status <> 'pending'
         OR NEW.reviewed_by IS NOT NULL
         OR NEW.reviewed_at IS NOT NULL THEN
        RAISE EXCEPTION 'Invalid role application submission';
      END IF;
    ELSE
      IF NEW.user_id IS DISTINCT FROM OLD.user_id
         OR NEW.requested_role IS DISTINCT FROM OLD.requested_role
         OR NEW.status IS DISTINCT FROM OLD.status
         OR NEW.reviewer_note IS DISTINCT FROM OLD.reviewer_note
         OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
         OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at THEN
        RAISE EXCEPTION 'Applicants cannot change role, review status, or reviewer fields';
      END IF;
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER role_applications_guard_changes
  BEFORE INSERT OR UPDATE ON public.role_applications
  FOR EACH ROW EXECUTE FUNCTION public.guard_role_application_changes();

CREATE OR REPLACE FUNCTION public.grant_approved_role_application()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
    IF NOT public.has_role(NEW.reviewed_by, 'admin'::public.app_role) THEN
      RAISE EXCEPTION 'Only an administrator can approve a role application';
    END IF;

    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.user_id, NEW.requested_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER role_applications_grant_role
  AFTER UPDATE OF status ON public.role_applications
  FOR EACH ROW EXECUTE FUNCTION public.grant_approved_role_application();

COMMENT ON TABLE public.role_applications IS
  'Applications for booster, marketer, and employee roles. Privileged role assignment occurs only after administrator approval.';
COMMENT ON TABLE public.role_application_evidence IS
  'Private evidence metadata for role applications; files live in the private role-application-evidence storage bucket.';
