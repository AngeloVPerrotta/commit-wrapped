-- Caché de estadísticas por usuario y año. Se recalcula como mucho una vez por día.
CREATE TABLE IF NOT EXISTS wrapped (
  login TEXT NOT NULL,
  year INTEGER NOT NULL,
  -- 'public' = calculado solo con datos públicos; 'private' = con el token del usuario (incluye cantidades privadas)
  source TEXT NOT NULL CHECK (source IN ('public', 'private')),
  stats_json TEXT NOT NULL,
  computed_at INTEGER NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (login, year)
);

-- Eventos propios para medir: generados, compartidos por red, tarjetas de README.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  detail TEXT,
  lang TEXT,
  country TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS events_kind_time ON events (kind, created_at);
