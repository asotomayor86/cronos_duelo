/* ───────────── Ilustraciones SVG ───────────── */
const svg = t => `<svg viewBox="0 0 100 70" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${t}</svg>`;
export const ARTE = {
  reliquia: svg(`<circle cx="50" cy="22" r="11" fill="#f2b632" stroke="none"/><path d="M50 3v4M31 9l4 3M69 9l-4 3M25 24h6M69 24h6" stroke="#d8921a"/><path d="M50 20 86 64H14z" fill="#e3a659"/><path d="M50 20 62 64H14z" fill="#f3cf93" stroke="none"/><path d="M50 20 86 64H14zM50 20l12 44M41 31h20M32 42h34M23 53h36" stroke-width="2.5"/>`),
  sabotaje: svg(`<circle cx="50" cy="35" r="29" fill="#fff8e6"/><path d="M50 11v5M50 54v5M26 35h5M69 35h5"/><path d="M50 35 38 24M50 35l4 14" stroke-width="4"/><path d="M66 6 56 20l8 7-9 10 13 8-5 17" stroke="#b3261e" stroke-width="4"/><path d="m80 8 8-4M84 20h9M80 58l9 5" stroke="#b3261e"/>`),
  ancla: svg(`<circle cx="50" cy="35" r="32" fill="#9fe6da" stroke="none" opacity=".55"/><circle cx="50" cy="35" r="23" fill="#d6fbf4" stroke="none"/><circle cx="50" cy="12" r="6" stroke-width="4"/><path d="M50 18v44M38 26h24M27 42c2 12 11 20 23 20s21-8 23-20M27 42l-5 8M27 42l8 6M73 42l5 8M73 42l-8 6" stroke-width="5"/><path d="M12 14v8M8 18h8M88 12v8M84 16h8" stroke="#d99a1c" stroke-width="2.5"/>`),
  bucle: svg(`<path d="M50 35C40 18 14 14 14 35s26 17 36 0 36-21 36 0-26 17-36 0z" stroke-width="12"/><path d="M50 35C40 18 14 14 14 35s26 17 36 0 36-21 36 0-26 17-36 0z" stroke="#8be0d2" stroke-width="4"/><circle cx="24" cy="24" r="4" fill="#f2b632" stroke="none"/><circle cx="76" cy="46" r="4" fill="#f2b632" stroke="none"/>`),
  anillos: svg(`<ellipse cx="50" cy="35" rx="35" ry="11"/><ellipse cx="50" cy="35" rx="35" ry="11" transform="rotate(60 50 35)" stroke="#4f9be8"/><ellipse cx="50" cy="35" rx="35" ry="11" transform="rotate(-60 50 35)" stroke="#8a6be0"/><circle cx="50" cy="35" r="8" fill="#f2b632" stroke-width="2"/><g fill="currentColor" stroke="none"><circle cx="85" cy="35" r="4"/><circle cx="32.5" cy="65" r="4"/><circle cx="32.5" cy="5" r="4"/></g>`),
  inversion: svg(`<path d="M18 24h56M61 10l15 14-15 14" stroke-width="7"/><path d="M82 47H26M39 33 24 47l15 14" stroke="#e08a1e" stroke-width="7"/>`),
  virus: svg(`<path d="M50 5v60M20 35h60M29 14l42 42M71 14 29 56" stroke-width="4"/><g fill="#d08bff" stroke-width="2"><circle cx="50" cy="6" r="5"/><circle cx="50" cy="64" r="5"/><circle cx="20" cy="35" r="5"/><circle cx="80" cy="35" r="5"/><circle cx="29" cy="14" r="5"/><circle cx="71" cy="56" r="5"/><circle cx="71" cy="14" r="5"/><circle cx="29" cy="56" r="5"/></g><circle cx="50" cy="35" r="19" fill="#9a3fe0"/><path d="M42 29h6v6h-6zM54 27h5v5h-5zM50 40h7v7h-7z" fill="#f4dcff" stroke="none"/>`),
};

/* ───────────── Fondos ilustrados ───────────── */
export const ESCENAS = (() => {
  const s = t => `<svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${t}</svg>`;
  const rect = (x,y,w,h,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const columna = (x,h,rota) => rect(x,370-h,24,h,"#4a2817")+rect(x+5,370-h,3,h,"#6d3d20")+rect(x+14,370-h,3,h,"#6d3d20")+rect(x-5,362,34,10,"#4a2817")+
    (rota?`<path d="M${x} ${371-h}l7-13 6 7 6-11 5 17z" fill="#4a2817"/>`:rect(x-6,360-h,36,11,"#4a2817"));
  let ciudad="", torres="";
  [[0,70,150],[62,58,215],[128,76,120],[196,50,250],[252,72,170],[318,44,290],[368,80,190],[440,56,240],[502,74,140],[568,48,265],[622,70,180],[684,56,225],[736,70,150]].forEach(([x,w,h],k) => {
    ciudad += rect(x,400-h,w,h,k%2?"#0d3a44":"#124b54");
    for (let y=412-h;y<385;y+=16) for (let i=x+8;i<x+w-8;i+=13) if ((i*7+y*3+k*5)%11<5) ciudad += rect(i,y,6,8,"#8f8a5c");
  });
  [[70,210],[185,150],[330,270],[470,190],[590,240],[715,165]].forEach(([x,h],k) => {
    torres += `<path d="M${x-26} 400L${x-9} ${400-h}h18L${x+26} 400z" fill="${k%2?"#16296b":"#1b3585"}"/><path d="M${x} ${400-h}v-34" stroke="#9fd0ff" stroke-width="3"/><ellipse cx="${x}" cy="${430-h}" rx="34" ry="8" fill="none" stroke="#7fe3ff" stroke-width="4"/><path d="M${x} ${450-h}V392" stroke="#7fe3ff" stroke-width="2" stroke-dasharray="6 9"/>`;
  });
  return {
    Pasado: s(`<circle cx="430" cy="235" r="62" fill="#f6c667"/><path d="M0 330Q140 285 300 325T620 310T800 325V400H0z" fill="#8f4f28"/><path d="M470 372 590 225 710 372z" fill="#6b3a1e"/><path d="M590 225 710 372H640z" fill="#54301b"/><path d="M0 368Q200 352 420 370T800 364V400H0z" fill="#3a2015"/>`+
      columna(60,150)+columna(125,150)+rect(48,204,113,16,"#4a2817")+columna(205,95,1)+columna(290,190)+columna(355,190)+rect(278,164,113,17,"#4a2817")+columna(430,70,1)+columna(735,130,1)),
    Presente: s(`<circle cx="610" cy="70" r="30" fill="#e6f5e8"/>`+ciudad),
    Futuro: s(`<g fill="#dfeaff"><circle cx="90" cy="60" r="2"/><circle cx="240" cy="110" r="2"/><circle cx="400" cy="40" r="2"/><circle cx="530" cy="95" r="2"/><circle cx="700" cy="120" r="2"/></g><circle cx="600" cy="100" r="42" fill="#f0a35e"/><ellipse cx="600" cy="100" rx="78" ry="14" fill="none" stroke="#ffd9a8" stroke-width="5" transform="rotate(-18 600 100)"/>`+torres+
      `<path d="M190 400a70 62 0 0 1 140 0zM505 400a60 52 0 0 1 120 0z" fill="#7fe3ff" opacity=".45"/><path d="M0 250q180-50 330 0M480 215q150-45 320 15" fill="none" stroke="#ffe08a" stroke-width="3" stroke-dasharray="26 16"/>`),
    Especial: s(`<g fill="none" stroke="#e2a8ff" stroke-width="3" opacity=".6">${[40,85,135,190,250,315,385].map((r,i)=>`<circle cx="400" cy="270" r="${r}" stroke-dasharray="${40+i*22} ${14+i*7}"/>`).join("")}</g><g stroke="#ff7ae0" stroke-width="4" fill="none" opacity=".75"><path d="M400 270 330 210 345 150 250 95M400 270l85-45 20-60 110-50M400 270l-90 50-70-15-120 60M400 270l75 60 80-10 110 65"/></g>${[[150,190,24],[640,235,30],[270,345,18],[520,120,16],[720,350,22],[60,330,16]].map(([x,y,r])=>`<g transform="translate(${x} ${y})"><path d="M0 ${-r*1.5}V${r*1.5}M${-r*1.5} 0H${r*1.5}M${-r} ${-r}L${r} ${r}M${r} ${-r}L${-r} ${r}" stroke="#d08bff" stroke-width="4"/><circle r="${r}" fill="#7a2bbd"/></g>`).join("")}`),
  };
})();
