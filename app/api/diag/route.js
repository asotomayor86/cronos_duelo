import { claveAceptada } from "@/lib/hub";
import { responder } from "@/lib/partidas";

export const dynamic = "force-dynamic";
// ¿Acepta el GameHub la clave de resultados? No guarda nada
export const GET = () => responder(async () => ({ clave: await claveAceptada() }));
