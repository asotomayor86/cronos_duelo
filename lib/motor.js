import { CARTAS, CONFIG } from "./config";

/* ───────────── Motor de reglas (sin interfaz) ───────────── */
export const baraja = a => { for (let i=a.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; };
const mazoNuevo = () => baraja(Object.entries(CARTAS).flatMap(([id,c]) => Array(c.copias).fill(id)));

function robar(j){
  while (j.mano.length < CONFIG.cartasEnMano){
    if (!j.mazo.length){ if (!j.usadas.length) return; j.mazo = baraja(j.usadas); j.usadas = []; }
    j.mano.push(j.mazo.pop());
  }
}
export function crearEstado(ventaja=0){
  const turno = Math.random()<.5 ? 0 : 1;
  const j = [0,1].map(() => ({ cronos:0, paradoja:0, mano:[], mazo:mazoNuevo(), usadas:[] }));
  j[1-turno].cronos += CONFIG.cronosSegundo; j[1].cronos += ventaja;
  j.forEach(robar);
  return { j, turno, linea:[] };
}
export function sinergia(linea, id){
  const c = CARTAS[id], n = linea.length;
  if (c.epoca==="Especial" || !n) return null;
  const ult = CARTAS[linea[n-1].id].epoca;
  if (ult===c.epoca) return { tipo:"Resonancia", valor:CONFIG.resonancia+c.extra };
  if (c.epoca==="Futuro" && ult==="Presente" && n>1 && CARTAS[linea[n-2].id].epoca==="Pasado")
    return { tipo:"Flujo temporal", valor:CONFIG.flujo+c.extra };
  return null;
}
export function efecto(s, a){            // a = {i} al jugar; {descarta, cartas:[i…]} o {descarta, i} al descartar
  if (a.descarta) return { cronos:0, paradoja:CONFIG.descarte, rival:0, sin:null };
  const id = s.j[s.turno].mano[a.i], c = CARTAS[id], sin = sinergia(s.linea, id);
  return { cronos:c.cronos+(sin?sin.valor:0), paradoja:c.paradoja, rival:c.rival, sin };
}
// Una carta que alcanza la meta de Cronos pero también el límite de Paradoja no se puede jugar (sí descartar)
export function prohibida(s, i){
  if (CONFIG.descarte===null) return false;       // sin descarte podría no quedar ninguna jugada
  const yo = s.j[s.turno], e = efecto(s, {i});
  return yo.cronos+e.cronos >= CONFIG.metaCronos && yo.paradoja+e.paradoja >= CONFIG.limiteParadoja;
}
export function aplicar(s, a){           // devuelve null o {gana, motivo}; pasa el turno si nadie gana
  const q = s.turno, yo = s.j[q], otro = s.j[1-q], e = efecto(s, a);
  if (a.descarta) for (const i of [...(a.cartas||[a.i])].sort((x,y) => y-x)) yo.usadas.push(yo.mano.splice(i,1)[0]);
  else { const id = yo.mano.splice(a.i,1)[0]; yo.usadas.push(id); s.linea.push({ id, quien:q, sin:e.sin }); }
  yo.cronos += e.cronos;
  yo.paradoja = Math.max(0, yo.paradoja+e.paradoja);
  otro.paradoja = Math.max(0, otro.paradoja+e.rival);
  if (yo.paradoja >= CONFIG.limiteParadoja) return { gana:1-q, motivo:"colapso" };   // el colapso manda sobre los puntos
  if (otro.paradoja >= CONFIG.limiteParadoja) return { gana:q, motivo:"colapso" };
  if (yo.cronos >= CONFIG.metaCronos) return { gana:q, motivo:"puntos" };
  robar(yo); s.turno = 1-q;
  return null;
}
