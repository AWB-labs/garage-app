-- Who added a log entry.
--
-- Until now nothing in this schema tied a service record, issue, note or
-- mileage log to the person who entered it, only to the car it belongs to.
-- That is exactly right for a garage of one and wrong the moment a car is
-- shared: two people logging work on the same car produce one history in
-- which neither can tell who did what.
--
-- Three decisions here are load bearing.
--
-- 1. created_by is deliberately NOT a foreign key to profiles, the same
--    decision as issues.resolved_by_service_id. A references clause needs an
--    ON DELETE action and both candidates are traps. Cascade would delete a
--    car's history when a member deletes their account, which is the opposite
--    of what the owner wants. Set null performs an UPDATE on this table as
--    part of the referential action, and that UPDATE fires the BEFORE UPDATE
--    trigger below, which would restore the value the action just cleared and
--    leave the row pointing at a profile that no longer exists: a foreign key
--    violation raised from inside a cascade, which is how account deletion
--    broke once already (see "Cascading deletes fire your triggers as
--    somebody else" in SUPABASE.md).
--
--    The column cannot hold garbage regardless. The trigger is the only thing
--    that ever writes it and what it writes is auth.uid().
--
-- 2. The trigger owns the column completely: stamped from auth.uid() on
--    insert, restored from the old row on update. The client never sends it
--    and could not forge it if it tried, which matters because attribution is
--    a claim about another person that they cannot see, let alone dispute.
--    It also means an editor correcting somebody else's record does not
--    become its author.
--
-- 3. Rows written before this migration keep created_by null, and null renders
--    as nothing rather than as a guess. Attributing an entire existing history
--    to whichever member happens to sync first would be a lie told
--    confidently.
--
-- reminder_rules gets no such column on purpose. A rule is a standing
-- instruction, not a log: it has no date of its own, it is re-anchored by
-- whatever service satisfies it, and "who added this rule" is not a question
-- the timeline ever asks.

alter table public.service_records add column created_by uuid;
alter table public.issues         add column created_by uuid;
alter table public.notes          add column created_by uuid;
alter table public.mileage_logs   add column created_by uuid;

comment on column public.service_records.created_by is
  'Who logged this. Written only by app.stamp_created_by(), never by the client.';

-- Not security definer: it touches no second table, so there is nothing here
-- that needs privileges the caller lacks, and no cascade can reach it (see
-- note 1 above about why there is no foreign key).
create or replace function app.stamp_created_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- auth.uid() is null for the service role and for SQL run in the
    -- dashboard, where there is no user to attribute the row to. Only then is
    -- a supplied value honoured, so a bulk import can carry its own
    -- attribution while an ordinary client still cannot forge one.
    new.created_by = coalesce((select auth.uid()), new.created_by);
  else
    -- Immutable after insert. The client upserts whole rows, so without this
    -- an edit by a second member would silently reassign authorship.
    new.created_by = old.created_by;
  end if;
  return new;
end;
$$;

create trigger stamp_created_by
  before insert or update on public.service_records
  for each row execute function app.stamp_created_by();

create trigger stamp_created_by
  before insert or update on public.issues
  for each row execute function app.stamp_created_by();

create trigger stamp_created_by
  before insert or update on public.notes
  for each row execute function app.stamp_created_by();

create trigger stamp_created_by
  before insert or update on public.mileage_logs
  for each row execute function app.stamp_created_by();
