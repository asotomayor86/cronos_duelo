import { entrarHub, responder } from "@/lib/partidas";

export const POST = (peticion, { params }) => responder(async () =>
  entrarHub((await params).codigo.toUpperCase(), peticion.headers.get("cookie"), peticion.headers.get("x-ficha")));
