BEGIN;

ALTER TABLE public.user_sessions
  ADD COLUMN application_id uuid;

DO $$
DECLARE
  historical_application_id uuid;
BEGIN
  SELECT id INTO historical_application_id
  FROM public.applications
  WHERE code = 'app_aim';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cannot migrate user sessions: application app_aim does not exist';
  END IF;

  UPDATE public.user_sessions
  SET application_id = historical_application_id
  WHERE application_id IS NULL;
END;
$$;

ALTER TABLE public.user_sessions
  ALTER COLUMN application_id SET NOT NULL,
  ADD CONSTRAINT fk_user_sessions_application
    FOREIGN KEY (application_id) REFERENCES public.applications(id);

CREATE INDEX idx_user_sessions_application
  ON public.user_sessions (application_id);

COMMIT;
