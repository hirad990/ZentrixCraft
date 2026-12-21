import type { Metadata } from 'next';
import '@/app/globals.css';
import { Providers } from '@/components/providers';
import { SiteShell } from '@/components/site-shell';

export const metadata: Metadata = {
  title: { default: 'ZentrixCraft — Minecraft Network', template: '%s | ZentrixCraft' },
  description: 'Join ZentrixCraft, a Minecraft network featuring Lifesteal, PvP, Duels, BedWars and Arcade.',
  applicationName: 'Zentrix Network',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://hirad990.github.io/ZentrixCraft'),
  icons: { icon: '/favicon.svg' },
  openGraph: {
    title: 'ZentrixCraft — Minecraft Network',
    description: 'Find your next game on ZentrixCraft.',
    type: 'website'
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}
