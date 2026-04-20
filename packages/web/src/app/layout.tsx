import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Providers } from "./providers";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Eterna NFT Minter",
  description: "Open-source NFT image minter for Ethereum.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <header className="border-b border-neutral-800">
            <div className="mx-auto max-w-5xl px-4 py-4 flex items-center justify-between">
              <Link href="/" className="font-mono text-lg font-semibold">
                eterna / nft-minter
              </Link>
              <nav className="flex items-center gap-4 text-sm">
                <Link href="/" className="hover:text-white text-neutral-300">
                  Mint
                </Link>
                <Link href="/batch" className="hover:text-white text-neutral-300">
                  Batch
                </Link>
              </nav>
            </div>
          </header>
          <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
