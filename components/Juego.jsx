"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CARTAS, CONFIG, MODOS } from "@/lib/config";
import { aplicar, crearEstado, efecto, prohibida, sinergia } from "@/lib/motor";
import { colapsa, elegirIA } from "@/lib/ia";
import { musica } from "@/lib/musica";
import { BASE, GAMEHUB } from "@/lib/rutas";
import { Carta, Dialogo, Escena, Guia, Linea, Marcador, resumen, signo } from "./Piezas";

const recordar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const recuerdo = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const descartes = (n) => (n > 1 ? `descarta ${n} cartas` : "descarta una carta");
const PAUSA_FINAL = 2800; // ms para ver la última carta y el destello de la barra decisiva antes de mostrar el resultado
// Partida sin sala en curso, para retomarla al recargar: { modo, S } si es local o { modo, sala } si la lleva el servidor
const EN_CURSO = "cronos-partida";
const guardar = (g) => recordar(EN_CURSO, JSON.stringify(g));
const olvidar = () => { try { localStorage.removeItem(EN_CURSO); } catch {} };
const enCurso = () => { try { const g = JSON.parse(recuerdo(EN_CURSO)); return MODOS[g?.modo] && (g.S || g.sala) ? g : null; } catch { return null; } };
const esHub = () => /(^|\.)gamehub\.family$/.test(location.hostname);
const claveSala = (codigo) => `cronos-sala-${codigo}`;

async function api(ruta, ficha, cuerpo) {
  let r;
  try {
    r = await fetch(`${BASE}/api/${ruta}/`, {
      method: cuerpo ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/json", ...(ficha && { "x-ficha": ficha }) },
      body: cuerpo && JSON.stringify(cuerpo),
    });
  } catch { throw new Error("Sin conexión. Reintentando…"); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || "El servidor no responde."), { estado: r.status });
  return d;
}

export default function Juego({ invitacion, hub, bots }) {
  const [modo, setModo] = useState(invitacion || hub ? "online" : "dos");
  const [S, setS] = useState(null);
  const [fin, setFin] = useState(null);
  const [elegida, setElegida] = useState(-1);
  const [marcadas, setMarcadas] = useState(null);    // null, o las cartas elegidas para descartar
  const [bloqueado, setBloqueado] = useState(true);
  const [relevo, setRelevo] = useState(null);        // null | "inicio" | "turno"
  const [aviso, setAviso] = useState(null);          // { quien, texto }
  const [partida, setPartida] = useState(0);
  const [verGuia, setVerGuia] = useState(false);
  const [verFin, setVerFin] = useState(false);
  const [pregunta, setPregunta] = useState(null);    // { titulo, si }
  const [suena, setSuena] = useState(false);
  // Online
  const [sala, setSala] = useState(null);            // { codigo, ficha }
  const [red, setRed] = useState({ unido: false, ausente: false, revancha: [false, false], hub: null });
  const [salaHub, setSalaHub] = useState(hub);       // código si venimos de una sala del GameHub
  const [nota, setNota] = useState("");
  const [sinSesion, setSinSesion] = useState(false);
  const [eligeBot, setEligeBot] = useState(!!bots);
  const [continuar, setContinuar] = useState(null);  // partida a medias que se ofrece al elegir rival
  const [enHub, setEnHub] = useState(null);         // servido bajo gamehub.family
  const [error, setError] = useState("");
  const [codigo, setCodigo] = useState(invitacion || "");
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const relojes = useRef([]), ultima = useRef({ version: 0, ronda: 0 }), cambio = useRef(0), intento = useRef(0), finAntes = useRef(null), jugada = useRef("");

  const soltar = useCallback(() => { setElegida(-1); setMarcadas(null); }, []);
  const online = modo === "online", enLinea = online || !!sala; // las partidas contra bots con cuenta del hub también van por el servidor
  const nombre = (q) => (q ? (online && red.hub?.rival) || MODOS[modo].nombre : modo === "dos" ? "Jugador 1" : "Tú");
  const despues = (f, ms) => relojes.current.push(setTimeout(f, ms));
  const terminar = () => { scrollTo({ top: 0, behavior: "smooth" }); despues(() => setVerFin(true), PAUSA_FINAL); };
  const parar = () => { relojes.current.forEach(clearTimeout); relojes.current = []; };

  /* ── Partidas en este dispositivo ── */
  // En el GameHub no hay selector de modo: sin sala, se elige bot
  function elegirRival(g = null) {
    parar(); intento.current++; finAntes.current = null;
    setSala(null); setS(null); setFin(null); setVerFin(false); setRelevo(null); setNota(""); setAviso(null); soltar();
    setContinuar(g); setEligeBot(true);
  }
  async function reanudar(g) {
    history.replaceState(null, "", `${BASE}/`); setEligeBot(false); setModo(g.modo); setBloqueado(true);
    if (g.S) { setS(g.S); turnoNuevo(g.S, g.modo, "turno"); return; }
    const k = ++intento.current;
    try {
      const { vista } = await api(`partidas/${g.sala.codigo}`, g.sala.ficha);
      if (k !== intento.current) return;
      ultima.current = { version: 0, ronda: 0 }; setSala(g.sala); recibir(vista);
    } catch (e) {
      if (k !== intento.current) return;
      if (e.estado !== 404 && e.estado !== 403) return elegirRival(g);
      olvidar(); if (esHub()) elegirRival(); else empezar("dos");
    }
  }
  function empezar(m = modo) {
    olvidar(); parar(); intento.current++; finAntes.current = null; setEligeBot(false); setNota(""); setSala(null); setSalaHub(null); setError(""); setFin(null); setVerFin(false); soltar(); setModo(m); setPartida((p) => p + 1);
    if (invitacion || hub || bots || m === "online") history.replaceState(null, "", `${BASE}/`);
    if (m === "online") { setS(null); setAviso(null); setRelevo(null); setCodigo(""); return; }
    if (MODOS[m].ia && (esHub() || location.hostname === "localhost")) return empezarBot(m);
    empezarLocal(m);
  }
  function empezarLocal(m) {
    const s = crearEstado(CONFIG.ventajaIA[m] || 0);
    setS(s); setAviso(null);
    guardar({ modo: m, S: s }); turnoNuevo(s, m, "inicio");
  }
  // Con la cuenta del GameHub la partida la arbitra el servidor y cuenta en las estadísticas
  async function empezarBot(m) {
    const g = ++intento.current;
    setS(null); setAviso(null); setRelevo(null); setBloqueado(true);
    try {
      const d = await api("bot", null, { bot: m });
      if (g !== intento.current) return;
      ultima.current = { version: 0, ronda: 0 };
      const nueva = { codigo: d.vista.codigo, ficha: d.ficha, bot: true };
      guardar({ modo: m, sala: nueva }); setSala(nueva); mostrar(d);
    } catch (e) {
      if (g !== intento.current) return;
      setNota(e.estado === 401 ? "Sin sesión en el GameHub: esta partida no contará en las estadísticas." : "No hay conexión con el servidor: esta partida no contará en las estadísticas.");
      empezarLocal(m);
    }
  }
  function mostrar(d) { recibir(d.vista); if (d.despues && d.despues.version > d.vista.version) despues(() => recibir(d.despues), 1000); }
  function turnoNuevo(s, m, tipo) {
    soltar();
    if (m === "dos") { setBloqueado(true); setRelevo(tipo); return; }
    setRelevo(null); setBloqueado(s.turno === 1);
    if (s.turno === 1) despues(() => ejecutar(s, elegirIA(s, m), m), 900);
  }
  function ejecutar(antes, a, m) {
    const s = structuredClone(antes), q = s.turno, e = efecto(s, a), id = s.j[q].mano[a.i];
    const f = aplicar(s, a);
    setAviso({ quien: q, texto: `${a.descarta ? descartes(a.cartas?.length) : CARTAS[id].nombre}, ${resumen(e)}.` });
    soltar(); setBloqueado(true); setS(s); setFin(f);
    if (f) olvidar(); else guardar({ modo: m, S: s });
    if (f) terminar();
    else if (m === "dos") despues(() => turnoNuevo(s, m, "turno"), 1100);
    else turnoNuevo(s, m, "turno");
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    setEnHub(esHub());
    const g = enCurso();
    if (hub) entrarHub();
    else if (invitacion) { const f = recuerdo(claveSala(invitacion)); if (f) setSala({ codigo: invitacion, ficha: f }); }
    else if (bots) setContinuar(g);
    else if (g) reanudar(g);
    else if (esHub()) elegirRival();
    else empezar("dos");
    return parar; }, []);

  /* ── Partida online ── */
  const recibir = useCallback((v) => {
    setRed({ unido: v.unido, ausente: v.ausente, revancha: v.revancha, hub: v.hub }); setError("");
    if (v.version <= ultima.current.version) return;
    if (v.ronda !== ultima.current.ronda) { parar(); setPartida((p) => p + 1); setVerFin(false); }
    ultima.current = { version: v.version, ronda: v.ronda }; cambio.current = Date.now();
    if (v.fin && enCurso()?.sala?.codigo === v.codigo) olvidar();
    const huella = JSON.stringify([v.ronda, v.S.turno, v.S.linea.length, v.S.j[0].mano]); // no soltar la carta elegida si no ha cambiado la jugada
    if (huella !== jugada.current) soltar();
    jugada.current = huella;
    setS(v.S); setBloqueado(!v.unido || v.S.turno !== 0 || !!v.fin);
    setAviso(v.ultimo && { quien: v.ultimo.quien, texto: `${v.ultimo.descarta ? descartes(+v.ultimo.descarta) : CARTAS[v.ultimo.id].nombre}, ${resumen(v.ultimo.efecto)}.` });
    if (v.fin && !finAntes.current) terminar();
    finAntes.current = v.fin; setFin(v.fin);
  }, [soltar]);

  useEffect(() => {
    if (!sala || sala.bot) return;
    let vivo = true, reloj;
    ultima.current = { version: 0, ronda: 0 }; cambio.current = Date.now();
    const ciclo = async () => {
      clearTimeout(reloj);
      if (!document.hidden) {
        try { const d = await api(`partidas/${sala.codigo}`, sala.ficha); if (vivo) recibir(d.vista); }
        catch (e) {
          if (!vivo) return;
          setError(sala.hub && e.estado === 403 ? "Has abierto esta partida en otro dispositivo o pestaña." : e.message);
          if (e.estado === 404 || e.estado === 403) { try { localStorage.removeItem(claveSala(sala.codigo)); } catch {} setSala(null); setS(null); return; }
        }
      }
      // Consulta frecuente mientras hay movimiento; más espaciada si la partida está parada
      if (vivo) reloj = setTimeout(ciclo, Date.now() - cambio.current > 600000 ? 15000 : 1500);
    };
    const volver = () => { if (!document.hidden) ciclo(); };
    ciclo(); document.addEventListener("visibilitychange", volver);
    return () => { vivo = false; clearTimeout(reloj); document.removeEventListener("visibilitychange", volver); };
  }, [sala, recibir]);

  async function entrar(ruta, cuerpo, cod) {
    setOcupado(true); setError("");
    try {
      const { ficha, vista } = await api(ruta, cod && recuerdo(claveSala(cod)), cuerpo);
      recordar(claveSala(vista.codigo), ficha);
      history.replaceState(null, "", `${BASE}/sala/${vista.codigo}`);
      setSala({ codigo: vista.codigo, ficha });
    } catch (e) { setError(e.message.replace(" Reintentando…", "")); }
    setOcupado(false);
  }
  async function entrarHub() {
    setOcupado(true); setError(""); setSinSesion(false);
    try {
      const { ficha } = await api(`hub/${hub}`, recuerdo(claveSala(hub)), {});
      recordar(claveSala(hub), ficha); setSala({ codigo: hub, ficha, hub: true });
    } catch (e) { setSinSesion(e.estado === 401); setError(e.message.replace(" Reintentando…", "")); }
    setOcupado(false);
  }
  async function enviar(cuerpo) {
    setBloqueado(true); setError("");
    const g = intento.current;
    try { const d = await api(`partidas/${sala.codigo}`, sala.ficha, cuerpo); if (g === intento.current) mostrar(d); }
    catch (e) { setError(e.message.replace(" Reintentando…", " Inténtalo de nuevo.")); soltar(); setBloqueado(false); }
  }
  // Si el resultado contra un bot no llegó al hub, el servidor lo reintenta al consultarlo
  const falta = !!sala?.bot && !!fin && red.hub?.guardado === false;
  useEffect(() => {
    if (!falta) return;
    const r = setInterval(() => api(`partidas/${sala.codigo}`, sala.ficha).then((d) => recibir(d.vista)).catch(() => {}), 35000);
    return () => clearInterval(r);
  }, [falta, sala, recibir]);
  async function compartir() {
    const url = `${location.origin}${BASE}/sala/${sala.codigo}`;
    if (navigator.share) { try { await navigator.share({ title: "Cronos: Duelo Temporal", text: "Te reto a un duelo", url }); } catch {} return; }
    try { await navigator.clipboard.writeText(url); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { setError(`Copia este enlace: ${url}`); }
  }

  /* ── Música: el navegador exige un primer toque ── */
  useEffect(() => {
    let quiere = recuerdo("cronos-musica") !== "no";
    musica.alCambiar = setSuena;
    const toque = (e) => { if (!quiere) return; quiere = false; if (!e.target.closest("#bMusica")) musica.poner(true); };
    const ver = () => { if (musica.suena) document.hidden ? musica.ctx.suspend() : musica.ctx.resume(); };
    document.addEventListener("click", toque, true); document.addEventListener("visibilitychange", ver);
    return () => { document.removeEventListener("click", toque, true); document.removeEventListener("visibilitychange", ver); };
  }, []);

  /* ── Pantalla ── */
  const n = S?.linea.length || 0, epoca = n ? CARTAS[S.linea[n - 1].id].epoca : "";
  useEffect(() => { document.body.dataset.epoca = epoca; }, [epoca]);

  const confirmar = (titulo, si) => (!fin && (n > 0 || (online && red.unido && sala)) ? setPregunta({ titulo, si }) : si());
  const actuar = (a) => (enLinea ? enviar({ accion: "jugar", ...a, version: ultima.current.version }) : ejecutar(S, a, modo));
  const marcar = (i) => setMarcadas(marcadas.includes(i) ? marcadas.filter((k) => k !== i) : [...marcadas, i]);
  const espera = online && (!S || !red.unido), tapado = !!relevo || espera || eligeBot;
  const q = modo === "dos" ? S?.turno : 0, libre = S && !bloqueado && !fin && q === S.turno && !tapado;
  const oculta = modo === "dos" && bloqueado;
  const descartando = libre && marcadas;
  const previa = !libre ? null : marcadas ? (marcadas.length ? efecto(S, { descarta: true }) : null) : elegida >= 0 ? efecto(S, { i: elegida }) : null;
  const vetada = previa && !marcadas && prohibida(S, elegida);
  const carta = previa && !marcadas && CARTAS[S.j[q].mano[elegida]];
  const linAviso = aviso && <><b>{nombre(aviso.quien)}:</b> {aviso.texto}</>;

  return <>
    <header><div className="cab">
      <h1>Cronos: {enHub ? <a href={`${GAMEHUB}/hub`}>‹ GameHub</a> : <span>Duelo Temporal</span>}</h1>
      {enHub === false && <label className="modo"><span>Modo</span> <select id="modo" value={modo} onChange={(e) => { const m = e.target.value; confirmar(`¿Cambiar a ${MODOS[m].menu}?`, () => empezar(m)); }}>
        {Object.entries(MODOS).map(([k, m]) => <option key={k} value={k}>{m.menu}</option>)}
      </select></label>}
      <button className="boton" id="bMusica" aria-pressed={suena} aria-label="Música de coro" title="Música de coro" onClick={() => musica.poner(!musica.suena)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" fill="currentColor" /><circle cx="17" cy="16" r="3" fill="currentColor" /><path className="no" d="M3 3l18 18" stroke="#f0604f" strokeWidth="3" /></svg>
      </button>
      <button className="boton" id="bReglas" aria-label="Reglas" onClick={() => setVerGuia(true)}><span className="largo">Reglas</span><span className="corto">?</span></button>
      {!salaHub && <button className="boton" id="bNueva" aria-label="Nueva partida" onClick={() => confirmar("¿Empezar otra partida?", () => { if (enHub) { olvidar(); elegirRival(); } else empezar(); })}><span className="largo">Nueva partida</span><svg className="corto" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5" /></svg></button>}
    </div></header>

    <Escena id="fondo" />
    <main id="tablero" inert={tapado}>
      {S && <>
        <section className="marcadores" aria-label="Marcadores">{S.j.map((j, k) => {
          const mio = k === S.turno;
          return <Marcador key={k} nombre={nombre(k)} activo={mio && !fin} estado={j}
            destello={fin && (fin.motivo === "puntos" ? k === fin.gana && "cronos" : k !== fin.gana && "paradoja")}
            cronos={previa && mio ? j.cronos + previa.cronos : j.cronos}
            paradoja={previa ? Math.max(0, j.paradoja + (mio ? previa.paradoja : previa.rival)) : j.paradoja} />;
        })}</section>
        <Linea linea={S.linea} nombre={nombre} partida={partida} />
        <p className="detalle" id="detalle" aria-live="polite">
          {descartando ? <><b>Descartar:</b> elige una, varias o todas tus cartas y pulsa Descartar. {signo(CONFIG.descarte)} Paradoja en total.</>
            : vetada ? <><b>{carta.nombre}:</b> <span className="error">no se puede jugar.</span> Llegarías a {CONFIG.metaCronos} Cronos, pero también al límite de Paradoja. Juega otra o descártala.</>
            : previa ? <><b>{carta.nombre}:</b> {resumen(previa)}.
              {carta.extra > 0 && !previa.sin && ` Con sinergia suma +${carta.extra} Cronos extra.`}
              {colapsa(S, { i: elegida }) && <b className="error"> ¡Colapsarías!</b>}</>
            : <>{linAviso}{linAviso && <br />}
              {error ? <span className="error">{error}</span>
                : libre ? <>Elige una carta de tu mano.{nota && !n && <><br /><small>{nota}</small></>}</>
                : !fin && S.turno === 1 && MODOS[modo].ia ? "Pensando su jugada…"
                : online && !fin && S.turno === 1 ? (red.ausente ? "El rival parece desconectado. Puede volver con el mismo enlace." : "Esperando la jugada del rival…") : null}</>}
        </p>
        <section className="mano" id="mano" aria-label="Mano">
          {S.j[q].mano.map((id, i) => oculta
            ? <div key={i} className="dorso" role="img" aria-label="Carta oculta" />
            : <Carta key={i} id={id} elegida={!marcadas && i === elegida} marcada={descartando && marcadas.includes(i)} libre={!!libre} vetada={libre && !marcadas && prohibida(S, i)} sinergia={libre && !marcadas && sinergia(S.linea, id)} alPulsar={() => (marcadas ? marcar(i) : setElegida(i === elegida ? -1 : i))} />)}
          <div className="acciones">{fin ? <>
            <button className="boton principal" id="bResultado" onClick={() => { parar(); setVerFin(true); }}>Ver resultado</button>
            {enHub && <a className="boton" href={`${GAMEHUB}/hub`}>Volver al GameHub</a>}
          </> : <>
            {descartando ? <button className="boton" id="bCancelar" onClick={soltar}>Cancelar</button>
              : <button className="boton principal" id="bJugar" disabled={!previa || vetada} onClick={() => actuar({ i: elegida })}>Jugar</button>}
            {CONFIG.descarte !== null && <button className={`boton ${descartando ? "principal" : ""}`} id="bDesc" disabled={!libre || (descartando && !marcadas.length)}
              onClick={() => (descartando ? actuar({ descarta: true, cartas: marcadas }) : (setElegida(-1), setMarcadas([])))}>
              Descartar<small>{descartando ? `${marcadas.length} de ${S.j[q].mano.length}` : `${signo(CONFIG.descarte)} Paradoja`}</small></button>}
          </>}</div>
        </section>
      </>}
    </main>

    {tapado && <div id="relevo"><Escena /><div className="panel">
      {eligeBot ? <>
        <h2>Elige rival</h2>
        {continuar && <button className="boton principal ancho" id="bContinuar" onClick={() => reanudar(continuar)}>Continuar la partida{MODOS[continuar.modo].ia && ` contra ${MODOS[continuar.modo].nombre}`}</button>}
        {Object.entries(MODOS).filter(([, m]) => m.ia).map(([k, m], i) => <button key={k} className="boton ancho bot" id={k} onClick={() => empezar(k)}>
          <img src={`${BASE}/bots/${k}.svg`} alt="" width="52" height="52" /><b>{i + 1}. {m.nombre}</b><small>{m.guia[0].toUpperCase() + m.guia.slice(1)}</small></button>)}
        {enHub && <a className="nota" href={`${GAMEHUB}/hub`}>¿Contra alguien de la familia? Abre una sala desde el GameHub</a>}
      </> : relevo ? <>
        <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M25 10h50M25 90h50M32 10c0 25 36 28 36 40S32 65 32 90M68 10c0 25-36 28-36 40s36 15 36 40" /><path d="M42 80h16" strokeWidth="8" /></svg>
        <h2>{relevo === "inicio" ? "Empieza" : "Turno de"} {nombre(S.turno)}</h2>
        {linAviso && <p>{linAviso}</p>}
        <p>Pasa el dispositivo a {nombre(S.turno)}. Las cartas están ocultas.</p>
        <button className="boton principal" id="relevoBoton" autoFocus onClick={() => { setRelevo(null); setBloqueado(false); }}>Soy {nombre(S.turno)}: ver mis cartas</button>
        {relevo === "inicio" && <button className="boton ancho" id="bOnline" onClick={() => empezar("online")}>¿Tenéis dos dispositivos? Jugar online</button>}
      </> : salaHub ? <>
        <h2>Sala {salaHub}</h2>
        {sala && S ? <p aria-live="polite">{error || `Esperando a ${nombre(1)}. La partida empezará sola cuando entre.`}</p>
          : error ? <><p className="error" role="alert">{error}</p>
            {!sinSesion && <button className="boton principal ancho" disabled={ocupado} onClick={entrarHub}>Entrar de nuevo</button>}</>
          : <p aria-live="polite">Entrando en la sala…</p>}
        <a className="boton ancho" id="aHub" href={`${GAMEHUB}/${sinSesion ? "login" : "salas"}`}>{sinSesion ? "Iniciar sesión en el GameHub" : "Volver al GameHub"}</a>
      </> : sala ? (S ? <>
        <h2>Partida creada</h2><p>Envía el enlace o este código a tu rival:</p>
        <p className="codigo">{sala.codigo}</p>
        <button className="boton principal ancho" id="bCompartir" onClick={compartir}>{copiado ? "Enlace copiado" : "Compartir enlace"}</button>
        <p aria-live="polite">{error || "Esperando al rival. La partida empezará sola cuando entre."}</p>
      </> : <p aria-live="polite">{error || "Conectando con la partida…"}</p>) : invitacion && codigo === invitacion ? <>
        <h2>Te retan a un duelo</h2><p className="codigo">{invitacion}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton principal ancho" id="bAceptar" disabled={ocupado} onClick={() => entrar(`partidas/${invitacion}`, { accion: "unir" }, invitacion)}>{ocupado ? "Entrando…" : "Unirme a la partida"}</button>
        <button className="enlace" onClick={() => { setCodigo(""); setError(""); }}>Crear otra partida o usar otro código</button>
      </> : <>
        <h2>2 Jugadores online</h2><p>Cada uno juega desde su propio dispositivo.</p>
        <button className="boton principal ancho" id="bCrear" disabled={ocupado} onClick={() => entrar("partidas", {})}>{ocupado ? "Un momento…" : "Crear partida"}</button>
        <p className="nota">¿Tienes un código?</p>
        <form className="unirse" onSubmit={(e) => { e.preventDefault(); if (codigo.length === 5) entrar(`partidas/${codigo}`, { accion: "unir" }, codigo); else setError("El código tiene 5 caracteres."); }}>
          <input aria-label="Código de la partida" value={codigo} maxLength={5} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
          <button className="boton" disabled={ocupado}>Unirme</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      </>}
    </div></div>}

    <Dialogo abierto={verGuia} alCerrar={() => setVerGuia(false)}><Guia alCerrar={() => setVerGuia(false)} /></Dialogo>
    <Dialogo abierto={!!pregunta} alCerrar={() => setPregunta(null)}>{pregunta && <>
      <h2>{pregunta.titulo}</h2><p>{salaHub ? "Saldrás de la sala. Puedes volver a entrar desde el GameHub." : online ? "Saldrás de la partida online." : "Se perderá la partida en curso."}</p>
      <div className="pie"><button className="boton principal" id="bSi" onClick={() => { setPregunta(null); pregunta.si(); }}>{online ? "Salir de la partida" : "Empezar partida nueva"}</button>
        <button className="boton" onClick={() => setPregunta(null)}>Seguir jugando</button></div></>}</Dialogo>
    <Dialogo abierto={verFin && !!fin} alCerrar={() => setVerFin(false)}>{fin && S && <>
      <h2>{modo !== "dos" && fin.gana === 0 ? "¡Has ganado!" : `Gana ${online && !red.hub ? "tu rival" : nombre(fin.gana)}`}</h2>
      <p>{fin.motivo === "puntos" ? `${nombre(fin.gana)}: ${S.j[fin.gana].cronos} Cronos. La meta era ${CONFIG.metaCronos}.`
        : `${nombre(1 - fin.gana)}: ${S.j[1 - fin.gana].paradoja} de Paradoja. La línea temporal ha colapsado.`}</p>
      <div className="tabla"><table style={{ marginTop: 12 }}><thead><tr><th></th><th>Cronos</th><th>Paradoja</th></tr></thead>
        <tbody>{S.j.map((j, k) => <tr key={k}><td>{nombre(k)}</td><td>{j.cronos}</td><td>{j.paradoja}</td></tr>)}</tbody></table></div>
      {red.hub && enLinea && <p style={{ marginTop: 12 }} id="serie">{red.hub.meta > 1 && <><b>Serie: {red.hub.victorias.join(" – ")}</b>{red.hub.terminada ? "." : `. Gana quien llegue a ${red.hub.meta} victorias.`}<br /></>}
        {!red.hub.terminada ? "Se guardará una sola victoria, la de quien gane la serie." : red.hub.guardado ? "Resultado guardado en el GameHub." : "Guardando el resultado en el GameHub…"}</p>}
      {online && !red.hub && red.revancha[1] && !red.revancha[0] && <p style={{ marginTop: 12 }}><b>Tu rival quiere la revancha.</b></p>}
      <div className="pie">{online && red.hub?.terminada ? <a className="boton principal" id="aFin" href={`${GAMEHUB}/salas`}>Volver al GameHub</a> : online
        ? <button className="boton principal" id="bRevancha" disabled={red.revancha[0]} onClick={() => enviar({ accion: "revancha" })}>{red.revancha[0] ? "Esperando al rival…" : red.hub ? "Siguiente partida" : red.revancha[1] ? "Aceptar revancha" : "Pedir revancha"}</button>
        : <button className="boton principal" id="bOtra" onClick={() => empezar()}>Jugar otra vez</button>}
        {enHub && !(online && red.hub?.terminada) && <a className="boton" id="aVolver" href={`${GAMEHUB}/hub`}>Volver al GameHub</a>}
        <button className="boton" onClick={() => setVerFin(false)}>Ver el tablero</button></div></>}</Dialogo>
  </>;
}
