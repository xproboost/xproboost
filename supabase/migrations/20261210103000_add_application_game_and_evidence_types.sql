-- Extend role applications with game/account selection and typed private evidence.
ALTER TABLE public.role_application_evidence
  ADD COLUMN IF NOT EXISTS evidence_type text NOT NULL DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS game_id uuid REFERENCES public.games(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS retention_until timestamptz;

ALTER TABLE public.role_application_evidence
  DROP CONSTRAINT IF EXISTS role_application_evidence_type_check;

ALTER TABLE public.role_application_evidence
  ADD CONSTRAINT role_application_evidence_type_check
  CHECK (evidence_type IN (
    'profile_photo',
    'identity_document',
    'selfie_with_identity',
    'brand_verification',
    'game_account_proof',
    'portfolio',
    'other'
  ));

UPDATE public.role_application_evidence
SET retention_until = created_at + interval '90 days'
WHERE retention_until IS NULL;

ALTER TABLE public.role_application_evidence
  ALTER COLUMN retention_until SET DEFAULT (now() + interval '90 days');

CREATE TABLE IF NOT EXISTS public.role_application_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.role_applications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
  account_identifier text NOT NULL CHECK (char_length(trim(account_identifier)) BETWEEN 2 AND 120),
  account_level text,
  account_region text,
  account_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, game_id),
  UNIQUE (id, application_id, user_id)
);

CREATE INDEX IF NOT EXISTS role_application_games_by_user
  ON public.role_application_games(user_id, application_id);

ALTER TABLE public.role_application_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Applicants read own selected games"
  ON public.role_application_games FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Applicants select games for own active applications"
  ON public.role_application_games FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.role_applications a
      WHERE a.id = application_id
        AND a.user_id = (SELECT auth.uid())
        AND a.requested_role = 'booster'::public.app_role
        AND a.status IN ('pending', 'needs_changes')
    )
    AND EXISTS (
      SELECT 1 FROM public.games g
      WHERE g.id = game_id AND g.is_active = true
    )
  );

CREATE POLICY "Applicants update own selected games before review"
  ON public.role_application_games FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.role_applications a
      WHERE a.id = application_id
        AND a.user_id = (SELECT auth.uid())
        AND a.status IN ('pending', 'needs_changes')
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.role_applications a
      WHERE a.id = application_id
        AND a.user_id = (SELECT auth.uid())
        AND a.status IN ('pending', 'needs_changes')
    )
    AND EXISTS (
      SELECT 1 FROM public.games g
      WHERE g.id = game_id AND g.is_active = true
    )
  );

CREATE POLICY "Applicants delete own selected games before review"
  ON public.role_application_games FOR DELETE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.role_applications a
      WHERE a.id = application_id
        AND a.user_id = (SELECT auth.uid())
        AND a.status IN ('pending', 'needs_changes')
    )
  );

CREATE POLICY "Admins manage selected application games"
  ON public.role_application_games FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- Keep evidence attached to the same application, user and selected game.
CREATE OR REPLACE FUNCTION public.guard_role_application_evidence()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT public.has_role((SELECT auth.uid()), 'admin'::public.app_role) THEN
    IF NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
      RAISE EXCEPTION 'Evidence owner must match the signed-in user';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.role_applications a
      WHERE a.id = NEW.application_id
        AND a.user_id = NEW.user_id
        AND a.status IN ('pending', 'needs_changes')
    ) THEN
      RAISE EXCEPTION 'Evidence can only be attached to your active application';
    END IF;

    IF NEW.game_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.role_application_games ag
      WHERE ag.application_id = NEW.application_id
        AND ag.user_id = NEW.user_id
        AND ag.game_id = NEW.game_id
    ) THEN
      RAISE EXCEPTION 'Game evidence must belong to a game selected in this application';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER role_application_evidence_guard
  BEFORE INSERT OR UPDATE ON public.role_application_evidence
  FOR EACH ROW EXECUTE FUNCTION public.guard_role_application_evidence();

COMMENT ON COLUMN public.role_application_evidence.evidence_type IS
  'Evidence classification. Identity documents and selfie-with-identity files are sensitive and must only be reviewed through authorized private access.';
COMMENT ON COLUMN public.role_application_evidence.retention_until IS
  'Suggested deletion deadline; a scheduled retention/deletion workflow must enforce it before production launch.';
