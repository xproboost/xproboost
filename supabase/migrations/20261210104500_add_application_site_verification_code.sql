-- Per-application challenge for proving the applicant is interacting with the genuine Xpro BOOST site.
ALTER TABLE public.role_applications
  ADD COLUMN IF NOT EXISTS site_verification_code text
  NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

CREATE UNIQUE INDEX IF NOT EXISTS role_applications_site_verification_code_key
  ON public.role_applications(site_verification_code);

COMMENT ON COLUMN public.role_applications.site_verification_code IS
  'One-time display challenge for the applicant to include beside the Xpro BOOST name in their verification photo. This is not an identity verification guarantee.';
