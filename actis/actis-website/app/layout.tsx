import { SiteHeader } from "@/components/SiteHeader";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ACTIS — Audit-Compliant Transaction Integrity Standard",
  description:
    "Vendor-neutral standard for cryptographic integrity verification and deterministic replay of transaction evidence.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased min-h-screen flex flex-col">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[#e5e5e5] bg-white mt-auto">
          <div className="max-w-content mx-auto px-6 py-6 text-sm text-[#1a1a1a]">
            <p className="text-[#666] mb-2">
              This site hosts the public standard, schema, and test vector
              corpus;{" "}
              <a
                href="https://github.com/actis-spec/actis"
                className="hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub (actis-spec/actis)
              </a>{" "}
              is the canonical source repository.
            </p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>ACTIS Standard</span>
              <span aria-hidden="true">·</span>
              <span>actis.world</span>
              <span aria-hidden="true">·</span>
              <a
                href="mailto:info@actis.world"
                className="hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                info@actis.world
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="https://github.com/actis-spec/actis"
                className="hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
