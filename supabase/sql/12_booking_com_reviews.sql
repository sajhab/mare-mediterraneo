-- Booking.com reviews: scores are out of 10 there, so rating holds 1-10 when source is 'booking', otherwise 1-5.
alter table public.reviews
  drop constraint reviews_source_check,
  drop constraint reviews_translated_from_check,
  add constraint reviews_source_check check (source in ('airbnb', 'booking')),
  add constraint reviews_translated_from_check check (translated_from in ('en', 'it', 'de', 'fr', 'pl'));
