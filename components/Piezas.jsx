import { useEffect, useRef } from "react";
import { CARTAS, CONFIG, MODOS, rotulo } from "@/lib/config";
import { ARTE, ESCENAS } from "@/lib/arte";

export const signo = (n) => (n > 0 ? "+" + n : n < 0 ? "−" + -n : "0");

export function resumen(e) {
  const t = [];
  if (e.cronos) t.push(`${signo(e.cronos)} Cronos` + (e.sin ? ` (${e.sin.tipo} ${signo(e.sin.valor)})` : ""));
  if (e.paradoja) t.push(`${signo(e.paradoja)} Paradoja`);
  if (e.rival) t.push(`${signo(e.rival)} Paradoja al rival`);
  return t.join(", ");
}

const Arte = ({ id }) => <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: ARTE[id] }} />;

export const Escena = ({ id }) => (
  <div className="escena" id={id}>
    {Object.entries(ESCENAS).map(([k, v]) => <div key={k} className={k} dangerouslySetInnerHTML={{ __html: v }} />)}
  </div>
);

function Barra({ destello, clase, titulo, de, valor, previo, max }) {
  const w = (x) => Math.min(100, (x / max) * 100) + "%";
  return <>
    <div className={`dato ${destello ? "decisivo" : ""}`}><span>{titulo}</span><b>{valor}{previo !== valor && ` → ${previo}`} / {max}</b></div>
    <div className={`barra ${clase} ${destello ? "destello" : ""}`} role="progressbar" aria-label={`${titulo} de ${de}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(valor, max)}>
      <i className="previa" style={{ width: w(Math.max(valor, previo)) }} /><i style={{ width: w(Math.min(valor, previo)) }} />
    </div>
  </>;
}
export function Marcador({ destello, nombre, activo, estado, cronos, paradoja }) {
  return <div className={`marcador ${activo ? "activo" : ""}`}>
    <h2>{nombre}{activo && <small>En turno</small>}</h2>
    <Barra destello={destello === "cronos"} clase="verde" titulo="Cronos" de={nombre} valor={estado.cronos} previo={cronos} max={CONFIG.metaCronos} />
    <Barra destello={destello === "paradoja"} clase="roja" titulo="Paradoja" de={nombre} valor={estado.paradoja} previo={paradoja} max={CONFIG.limiteParadoja} />
  </div>;
}

export function Linea({ linea, nombre, partida }) {
  const via = useRef(null), n = linea.length, ult = n ? CARTAS[linea[n - 1].id].epoca : "";
  useEffect(() => { via.current.scrollLeft = via.current.scrollWidth; }, [n, partida]);
  const ops = [];
  if (n && ult !== "Especial") ops.push(`${ult} +${CONFIG.resonancia}`);
  if (ult === "Presente" && n > 1 && CARTAS[linea[n - 2].id].epoca === "Pasado") ops.push(`Futuro +${CONFIG.flujo}`);
  return <section className="linea" aria-label="Línea temporal">
    <Escena />
    <p id="pista">Sinergia ahora: {ops.length ? <b>{ops.join(" · ")}</b> : "ninguna"}</p>
    <div className="via" ref={via} tabIndex={0}>
      {!n && <p className="vacia">La línea temporal está vacía.<br />La primera carta marcará la época.</p>}
      {linea.map((x, k) => <span key={`${partida}-${k}`} style={{ display: "contents" }}>
        {k > 0 && <span className={`nexo ${x.sin ? "sin" : ""}`} data-v={x.sin ? `+${x.sin.valor}` : undefined} title={x.sin?.tipo} />}
        <div className={`jugada ${k === n - 1 ? "nueva" : ""}`}>
          <div className={`carta mini ${CARTAS[x.id].epoca}`}><span className="epoca">{rotulo(CARTAS[x.id].epoca)}</span><Arte id={x.id} /><strong>{CARTAS[x.id].nombre}</strong></div>
          <span className="dueno">{nombre(x.quien)}</span>
        </div>
      </span>)}
    </div>
  </section>;
}

export function Carta({ id, elegida, marcada, libre, vetada, sinergia, alPulsar }) {
  const c = CARTAS[id];
  const fila = (t, v, bien) => (v ? <div><span>{t}</span><b className={bien ? "bien" : "mal"}>{signo(v)}</b></div> : null);
  return <button className={`carta ${c.epoca} ${elegida ? "elegida" : ""} ${marcada ? "marcada" : ""} ${vetada ? "vetada" : ""}`} aria-pressed={!!(elegida || marcada)} disabled={!libre} onClick={alPulsar}>
    <span className="epoca">{rotulo(c.epoca)}</span><Arte id={id} />
    {marcada ? <span className="sello veto">Descartar</span> : vetada ? <span className="sello veto">No jugable</span> : sinergia && <span className="sello">+{sinergia.valor}</span>}
    <strong>{c.nombre}</strong>
    <span className="efectos">{fila("Cronos", c.cronos, c.cronos > 0)}{fila("Paradoja", c.paradoja, c.paradoja < 0)}{fila("P. rival", c.rival, c.rival > 0)}</span>
  </button>;
}

export function Dialogo({ abierto, alCerrar, children }) {
  const r = useRef(null);
  useEffect(() => { const d = r.current; if (abierto && !d.open) d.showModal(); if (!abierto && d.open) d.close(); }, [abierto]);
  return <dialog ref={r} onClose={alCerrar} onClick={(e) => e.target === r.current && alCerrar()}>{abierto && children}</dialog>;
}

export function Guia({ alCerrar }) {
  const C = CONFIG, cartas = Object.values(CARTAS), total = cartas.reduce((a, c) => a + c.copias, 0);
  return <>
    <button className="boton cierra" onClick={alCerrar}>Cerrar</button><h2>Guía de reglas</h2>
    <h3>Objetivo</h3><ul>
      <li><b>Victoria por puntos:</b> llega a {C.metaCronos} Cronos y ganas al instante.</li>
      <li><b>Colapso:</b> si llegas a {C.limiteParadoja} de Paradoja, pierdes al instante.</li>
      {C.descarte !== null && <li><b>Carta no jugable:</b> si una carta te hace llegar a {C.metaCronos} Cronos y también a {C.limiteParadoja} de Paradoja, no puedes jugarla. Juega otra o descártala.</li>}</ul>
    <h3>Tu turno</h3><ul>
      <li>Juega una carta de tu mano en la línea temporal y roba hasta tener {C.cartasEnMano}.</li>
      {C.descarte !== null && <li>O descarta una, varias o todas tus cartas: pulsa Descartar, elige las cartas y pulsa Descartar otra vez. Recibes {signo(C.descarte)} Paradoja en total, robas hasta tener {C.cartasEnMano} y termina tu turno.</li>}
      <li>Empieza un jugador al azar.{C.cronosSegundo ? ` El otro comienza con +${C.cronosSegundo} Cronos.` : ""}</li>
      <li>La Paradoja nunca baja de 0. Si tu mazo se agota, se barajan tus cartas usadas.</li></ul>
    <h3>Sinergias</h3><p>La línea es compartida: también cuentan las cartas del rival.</p><ul>
      <li><b>Resonancia, +{C.resonancia} Cronos:</b> tu carta es de la misma época que la última.</li>
      <li><b>Flujo temporal, +{C.flujo} Cronos:</b> juegas Futuro justo después de Pasado y Presente, en ese orden.</li>
      {cartas.filter((c) => c.extra).map((c) => <li key={c.nombre}><b>{c.nombre}</b> suma +{c.extra} Cronos extra cuando activa una sinergia.</li>)}
      <li>Las cartas especiales (Micro) no activan sinergias y cortan la cadena.</li></ul>
    <h3>Cartas</h3><p>Cada jugador tiene su propia baraja de {total} cartas.</p>
    <div className="tabla"><table>
      <thead><tr><th>Carta</th><th>Época</th><th>Copias</th><th>Cronos</th><th>Paradoja</th><th>Paradoja rival</th></tr></thead>
      <tbody>{cartas.map((c) => <tr key={c.nombre}><td><b>{c.nombre}</b></td><td>{rotulo(c.epoca)}</td><td>{c.copias}</td><td>{signo(c.cronos)}</td><td>{signo(c.paradoja)}</td><td>{signo(c.rival)}</td></tr>)}</tbody>
    </table></div>
    <h3>Bots, de más fácil a más difícil</h3><ul>{Object.entries(MODOS).filter(([, m]) => m.guia).map(([k, m]) =>
      <li key={k}><b>{m.nombre}:</b> {m.guia[0].toUpperCase() + m.guia.slice(1)} {C.ventajaIA[k] ? <b>Empieza con +{C.ventajaIA[k]} Cronos.</b> : ""}</li>)}</ul>
    <p>Todos usan las mismas cartas y reglas que tú. Solo Ragnarbot tiene bonificación. Jugando desde el GameHub con tu cuenta, el resultado cuenta en las estadísticas; las partidas a medias no cuentan.</p>
    <h3>2 Jugadores</h3><ul>
      <li><b>En un dispositivo:</b> tras cada turno, una pantalla oculta las cartas hasta que lo tenga el otro jugador.</li>
      <li><b>Online:</b> crea una partida y envía el enlace o el código. Cada jugador ve solo su mano. Si se corta la conexión, vuelve a abrir el enlace en el mismo navegador. Las partidas sin actividad caducan a los 2 días.</li>
      <li><b>GameHub:</b> crea allí una sala con dos jugadores. El resultado cuenta en las estadísticas de la familia. Una serie a varias victorias cuenta como una sola.</li></ul>
  </>;
}
