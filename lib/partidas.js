import { createHash, randomBytes, randomInt } from "crypto";
import { consulta } from "./db";
import { crearEstado, aplicar, efecto, prohibida } from "./motor";
import { CONFIG } from "./config";

const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin caracteres que se confundan
const MAX_PARTIDAS = 5000;
const hash = (f) => createHash("sha256").update(f).digest("hex");
const nuevaFicha = () => randomBytes(24).toString("base64url");
const estadoNuevo = (ronda) => ({ ...crearEstado(), fin: null, ultimo: null, ronda, revancha: [false, false] });

export class ErrorJuego extends Error {
  constructor(mensaje, estado = 400) { super(mensaje); this.estado = estado; }
}
const noExiste = () => new ErrorJuego("Esa partida no existe o ha caducado.", 404);

// Lo que puede ver un jugador. Él siempre es el índice 0; del rival no se envía la mano.
function vista(fila, yo) {
  const e = fila.estado, g = (q) => (q === yo ? 0 : 1), rival = e.j[1 - yo];
  const unido = !!fila.ficha1, u = e.ultimo;
  return {
    codigo: fila.codigo, version: fila.version, unido, ronda: e.ronda,
    ausente: unido && Date.now() - new Date(yo ? fila.visto0 : fila.visto1).getTime() > 30000,
    S: {
      j: [{ cronos: e.j[yo].cronos, paradoja: e.j[yo].paradoja, mano: e.j[yo].mano },
          { cronos: rival.cronos, paradoja: rival.paradoja, mano: [] }],
      turno: g(e.turno), linea: e.linea.map((x) => ({ ...x, quien: g(x.quien) })),
    },
    fin: e.fin && { ...e.fin, gana: g(e.fin.gana) },
    ultimo: u && { ...u, quien: g(u.quien) },
    revancha: [e.revancha[yo], e.revancha[1 - yo]],
  };
}
async function leer(codigo, ficha) {
  const { rows } = await consulta("select * from partidas where codigo=$1", [codigo]);
  if (!rows[0]) throw noExiste();
  const h = ficha ? hash(ficha) : null;
  const yo = h && h === rows[0].ficha0 ? 0 : h && h === rows[0].ficha1 ? 1 : -1;
  return { fila: rows[0], yo };
}
const soloJugadores = (yo) => { if (yo < 0) throw new ErrorJuego("No formas parte de esta partida.", 403); };

export async function crear() {
  await consulta("delete from partidas where actualizada < now() - interval '2 days'");
  const { rows: [{ n }] } = await consulta("select count(*)::int n from partidas");
  if (n >= MAX_PARTIDAS) throw new ErrorJuego("Hay demasiadas partidas abiertas. Prueba más tarde.", 503);
  const ficha = nuevaFicha();
  for (let k = 0; k < 5; k++) {
    const codigo = Array.from({ length: 5 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
    const { rows } = await consulta(
      "insert into partidas (codigo,estado,ficha0) values ($1,$2,$3) on conflict do nothing returning *",
      [codigo, JSON.stringify(estadoNuevo(1)), hash(ficha)]);
    if (rows[0]) return { ficha, vista: vista(rows[0], 0) };
  }
  throw new ErrorJuego("No se pudo crear la partida. Inténtalo otra vez.", 503);
}

export async function unir(codigo, ficha) {
  const actual = await leer(codigo, ficha);
  if (actual.yo >= 0) return { ficha, vista: vista(actual.fila, actual.yo) }; // ya estaba dentro
  const nueva = nuevaFicha();
  const { rows } = await consulta(
    `update partidas set ficha1=$2, visto1=now(), version=version+1, actualizada=now()
     where codigo=$1 and ficha1 is null returning *`, [codigo, hash(nueva)]);
  if (!rows[0]) throw new ErrorJuego("Esta partida ya tiene dos jugadores.", 409);
  return { ficha: nueva, vista: vista(rows[0], 1) };
}

export async function consultar(codigo, ficha) {
  const { fila, yo } = await leer(codigo, ficha);
  soloJugadores(yo);
  const col = yo ? "visto1" : "visto0"; // presencia: como mucho una escritura cada 10 s
  if (Date.now() - new Date(fila[col]).getTime() > 10000)
    await consulta(`update partidas set ${col}=now() where codigo=$1`, [codigo]);
  return { vista: vista(fila, yo) };
}

// La versión impide que dos peticiones simultáneas se pisen
async function guardar(fila, yo) {
  const { rows } = await consulta(
    "update partidas set estado=$3, version=version+1, actualizada=now() where codigo=$1 and version=$2 returning *",
    [fila.codigo, fila.version, JSON.stringify(fila.estado)]);
  if (!rows[0]) throw new ErrorJuego("La partida ha cambiado. Inténtalo de nuevo.", 409);
  return { vista: vista(rows[0], yo) };
}

export async function jugar(codigo, ficha, { i, descarta, cartas, version }) {
  const { fila, yo } = await leer(codigo, ficha);
  soloJugadores(yo);
  const e = fila.estado;
  if (!fila.ficha1) throw new ErrorJuego("Aún falta el otro jugador.", 409);
  if (e.fin) throw new ErrorJuego("La partida ya ha terminado.", 409);
  if (e.turno !== yo || version !== fila.version) throw new ErrorJuego("No es tu turno.", 409);
  const lista = descarta ? cartas ?? [i] : [i], mano = e.j[yo].mano;
  if (!Array.isArray(lista) || !lista.length || lista.length > mano.length || new Set(lista).size !== lista.length ||
      lista.some((k) => !Number.isInteger(k) || k < 0 || k >= mano.length)) throw new ErrorJuego("Carta no válida.");
  if (descarta && CONFIG.descarte === null) throw new ErrorJuego("No se puede descartar.");
  if (!descarta && prohibida(e, i)) throw new ErrorJuego("Esa carta no se puede jugar: superarías el límite de Paradoja.", 409);
  const a = descarta ? { descarta: true, cartas: lista } : { i };
  e.ultimo = { quien: yo, id: a.descarta ? null : mano[i], descarta: a.descarta ? lista.length : 0, efecto: efecto(e, a) };
  e.fin = aplicar(e, a);
  return guardar(fila, yo);
}

export async function revancha(codigo, ficha) {
  const { fila, yo } = await leer(codigo, ficha);
  soloJugadores(yo);
  if (!fila.estado.fin) return { vista: vista(fila, yo) };
  fila.estado.revancha[yo] = true;
  if (fila.estado.revancha.every(Boolean)) fila.estado = estadoNuevo(fila.estado.ronda + 1);
  return guardar(fila, yo);
}

export async function responder(f) {
  const cabeceras = { "Cache-Control": "no-store" };
  try { return Response.json(await f(), { headers: cabeceras }); }
  catch (e) {
    if (e instanceof ErrorJuego) return Response.json({ error: e.message }, { status: e.estado, headers: cabeceras });
    console.error(e);
    return Response.json({ error: "El servidor no responde. Prueba en unos segundos." }, { status: 500, headers: cabeceras });
  }
}
