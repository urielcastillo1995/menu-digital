import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Salur — Descubre, elige y disfruta",
  description:
    "Salur: menú digital mobile-first. Descubre, elige y disfruta: explora, filtra, pregunta a la IA, ordena y paga desde tu teléfono.",
  manifest: "/manifest.webmanifest",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#E8552A",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
