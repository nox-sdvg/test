import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Личный вестник — календарь, привычки и новости",
  description:
    "Персональный портал с календарём привычек, развлекательным блоком и реальными новостями с прозрачной адаптацией.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
