-- Where a venue is, so the check-in can list the nearest first. A venue is a
-- business, so its coordinates are stored exactly; RLS already guards who sees
-- the row. Both or neither: half a point orders nothing.
alter table public.venues
  add column lat double precision,
  add column lng double precision,
  add constraint venues_location_check check (
    (lat is null and lng is null)
    or (lat between -90 and 90 and lng between -180 and 180)
  );
