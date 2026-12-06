-- "Apartar mesa": a reserved table holds the arrival time until the party is seated.
-- (status is a text column, so "reserved" needs no enum change.)
alter table table_sessions
  add column if not exists arrival_time text;
