import { CARTAS, CONFIG, MODOS } from "./config";
import { aplicar, baraja, efecto, prohibida } from "./motor";

/* ───────────── Inteligencia artificial ───────────── */
function acciones(s){             // sin repetir cartas iguales
  const vistas = new Set(), r = [];
  s.j[s.turno].mano.forEach((id,i) => { if (vistas.has(id)) return; vistas.add(id);
    if (!prohibida(s,i)) r.push({i}); if (CONFIG.descarte!==null) r.push({i,descarta:true}); });
  return r;
}
const mejor = (lista, f) => { let m=null, v=-Infinity; for (const a of lista){ const x=f(a)+Math.random()*.01; if (x>v){v=x;m=a;} } return m; };
const peligro = p => .35 + 1.8*(p/CONFIG.limiteParadoja)**2;
export const colapsa = (s,a) => s.j[s.turno].paradoja + efecto(s,a).paradoja >= CONFIG.limiteParadoja;

function valorar(s, a){           // valor inmediato de una jugada
  const yo=s.j[s.turno], otro=s.j[1-s.turno], e=efecto(s,a);
  const p=Math.max(0,yo.paradoja+e.paradoja), r=otro.paradoja+e.rival;
  if (p>=CONFIG.limiteParadoja) return -1000;
  if (r>=CONFIG.limiteParadoja || yo.cronos+e.cronos>=CONFIG.metaCronos) return 1000;
  let v = e.cronos + e.rival*peligro(r) - (p-yo.paradoja)*peligro(Math.max(p,yo.paradoja));
  if (a.descarta) v -= CARTAS[yo.mano[a.i]].cronos*.2;
  return v;
}
function simular(s, a, yo){       // reparte lo que no se ve y juega hasta el final
  const c = { turno:s.turno, linea:s.linea.slice(-2), j:s.j.map((j,k) => {
    if (k===yo) return { ...j, mano:[...j.mano], mazo:baraja([...j.mazo]), usadas:[...j.usadas] };
    const oculto = baraja([...j.mano,...j.mazo]);
    return { ...j, mano:oculto.splice(0,j.mano.length), mazo:oculto, usadas:[...j.usadas] }; }) };
  let fin = aplicar(c, a), n = 0;
  while (!fin && n++<80) fin = aplicar(c, mejor(acciones(c), x => valorar(c,x)));
  return fin ? (fin.gana===yo ? 1 : 0) : .5;
}
export function elegirIA(s, bot, ms=350){
  const { ia, azar: despiste } = MODOS[bot], nivel = Math.random() < despiste ? "facil" : ia;
  const todas = acciones(s), posibles = todas.filter(a => !a.descarta), jugar = posibles.length ? posibles : todas, j = s.j[s.turno];
  const azar = l => l[Math.random()*l.length|0];
  if (nivel==="facil"){
    const a = azar(jugar);
    return colapsa(s,a) && Math.random()<.5 ? azar(todas) : a;
  }
  if (nivel==="media"){
    if (j.paradoja >= CONFIG.limiteParadoja*.6) return mejor(todas, a => { const e=efecto(s,a); return -e.paradoja*3+e.cronos; });
    return mejor(jugar, a => { const e=efecto(s,a); return (colapsa(s,a)?-100:0)+e.cronos+(e.sin?4:0); });
  }
  const directa = mejor(todas, a => valorar(s,a));
  if (nivel==="dificil" || valorar(s,directa)>=1000) return directa;
  // Extremo: simulaciones de Monte Carlo sobre las jugadas que no son suicidas
  const cand = todas.filter(a => !colapsa(s,a)); if (cand.length<2) return directa;
  const pts = cand.map(a => a.i===directa.i && !a.descarta===!directa.descarta ? 1 : 0), t0 = performance.now();
  for (let n=0; n<300 && performance.now()-t0<ms; n++) cand.forEach((a,k) => pts[k]+=simular(s,a,s.turno));
  return cand[pts.indexOf(Math.max(...pts))];
}
