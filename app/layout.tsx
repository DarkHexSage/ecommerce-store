import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Clocks & Shoes',
  description: 'Timepieces and footwear, done well.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-paper text-ink min-h-screen">
        <header className="border-b border-black/10 px-6 py-4">
          <a href="/" className="text-lg font-semibold tracking-tight">
            Clocks &amp; Shoes
          </a>
        </header>
        <main className="px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
