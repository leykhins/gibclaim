-- Deleting a user from the Users page always failed with
--   update or delete on table "users" violates foreign key constraint
--   "users_id_fkey" on table "users"
-- public.users.id referenced auth.users.id with no ON DELETE action, and
-- Postgres checks that constraint before the on_auth_user_deleted trigger
-- gets to remove the profile row. Cascading removes the profile in the same
-- statement. on_auth_user_deleted stays; it now finds nothing to delete.
--
-- This only changes what happens once an auth account is deleted.
-- server/api/admin/delete-user.post.ts still refuses anyone with claims or
-- other history, because public.users deletes cascade on to their claims.
-- Shared database: the old app at claims.gibraltar.ca is unaffected.

alter table public.users drop constraint users_id_fkey;

alter table public.users
  add constraint users_id_fkey
  foreign key (id) references auth.users (id) on delete cascade;
