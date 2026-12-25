# Cronos: Duelo Temporal

Juego de cartas por turnos en Next.js: 2 jugadores en un dispositivo, 2 jugadores online y 4 niveles de IA.

## Desarrollo

1. `npm install`
2. Copia `.env.example` como `.env.local` y pon tu `DATABASE_URL` (Neon).
3. Crea la tabla: `psql "$DATABASE_URL" -f db/schema.sql`
4. `npm run dev`

## Dónde está cada cosa

- `lib/config.js`: valores de cartas, reglas e IA. Las cartas y la guía se actualizan solas.
- `lib/motor.js`: reglas, compartidas por navegador y servidor.
- `lib/partidas.js`: partidas online. El servidor valida cada jugada y nunca envía la mano del rival.
- `lib/hub.js`: conexión con el GameHub (sesión, salas y resultados). El juego se sirve en `/cronos`.
- `components/`: interfaz.
- `legado/`: versión original en un solo HTML, jugable sin conexión.
