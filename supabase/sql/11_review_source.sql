-- Where a review was first published and, if its text is a translation, the original language.
-- Visitors can read both (table-level select) but cannot set them (their insert is limited to named columns).
alter table public.reviews
  add column if not exists source text check (source in ('airbnb')),
  add column if not exists translated_from text check (translated_from in ('en', 'it', 'de', 'fr'));
