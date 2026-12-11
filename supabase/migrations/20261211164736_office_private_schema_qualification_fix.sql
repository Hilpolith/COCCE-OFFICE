-- Correct schema qualification for private Office authorization helpers.
-- The private helpers live in office_private, not public.office_private.
CREATE OR REPLACE FUNCTION public.office_list_member_titles(p_workspace_id uuid)
RETURNS TABLE(user_id uuid, job_title text)
LANGUAGE plpgsql
STABLE
SET search_path TO ''
AS $function$
BEGIN
  IF NOT office_private.is_active_member(p_workspace_id) THEN
    RAISE EXCEPTION 'Active workspace membership required';
  END IF;
  RETURN QUERY
  SELECT m.user_id, m.job_title
  FROM public.office_memberships AS m
  WHERE m.workspace_id = p_workspace_id
  ORDER BY m.joined_at, m.user_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.office_list_member_titles(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.office_list_member_titles(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.office_create_invitation(
  p_workspace_id uuid, p_invitee_id uuid, p_role text, p_job_title text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_workspace_name text;
  v_invitation_id uuid;
  v_job_title text := btrim(coalesce(p_job_title, ''));
BEGIN
  IF NOT office_private.is_admin(p_workspace_id) THEN
    RAISE EXCEPTION 'Workspace administrator access required';
  END IF;
  UPDATE public.office_invitations
  SET status = 'revoked'
  WHERE workspace_id = p_workspace_id AND invitee_id = p_invitee_id
    AND status = 'pending' AND expires_at <= now();
  IF p_role IS NULL OR p_role NOT IN ('admin', 'member') THEN
    RAISE EXCEPTION 'Invitation role must be admin or member';
  END IF;
  IF p_job_title IS NULL OR char_length(v_job_title) > 80
     OR p_job_title ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'Job title must be plain text up to 80 characters';
  END IF;
  IF p_role = 'admin' AND NOT EXISTS (
    SELECT 1 FROM public.office_memberships AS m
    WHERE m.workspace_id = p_workspace_id AND m.user_id = auth.uid()
      AND m.role = 'owner' AND m.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Only the workspace owner can invite administrators';
  END IF;
  IF p_invitee_id IS NULL OR p_invitee_id = v_actor THEN
    RAISE EXCEPTION 'Choose another COCCE user';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users AS u WHERE u.id = p_invitee_id) THEN
    RAISE EXCEPTION 'That COCCE account could not be found';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.office_memberships AS m
    WHERE m.workspace_id = p_workspace_id AND m.user_id = p_invitee_id
  ) THEN
    RAISE EXCEPTION 'That user already has a workspace membership; an administrator must restore suspended members';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.office_invitations AS i
    WHERE i.workspace_id = p_workspace_id AND i.invitee_id = p_invitee_id
      AND i.status = 'pending' AND i.expires_at > now()
  ) THEN
    RAISE EXCEPTION 'A pending invitation already exists';
  END IF;
  SELECT w.name INTO v_workspace_name
  FROM public.office_workspaces AS w WHERE w.id = p_workspace_id;
  INSERT INTO public.office_invitations (
    workspace_id, workspace_name_snapshot, inviter_id, invitee_id, role, job_title
  ) VALUES (
    p_workspace_id, v_workspace_name, v_actor, p_invitee_id, p_role, v_job_title
  ) RETURNING id INTO v_invitation_id;
  INSERT INTO public.office_notifications (workspace_id, recipient_id, actor_id, kind, payload)
  VALUES (
    p_workspace_id, p_invitee_id, v_actor, 'invitation',
    jsonb_build_object('workspace_name', v_workspace_name, 'role', p_role,
      'job_title', v_job_title, 'invitation_id', v_invitation_id)
  );
  RETURN v_invitation_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.office_create_invitation(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.office_create_invitation(uuid, uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.office_set_workspace_ai_enabled(
  p_workspace_id uuid, p_enabled boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  IF p_enabled IS NULL THEN
    RAISE EXCEPTION 'Choose whether workspace AI is enabled';
  END IF;
  IF NOT office_private.is_admin(p_workspace_id) THEN
    RAISE EXCEPTION 'Workspace administrator access required';
  END IF;
  UPDATE public.office_workspaces
  SET ai_enabled = p_enabled
  WHERE id = p_workspace_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace not found'; END IF;
  INSERT INTO public.office_notifications (workspace_id, recipient_id, actor_id, kind, payload)
  SELECT p_workspace_id, m.user_id, v_actor, 'ai_setting_changed',
    jsonb_build_object('ai_enabled', p_enabled)
  FROM public.office_memberships AS m
  WHERE m.workspace_id = p_workspace_id
    AND m.status = 'active' AND m.user_id <> v_actor;
END;
$function$;
REVOKE ALL ON FUNCTION public.office_set_workspace_ai_enabled(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.office_set_workspace_ai_enabled(uuid, boolean) TO authenticated;
