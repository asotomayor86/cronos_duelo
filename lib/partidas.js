import { createHash, randomBytes, randomInt } from "crypto";
import { consulta } from "./db";
import { crearEstado, aplicar, efecto, prohibida } from "./motor";
import { CONFIG, MODOS } from "./config";
import { elegirIA } from "./ia";
import { enviarResultado, enviarResultadoBot, puedeEnviar, salaHub, usuarioHub } from "./hub";

const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin caracteres que se confundan
const MAX_PARTIDAS = 5000;
const hash = (f) => createHash("sha256").update(f).digest("hex");
const nuevaFicha = () => randomBytes(24).toString("base64url");
const estadoNuevo = (ronda, ventaja) => ({ ...crearEstado(ventaja), fin: null, ultimo: null, ronda, revancha: [false, false] });

export class ErrorJuego extends Error {
  constructor(mensaje, estado = 400) { super(mensaje); this.estado = estado; }
}
const noExiste = () => new ErrorJuego("Esa partida no existe o ha caducado.", 404);

const terminada = (h) => h.victorias.some((v) => v >= h.meta);

// Lo que puede ver un jugador. Él siempre es el índice 0; del rival no se envía la mano.
function vista(fila, yo) {
  const e = fila.estado, g = (q) => (q === yo ? 0 : 1), rival = e.j[1 - yo];
  const h = e.hub, unido = h ? h.entrados.every(Boolean) : !!fila.ficha1, u = e.ultimo;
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
    hub: h ? { rival: h.jugadores[1 - yo].nombre, victorias: [h.victorias[yo], h.victorias[1 - yo]], meta: h.meta,
      terminada: terminada(h), guardado: !h.pendientes.length } : null,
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

async function hacerSitio() {
  await consulta("delete from partidas where actualizada < now() - case when estado ? 'hub' and not estado->'hub' ? 'bot' then interval '60 days' else interval '2 days' end");
  const { rows: [{ n }] } = await consulta("select count(*)::int n from partidas");
  if (n >= MAX_PARTIDAS) throw new ErrorJuego("Hay demasiadas partidas abiertas. Prueba más tarde.", 503);
}

export async function crear() {
  await hacerSitio();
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

// Sala creada en el GameHub: la identidad la da la sesión del hub y el asiento, la lista de jugadores
export async function entrarHub(codigo, cookie, ficha) {
  if (!/^[A-Z0-9]{4,12}$/.test(codigo)) throw new ErrorJuego("Código de sala no válido.");
  const usuario = await usuarioHub(cookie);
  if (!usuario) throw new ErrorJuego("Inicia sesión en el GameHub para entrar en esta sala.", 401);
  const sala = await salaHub(codigo);
  if (!sala) throw new ErrorJuego("Esta sala ya se ha jugado o ha caducado.", 404);
  if (sala.game?.slug !== "cronos") throw new ErrorJuego("Esta sala es de otro juego.");
  // El hub no garantiza el orden: se ordena para que cada uno tenga siempre el mismo asiento
  const jugadores = sala.players.filter((p) => p.role === "player").map((p) => ({ id: p.userId, nombre: p.name })).sort((a, b) => (a.id < b.id ? -1 : 1));
  const yo = jugadores.findIndex((p) => p.id === usuario);
  if (yo < 0) throw new ErrorJuego("No estás entre los jugadores de esta sala.", 403);
  if (jugadores.length !== 2) throw new ErrorJuego("Cronos es para 2 jugadores. Crea en el GameHub una sala con dos.");
  const hub = { jugadores, meta: sala.winsNeeded || 1, victorias: [0, 0], entrados: [false, false], pendientes: [] };
  await consulta("insert into partidas (codigo,estado,ficha0,ficha1,visto1) values ($1,$2,$3,$4,now()) on conflict do nothing",
    [codigo, JSON.stringify({ ...estadoNuevo(1), hub }), hash(nuevaFicha()), hash(nuevaFicha())]);
  const actual = await leer(codigo, ficha);
  if (actual.yo === yo) return { ficha, vista: vista(actual.fila, yo) };
  const nueva = nuevaFicha(); // entrar desde otro dispositivo sustituye al anterior
  const { rows } = await consulta(
    `update partidas set ficha${yo}=$2, visto${yo}=now(), actualizada=now(), version=version+1,
     estado=jsonb_set(estado,'{hub,entrados,${yo}}','true') where codigo=$1 returning *`, [codigo, hash(nueva)]);
  return { ficha: nueva, vista: vista(rows[0], yo) };
}

// Partida contra un bot: el jugador es el asiento 0 y el servidor mueve por el bot
export async function crearBot(bot, cookie) {
  if (!MODOS[bot]?.ia) throw new ErrorJuego("Ese bot no existe.");
  const usuario = await usuarioHub(cookie);
  if (!usuario) throw new ErrorJuego("Entra con tu cuenta del GameHub.", 401);
  await hacerSitio();
  const ficha = nuevaFicha(), codigo = "B" + Array.from({ length: 13 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
  const estado = { ...estadoNuevo(1, CONFIG.ventajaIA[bot]), hub: { bot, jugadores: [{ id: usuario, nombre: "" }, { id: `bot-${bot}`, nombre: MODOS[bot].nombre }],
    meta: 1, victorias: [0, 0], entrados: [true, true], pendientes: [] } };
  const fila = { codigo, version: 0, ficha1: "-", visto0: new Date(), visto1: new Date(), estado };
  const inicial = vista({ ...fila, version: 1 }, 0);
  if (estado.turno === 1) mover(estado, elegirIA(estado, bot));
  const { rows } = await consulta("insert into partidas (codigo,estado,version,ficha0,ficha1,visto1) values ($1,$2,2,$3,$4,now()) returning *",
    [codigo, JSON.stringify(estado), hash(ficha), hash(nuevaFicha())]);
  return { ficha, vista: inicial, despues: vista(rows[0], 0) };
}

// Envía al hub los resultados pendientes. El reclamo atómico evita que dos peticiones los envíen a la vez
async function entregar(codigo) {
  if (!puedeEnviar()) { console.error("Falta HUB_RESULT_SECRET: resultado pendiente en la sala", codigo); return; }
  const { rows } = await consulta(
    `update partidas set version=version+1, estado=jsonb_set(estado,'{hub,intento}',to_jsonb(extract(epoch from now())))
     where codigo=$1 and jsonb_array_length(estado->'hub'->'pendientes')>0
       and coalesce((estado->'hub'->>'intento')::float8,0) < extract(epoch from now())-30 returning estado`, [codigo]);
  if (!rows[0]) return;
  const { jugadores, pendientes, bot, meta, victorias } = rows[0].estado.hub;
  let enviados = 0;
  try {
    for (const p of pendientes) {
      const ids = [jugadores[p.gana].id, jugadores[1 - p.gana].id];
      await (bot ? enviarResultadoBot(...ids) : enviarResultado(codigo, ...ids, p.cierra, meta > 1 ? `Serie ${victorias[p.gana]}–${victorias[1 - p.gana]}` : null)); enviados++;
    }
  } catch (e) { console.error(e); } // se reintenta en una consulta posterior
  if (enviados) await consulta(
    `update partidas set version=version+1, estado=jsonb_set(estado #- '{hub,intento}','{hub,pendientes}',
       (select coalesce(jsonb_agg(x order by n),'[]') from jsonb_array_elements(estado->'hub'->'pendientes') with ordinality t(x,n) where n>$2))
     where codigo=$1`, [codigo, enviados]);
}

export async function consultar(codigo, ficha) {
  const { fila, yo } = await leer(codigo, ficha);
  soloJugadores(yo);
  const col = yo ? "visto1" : "visto0"; // presencia: como mucho una escritura cada 10 s
  if (Date.now() - new Date(fila[col]).getTime() > 10000)
    await consulta(`update partidas set ${col}=now() where codigo=$1`, [codigo]);
  const h = fila.estado.hub;
  if (h?.pendientes.length && Date.now() / 1000 - (h.intento || 0) > 30) await entregar(codigo);
  return { vista: vista(fila, yo) };
}

// La versión impide que dos peticiones simultáneas se pisen
async function guardar(fila, yo, pasos = 1) {
  const { rows } = await consulta(
    "update partidas set estado=$3, version=version+$4::int, actualizada=now() where codigo=$1 and version=$2 returning *",
    [fila.codigo, fila.version, JSON.stringify(fila.estado), pasos]);
  if (!rows[0]) throw new ErrorJuego("La partida ha cambiado. Inténtalo de nuevo.", 409);
  return { vista: vista(rows[0], yo) };
}

// Aplica una jugada ya validada del jugador en turno y anota el final si lo hay
function mover(e, a) {
  const quien = e.turno;
  e.ultimo = { quien, id: a.descarta ? null : e.j[quien].mano[a.i], descarta: a.descarta ? a.cartas?.length || 1 : 0, efecto: efecto(e, a) };
  e.fin = aplicar(e, a);
  if (e.fin && e.hub) {
    e.hub.victorias[e.fin.gana]++;
    // Una serie cuenta como una sola victoria: se envía únicamente cuando alguien la gana
    if (terminada(e.hub)) e.hub.pendientes.push({ gana: e.fin.gana, cierra: true });
  }
}

export async function jugar(codigo, ficha, { i, descarta, cartas, version }) {
  const { fila, yo } = await leer(codigo, ficha);
  soloJugadores(yo);
  const e = fila.estado;
  if (e.hub ? !e.hub.entrados.every(Boolean) : !fila.ficha1) throw new ErrorJuego("Aún falta el otro jugador.", 409);
  if (e.fin) throw new ErrorJuego("La partida ya ha terminado.", 409);
  if (e.turno !== yo || version !== fila.version) throw new ErrorJuego("No es tu turno.", 409);
  const lista = descarta ? cartas ?? [i] : [i], mano = e.j[yo].mano;
  if (!Array.isArray(lista) || !lista.length || lista.length > mano.length || new Set(lista).size !== lista.length ||
      lista.some((k) => !Number.isInteger(k) || k < 0 || k >= mano.length)) throw new ErrorJuego("Carta no válida.");
  if (descarta && CONFIG.descarte === null) throw new ErrorJuego("No se puede descartar.");
  if (!descarta && prohibida(e, i)) throw new ErrorJuego("Esa carta no se puede jugar: superarías el límite de Paradoja.", 409);
  mover(e, descarta ? { descarta: true, cartas: lista } : { i });
  const bot = e.hub?.bot, responde = bot && !e.fin;
  const mia = responde && vista({ ...fila, version: fila.version + 1 }, yo); // para enseñar primero mi jugada
  if (responde) mover(e, elegirIA(e, bot));
  let r = await guardar(fila, yo, responde ? 2 : 1);
  if (e.fin && e.hub) {
    await entregar(codigo).catch(console.error);
    if (bot) r = { vista: vista((await leer(codigo, ficha)).fila, yo) };
  }
  return responde ? { vista: mia, despues: r.vista } : r;
}

export async function revancha(codigo, ficha) {
  const { fila, yo } = await leer(codigo, ficha);
  soloJugadores(yo);
  if (!fila.estado.fin) return { vista: vista(fila, yo) };
  const { hub } = fila.estado;
  if (hub && terminada(hub)) throw new ErrorJuego("La serie ya ha terminado.", 409);
  fila.estado.revancha[yo] = true;
  if (fila.estado.revancha.every(Boolean)) fila.estado = { ...estadoNuevo(fila.estado.ronda + 1), ...(hub && { hub }) };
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
