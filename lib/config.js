/* ╔══════════════════════════════════════════════════════════════════╗
   ║  CONFIGURACIÓN: cambia aquí los números. Las cartas, la guía de  ║
   ║  reglas y la IA se actualizan solas.                             ║
   ╚══════════════════════════════════════════════════════════════════╝
   cronos   = Cronos que gana quien la juega
   paradoja = Paradoja que recibe quien la juega (negativo = la reduce)
   rival    = Paradoja que recibe el rival
   extra    = Cronos adicionales si la carta activa una sinergia            */
export const CARTAS = {
  //            nombre                          época              copias      cronos      paradoja      rival     extra
  reliquia : { nombre:"Reliquia Antigua",    epoca:"Pasado",    copias:4,  cronos:4,   paradoja: 3,  rival:0,  extra:0 },
  sabotaje : { nombre:"Sabotaje Histórico",  epoca:"Pasado",    copias:4,  cronos:1,   paradoja: 1,  rival:6,  extra:0 },
  ancla    : { nombre:"Ancla Temporal",      epoca:"Presente",  copias:4,  cronos:1,   paradoja:-4,  rival:0,  extra:0 },
  bucle    : { nombre:"Bucle Infinito",      epoca:"Presente",  copias:4,  cronos:3,   paradoja: 2,  rival:0,  extra:1 },
  anillos  : { nombre:"Anillos Cuánticos",   epoca:"Futuro",    copias:4,  cronos:6,   paradoja: 6,  rival:0,  extra:0 },
  inversion: { nombre:"Inversión Temporal",  epoca:"Futuro",    copias:4,  cronos:1,   paradoja:-3,  rival:3,  extra:0 },
  virus    : { nombre:"Virus Cuántico",      epoca:"Especial",  copias:2,  cronos:10,  paradoja: 5,  rival:0,  extra:0 },
};
// Texto de la franja superior de las cartas que no son de época
const ROTULO = { Especial:"Micro" };
export const rotulo = e => ROTULO[e] || e;
export const CONFIG = {
  metaCronos: 35,          // victoria por puntos
  limiteParadoja: 25,      // derrota por colapso
  cartasEnMano: 5,
  resonancia: 2,           // misma época que la última carta de la línea
  flujo: 3,                // completar Pasado → Presente → Futuro
  descarte: -2,            // Paradoja total al descartar una o varias cartas en vez de jugar (null = sin descarte)
  cronosSegundo: 1,        // Cronos iniciales de quien juega en segundo lugar
  ventajaIA: { facil:0, media:0, dificil:0, extremo:3 },   // Cronos iniciales extra de la IA
};
export const MODOS = {
  dos:     { menu:"2 Jugadores (1 dispositivo)", nombre:"Jugador 2" },
  online:  { menu:"2 Jugadores online",         nombre:"Rival" },
  facil:   { menu:"1 Jugador vs IA Fácil",     nombre:"IA Fácil",   guia:"juega cartas al azar y apenas vigila su Paradoja." },
  media:   { menu:"1 Jugador vs IA Media",     nombre:"IA Media",   guia:"busca sinergias de época y se estabiliza cuando su Paradoja sube demasiado." },
  dificil: { menu:"1 Jugador vs IA Difícil",   nombre:"IA Difícil", guia:"evalúa toda su mano en cada turno para sumar Cronos, activar sinergias y presionar tu Paradoja." },
  extremo: { menu:"1 Jugador vs IA Extremo",   nombre:"IA Extremo", guia:"simula cientos de finales posibles antes de cada jugada, incluido el mejor momento para el Virus Cuántico. No ve tu mano: solo cuenta las cartas ya jugadas." },
};
