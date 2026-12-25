/* ───────────── Música: coro sintetizado, composición original ───────────── */
const MUSICA = {
  volumen: 1, duracion: 6.5,       // segundos por acorde
  // notas MIDI: bajo, tenor, contralto, soprano y voz aguda
  acordes: [[38,50,57,65,69],[34,50,58,65,70],[41,53,60,65,72],[36,52,60,67,72],[43,50,58,67,74],[38,53,57,69,74],[33,52,57,67,73],[33,52,57,64,73]],
};
function crearCoro(ctx){            // devuelve {salida, cantar(acorde, inicio)}
  const g = (v,dest) => { const n=ctx.createGain(); n.gain.value=v; n.connect(dest); return n; };
  const salida = g(0,ctx.destination), voces = ctx.createGain(); let bus;
  // Formantes de una vocal «a» cantada
  [[620,5,1],[1080,7,.5],[2500,9,.16],[3100,10,.07]].forEach(([f,q,v]) => { const b=ctx.createBiquadFilter(); b.type="bandpass"; b.frequency.value=f; b.Q.value=q; voces.connect(b); b.connect(g(v*2.4,mezcla())); });
  const cuerpo = ctx.createBiquadFilter(); cuerpo.type="lowpass"; cuerpo.frequency.value=420; voces.connect(cuerpo); cuerpo.connect(g(.5,mezcla()));
  function mezcla(){       // señal directa + eco de catedral
    if (bus) return bus;
    bus = ctx.createGain(); bus.connect(g(.5,salida));
    const c = ctx.createConvolver(), n = ctx.sampleRate*3.5|0, ir = ctx.createBuffer(2,n,ctx.sampleRate);
    for (let k=0;k<2;k++){ const d=ir.getChannelData(k); let y=0; for (let i=0;i<n;i++){ y+=.35*((Math.random()*2-1)-y); d[i]=y*(1-i/n)**3; } }
    c.buffer = ir; bus.connect(c); c.connect(g(.8,salida)); return bus;
  }
  const vibratos = [4.7,5.3].map(f => { const o=ctx.createOscillator(), v=ctx.createGain(); o.frequency.value=f; v.gain.value=9; o.connect(v); o.start(); return v; });
  return { salida, cantar(acorde, t){
    const d = MUSICA.duracion;
    acorde.forEach((m,k) => {
      const e = ctx.createGain(), nivel = [.10,.09,.08,.07,.05][k], r = t+k*.12;
      e.gain.setValueAtTime(0,r); e.gain.linearRampToValueAtTime(nivel,r+1.8); e.gain.setValueAtTime(nivel,r+d-1); e.gain.linearRampToValueAtTime(0,r+d+1.6);
      e.connect(voces);
      [-8,7].forEach((c,i) => { const o=ctx.createOscillator(); o.type="sawtooth"; o.frequency.value=440*2**((m-69)/12); o.detune.value=c+Math.random()*4-2; vibratos[i].connect(o.detune); o.connect(e); o.start(r); o.stop(r+d+1.7);
        o.onended = () => { vibratos[i].disconnect(o.detune); if (i) e.disconnect(); }; });
    });
  } };
}
export const musica = { ctx:null, coro:null, suena:false, n:0, prox:0, alCambiar(){},
  poner(si){
    const AC = window.AudioContext||window.webkitAudioContext; if (!AC) return;
    if (!this.ctx){ if (!si) return; this.ctx=new AC(); this.coro=crearCoro(this.ctx); setInterval(()=>this.paso(),500); }
    this.suena = si; const c=this.ctx, v=this.coro.salida.gain;
    v.cancelScheduledValues(c.currentTime); v.setTargetAtTime(si?MUSICA.volumen:0,c.currentTime,si?.6:.12);
    if (si){ c.resume(); this.paso(); } else setTimeout(()=>{ if (!this.suena) c.suspend(); },700);
    this.alCambiar(si);
    try { localStorage.setItem("cronos-musica",si?"si":"no"); } catch(e){}
  },
  paso(){                           // programa el siguiente acorde con antelación
    if (!this.suena) return;
    const ahora=this.ctx.currentTime; if (this.prox<ahora) this.prox=ahora+.1;
    while (this.prox<ahora+3){ this.coro.cantar(MUSICA.acordes[this.n++%MUSICA.acordes.length],this.prox); this.prox+=MUSICA.duracion; }
  }
};
