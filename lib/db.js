import { Pool } from "pg";

// Una sola reserva de conexiones por instancia (también al recargar en desarrollo)
export function consulta(sql, valores) {
  if (!process.env.DATABASE_URL) throw new Error("Falta la variable DATABASE_URL");
  globalThis.__pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5000 });
  return globalThis.__pool.query(sql, valores);
}
