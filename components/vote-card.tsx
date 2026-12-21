'use client';

import { ExternalLink, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface VoteSite {
  id: string;
  name: string;
  url: string;
}

export function VoteCard({ sites }: { sites: VoteSite[] }) {
  function openSite(site: VoteSite) {
    window.open(site.url, '_blank', 'noopener,noreferrer');
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-3"><span className="grid size-11 place-items-center rounded-xl bg-accent/15 text-accent-light"><Ticket size={21} /></span><div><h3 className="font-bold text-white">Vote for ZentrixCraft</h3><p className="text-xs text-muted">Credits are issued after a verified server vote.</p></div></div>
      {sites.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-5 py-8 text-center"><p className="font-semibold text-white">Voting sites are being configured.</p><p className="mt-2 text-sm leading-6 text-muted">The network team will publish voting links here when the listing pages are ready.</p></div>
      ) : (
        <div className="grid gap-2">{sites.map((site) => <div key={site.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-black/10 p-3"><span className="text-sm font-semibold text-slate-200">{site.name}</span><Button size="sm" onClick={() => openSite(site)}>Open vote site <ExternalLink size={13} /></Button></div>)}</div>
      )}
      <p className="mt-4 text-xs leading-5 text-muted">Your username is read from the vote notification sent by the listing site to the Minecraft server. Your profile and leaderboard refresh after the server confirms the vote.</p>
    </Card>
  );
}
