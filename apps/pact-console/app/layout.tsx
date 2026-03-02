import type { Metadata } from "next";
import "./globals.css";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = {
  title: "pact_ console",
  description: "Pact Cloud report console",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "var(--font-sans)",
          backgroundColor: "var(--bg-0)",
          color: "var(--text-0)",
          minHeight: "100vh",
        }}
      >
        <TopBar />
        {children}
      </body>
    </html>
  );
}
