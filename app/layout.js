import "./globals.css";

export const metadata = {
  title: "Cronos: Duelo Temporal",
  description: "Juego de cartas por turnos: 2 jugadores en un dispositivo, online o contra la IA.",
};
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0e242b" };

export default function Layout({ children }) {
  return <html lang="es"><body>{children}</body></html>;
}
