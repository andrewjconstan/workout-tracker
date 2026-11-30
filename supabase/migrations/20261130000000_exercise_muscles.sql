-- Which muscles each exercise trains, for the weekly volume tab.
-- muscles: {"primary": [...], "secondary": [...]}. Primary counts a full set, secondary half a set.
alter table public.exercises add column muscles jsonb;
