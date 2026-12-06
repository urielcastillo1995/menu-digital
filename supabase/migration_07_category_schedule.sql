-- Horario de visibilidad por categoría (ej. Desayunos 07:00–14:00).
-- null = siempre visible. Formato: { "start": "07:00", "end": "14:00" }
alter table categories
  add column if not exists schedule jsonb;
