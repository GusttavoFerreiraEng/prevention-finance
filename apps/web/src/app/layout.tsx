import type { Metadata } from "next";
import { headers } from "next/headers";
import { ToastProvider } from "@/components/ui/toast";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./auth.css";
import "./calendar.css";
import "./toast.css";

export const metadata: Metadata = {
  title: "Prevention Finance",
  description: "Controle financeiro da Vertex Prevention",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await headers(); // Nonce CSP é gerado por requisição; não reutilizar HTML estático.
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
