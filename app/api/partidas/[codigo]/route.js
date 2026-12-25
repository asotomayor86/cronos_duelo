import { consultar, ErrorJuego, jugar, responder, revancha, unir } from "@/lib/partidas";

const datos = async (peticion, params) => [(await params).codigo.toUpperCase(), peticion.headers.get("x-ficha")];

export const GET = (peticion, { params }) => responder(async () => consultar(...(await datos(peticion, params))));

export const POST = (peticion, { params }) => responder(async () => {
  const [codigo, ficha] = await datos(peticion, params);
  const c = await peticion.json().catch(() => null);
  if (c?.accion === "unir") return unir(codigo, ficha);
  if (c?.accion === "jugar") return jugar(codigo, ficha, c);
  if (c?.accion === "revancha") return revancha(codigo, ficha);
  throw new ErrorJuego("Acción no válida.");
});
