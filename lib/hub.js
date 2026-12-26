// Comunicación de servidor a servidor con el GameHub. Contrato: INTEGRACION-JUEGOS.md del hub.
const HUB = (process.env.HUB_URL || "https://one-page-to-rule-them-all.vercel.app").replace(/\/+$/, "");
const pedir = (ruta, opciones) => fetch(HUB + ruta, { cache: "no-store", signal: AbortSignal.timeout(10000), ...opciones });

// Bajo gamehub.family llegan aquí las cookies de sesión del hub: es él quien dice quién es el usuario
export async function usuarioHub(cabecera) {
  const Cookie = (cabecera || "").split(";").map((c) => c.trim()).filter((c) => c.split("=")[0].includes("neon-auth")).join("; ");
  if (!Cookie) return null;
  const r = await pedir("/api/auth/get-session", { headers: { Cookie, Accept: "application/json" } });
  if (r.status === 401) return null;
  if (!r.ok) throw new Error(`El hub no pudo comprobar la sesión (${r.status})`);
  return (await r.json().catch(() => null))?.user?.id ?? null;
}

export async function salaHub(codigo) {
  const r = await pedir(`/api/rooms/${codigo}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`El hub no pudo leer la sala (${r.status})`);
  return r.json();
}

export const puedeEnviar = () => !!process.env.HUB_RESULT_SECRET;

const datos = (cuerpo) => ({
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.HUB_RESULT_SECRET}` },
  body: JSON.stringify(cuerpo),
});
const resultados = (ganador, perdedor) => [{ userId: ganador, result: "win" }, { userId: perdedor, result: "loss" }];

// Partida contra un bot: sin sala. El hub no deduplica, así que sin respuesta clara no se reintenta
export async function enviarResultadoBot(ganador, perdedor) {
  let r;
  try { r = await pedir("/api/games/cronos/result", datos({ kind: "ranked", results: resultados(ganador, perdedor) })); }
  catch (e) { console.error("Resultado contra bot sin confirmar:", e); return; }
  if (!r.ok) throw new Error(`El hub rechazó el resultado (${r.status})`);
}

export async function enviarResultado(codigo, ganador, perdedor, cierra, nota) {
  const r = await pedir(`/api/rooms/${codigo}/result`, datos({ kind: "ranked", closeRoom: cierra, ...(nota && { notes: `Sala ${codigo} · ${nota}` }), results: resultados(ganador, perdedor) }));
  // 404 y 409: la sala ya está cerrada, no hay nada que reintentar
  if (!r.ok && r.status !== 404 && r.status !== 409) throw new Error(`El hub rechazó el resultado (${r.status})`);
}

// Envía un cuerpo vacío: el hub comprueba primero la clave (401) y después los datos (400), sin escribir nada
export async function claveAceptada() {
  if (!puedeEnviar()) return "falta";
  const { status } = await pedir("/api/games/cronos/result", datos({}));
  return status === 400 ? "aceptada" : status === 401 ? "rechazada" : `respuesta inesperada (${status})`;
}
