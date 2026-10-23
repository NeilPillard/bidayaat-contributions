drop policy if exists "Class members can read assigned missions" on public.classroom_missions;
drop policy if exists "Members can read their mission progress" on public.classroom_mission_assignments;
revoke select on public.classroom_missions, public.classroom_mission_assignments from authenticated, anon, public;
