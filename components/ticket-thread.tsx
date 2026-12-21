'use client';

import { useState, type FormEvent } from 'react';
import { Send, LockKeyhole } from 'lucide-react';
import { apiPost } from '@/lib/api';
import type { Ticket } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export function TicketThread({ ticket, onUpdate }: { ticket: Ticket; onUpdate: () => void }) {
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiPost(`/api/tickets/${encodeURIComponent(ticket.id)}/reply`, { body });
      setBody('');
      onUpdate();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Reply could not be sent.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-3"><div><p className="text-xs text-muted">Ticket</p><h2 className="mt-1 text-lg font-bold text-white">{ticket.subject}</h2></div><span className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-300">{ticket.status}</span></div>
        <div className="mt-4 space-y-3">{ticket.messages?.map((message) => <article key={message.id} className="rounded-xl bg-black/20 p-4"><div className="mb-2 flex items-center justify-between gap-3"><span className="text-xs font-semibold text-accent-light">{message.isStaff ? 'Zentrix Staff' : 'Player'}</span><time className="text-[11px] text-muted">{formatDate(message.createdAt)}</time></div><p className="whitespace-pre-wrap text-sm leading-6 text-slate-300">{message.body}</p></article>)}</div>
      </div>
      {ticket.status !== 'CLOSED' ? <form onSubmit={(event) => void reply(event)} className="rounded-2xl border border-border bg-surface p-4"><label htmlFor="ticket-reply" className="mb-2 block text-xs font-semibold text-slate-300">Your reply</label><textarea id="ticket-reply" className="input-base min-h-28 resize-y" value={body} onChange={(event) => setBody(event.target.value)} maxLength={5000} required placeholder="Add details or reply to the team…" /><div className="mt-3 flex items-center justify-between"><span className="text-xs text-muted">Keep your message clear and respectful.</span><Button type="submit" size="sm" disabled={busy || body.trim().length === 0}>{busy ? 'Sending…' : 'Send reply'} <Send size={14} /></Button></div>{error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}</form> : <p className="flex items-center gap-2 text-sm text-muted"><LockKeyhole size={15} /> This ticket is closed.</p>}
    </div>
  );
}
