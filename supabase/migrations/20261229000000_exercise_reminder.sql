-- One-time reminder shown when the exercise comes up in a workout. Cleared when acknowledged.
alter table public.exercises add column reminder text;
