import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BriefReady — Evidence-Backed Project Clarification',
  description:
    'Paste a vague client request and get a trust-checked brief, missing decisions, and a message ready to send back to the client.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
