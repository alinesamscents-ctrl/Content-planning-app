import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'Cadence — Instagram Content Planning & Approval',
  description:
    'Multi-brand Instagram content planning, visual grid preview, and stakeholder approval studio.',
  openGraph: {
    title: 'Cadence — Instagram Content Planning & Approval',
    description:
      'Multi-brand Instagram content planning, visual grid preview, and stakeholder approval studio.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Cadence — Instagram Content Planning & Approval',
    description:
      'Multi-brand Instagram content planning, visual grid preview, and stakeholder approval studio.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`dark ${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#09090B] font-sans text-zinc-100 antialiased selection:bg-zinc-200 selection:text-zinc-950"
      >
        {children}
      </body>
    </html>
  );
}
