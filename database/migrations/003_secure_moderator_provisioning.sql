-- Public registration previously allowed a configured email address to receive
-- the moderator role without proving ownership of that email.
-- Moderators created by the protected moderator endpoint are marked verified.
WITH demoted_accounts AS (
    UPDATE app_users
       SET role = 'User'::user_role,
           approval_status = 'pending'::account_approval_status,
           token_version = token_version + 1,
           account_data = COALESCE(account_data, '{}'::jsonb) || jsonb_build_object(
               'role', 'User',
               'approvalStatus', 'pending'
           ),
           updated_at = now()
     WHERE role = 'Dev'
       AND is_verified IS NOT TRUE
    RETURNING id
)
DELETE FROM app_sessions
 WHERE user_id IN (SELECT id FROM demoted_accounts);
