import { crearBot, responder } from "@/lib/partidas";

export const POST = (peticion) => responder(async () =>
  crearBot((await peticion.json().catch(() => null))?.bot, peticion.headers.get("cookie")));
