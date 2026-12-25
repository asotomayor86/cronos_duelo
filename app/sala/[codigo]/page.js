import Juego from "@/components/Juego";

export const metadata = { title: "Te retan a un duelo · Cronos", robots: { index: false } };

export default async function Sala({ params }) { return <Juego invitacion={(await params).codigo.toUpperCase().slice(0, 5)} />; }
