-- Partidas online. Las fichas (credencial de cada jugador) se guardan como hash.
create table if not exists partidas (
  codigo      text primary key,
  estado      jsonb not null,
  version     integer not null default 1,
  ficha0      text not null,
  ficha1      text,
  visto0      timestamptz not null default now(),
  visto1      timestamptz,
  actualizada timestamptz not null default now()
);
create index if not exists partidas_actualizada on partidas (actualizada);
