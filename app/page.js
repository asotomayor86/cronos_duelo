import Juego from "@/components/Juego";

// El GameHub abre el juego con ?sala=CÓDIGO, o con ?bot para elegir rival de la IA
export default async function Pagina({ searchParams }) {
  const { sala, bot } = await searchParams;
  const codigo = typeof sala === "string" ? sala.trim().toUpperCase() : "";
  return <Juego hub={/^[A-Z0-9]{4,12}$/.test(codigo) ? codigo : null} bots={bot !== undefined} />;
}
