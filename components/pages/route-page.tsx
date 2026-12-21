'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { Activity, ArrowRight, ArrowUpRight, Award, BarChart3, CheckCircle2, CircleHelp, Clipboard, Gamepad2, Globe2, Headset, LockKeyhole, MessageSquare, Newspaper, RefreshCw, Search, Server, Settings, Shield, ShieldCheck, Sparkles, Swords, Ticket, Users, Vote, Zap } from 'lucide-react';
import { useAuth } from '@/components/providers';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { VoteCard } from '@/components/vote-card';
import { NewsCard } from '@/components/news-card';
import { RoleBadge } from '@/components/role-badge';
import { AdminTable } from '@/components/admin-table';
import { TicketThread } from '@/components/ticket-thread';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api';
import { signInWithDiscord, signOut } from '@/lib/appwrite/auth';

import { hasMinimumRole } from '@/lib/rbac';
import { formatDate, shortId } from '@/lib/utils';
import type {
  NewsPost, PlayerProfile, ServerStatus, SessionProfile, SiteConfig,
  Ticket as SupportTicket, TicketCategory, TicketStatus, UserRole
} from '@/lib/types';

export type PageKey =
  | 'home' | 'play' | 'status' | 'vote' | 'leaderboard' | 'news' | 'news-detail'
  | 'support' | 'support-detail' | 'rules' | 'staff' | 'profile' | 'settings' | 'login'
  | 'maintenance' | 'admin' | 'admin-users' | 'admin-user-detail' | 'admin-tickets'
  | 'admin-news' | 'admin-staff' | 'admin-audit-log' | 'admin-vote'
  | 'admin-announcements' | 'admin-logs';

function PageIntro({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="mb-9 flex flex-col justify-between gap-5 md:flex-row md:items-end">
      <div className="max-w-3xl"><p className="eyebrow mb-3">{eyebrow}</p><h1 className="page-heading">{title}</h1><p className="mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-base">{description}</p></div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}

function PageContainer({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16 ${className}`}>{children}</section>;
}

function LoadingState({ label = 'Loading data' }: { label?: string }) {
  return <div className="flex items-center gap-3 rounded-xl border border-border bg-surface px-5 py-5 text-sm text-muted"><RefreshCw size={16} className="animate-spin text-accent-light" />{label}…</div>;
}

function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="rounded-xl border border-rose-500/20 bg-rose-500/[.06] p-5 text-sm text-rose-200"><p>{message}</p>{retry && <button className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-rose-100 underline" onClick={retry}>Try again</button>}</div>;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="rounded-2xl border border-dashed border-border bg-surface/50 px-6 py-10 text-center"><div className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-white/5 text-accent-light"><CircleHelp size={20} /></div><h3 className="font-semibold text-white">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{description}</p></div>;
}

function Metric({ label, value, icon }: { label: string; value: string | number; icon: ReactNode }) {
  return <Card className="p-5"><div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-[.13em] text-muted">{label}</span><span className="grid size-9 place-items-center rounded-lg bg-accent/15 text-accent-light">{icon}</span></div><p className="mt-4 text-3xl font-extrabold tracking-tight text-white">{value}</p></Card>;
}

function StatusPanel({ status, loading, error, refresh }: { status?: ServerStatus; loading: boolean; error: Error | null; refresh: () => void }) {
  if (loading) return <LoadingState label="Loading network status" />;

  // A failed status request and a non-responsive server are presented as a
  // planned build/update window, rather than exposing transport errors or
  // incorrectly labelling the network as permanently offline.
  if (error || !status || !status.online) {
    return (
      <Card className="border-amber-400/20 bg-amber-400/[.045] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="size-2.5 rounded-full bg-amber-300 shadow-[0_0_14px_rgba(252,211,77,.35)]" />
            <div>
              <p className="font-bold text-white">Server under construction or being updated</p>
              <p className="mt-1 text-xs leading-5 text-muted">The network is temporarily unavailable while work is in progress. Please check back soon.</p>
            </div>
          </div>
          <Badge className="border-amber-400/25 bg-amber-400/10 text-amber-200">MAINTENANCE</Badge>
        </div>
        <div className="mt-4 flex items-center justify-between gap-4">
          <p className="text-xs text-muted">Minecraft Java + Bedrock</p>
          <button aria-label="Refresh status" onClick={refresh} className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white"><RefreshCw size={15} /></button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><span className="size-2.5 rounded-full bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,.65)]" /><div><p className="font-bold text-white">All systems operational</p><p className="mt-1 text-xs text-muted">Minecraft Java + Bedrock · {status.version}</p></div></div><Badge className="border-emerald-500/25 bg-emerald-500/10 text-emerald-300">ONLINE</Badge></div>
      <div className="mt-6 grid grid-cols-2 gap-3"><div className="rounded-xl bg-black/20 p-4"><p className="text-xs text-muted">Players online</p><p className="mt-1 text-2xl font-bold text-white">{status.players}<span className="text-sm font-medium text-muted"> / {status.maxPlayers}</span></p></div><div className="rounded-xl bg-black/20 p-4"><p className="text-xs text-muted">Ping</p><p className="mt-1 text-2xl font-bold text-white">{status.latencyMs === null ? '—' : `${status.latencyMs} ms`}</p></div></div>
      <div className="mt-4 flex items-center justify-between gap-4"><p className="line-clamp-2 text-xs text-muted">{status.motd}</p><button aria-label="Refresh status" onClick={refresh} className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white"><RefreshCw size={15} /></button></div>
    </Card>
  );
}

function ModeCard({ name, description, icon, number }: { name: string; description: string; icon: ReactNode; number: string }) {
  return <Card className="group p-5 transition duration-200 hover:-translate-y-1 hover:border-accent/40"><div className="mb-7 flex items-center justify-between"><span className="grid size-11 place-items-center rounded-xl border border-accent/20 bg-accent/10 text-accent-light">{icon}</span><span className="text-xs font-bold tracking-[.16em] text-slate-600">{number}</span></div><h3 className="text-lg font-bold text-white">{name}</h3><p className="mt-2 text-sm leading-6 text-muted">{description}</p></Card>;
}

function HomePage() {
  const status = useQuery({ queryKey: ['status'], queryFn: () => apiGet<ServerStatus>('/api/status', false) });
  const config = useQuery({ queryKey: ['config'], queryFn: () => apiGet<SiteConfig>('/api/config', false) });
  const news = useQuery({ queryKey: ['news'], queryFn: () => apiGet<NewsPost[]>('/api/news', false) });
  const serverAddress = config.data?.serverAddress;

  async function copyAddress() {
    if (serverAddress) await navigator.clipboard.writeText(serverAddress);
  }

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-white/[.06] bg-[#0b0a13]">
        <div className="absolute inset-0 -z-10 bg-hero-grid bg-[size:42px_42px] opacity-35" />
        <div className="absolute -right-36 -top-32 -z-10 size-[520px] rounded-full bg-accent/20 blur-[120px]" />
        <div className="absolute -bottom-48 left-[-10%] -z-10 size-[440px] rounded-full bg-indigo-500/10 blur-[120px]" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 md:grid-cols-[1.05fr_.95fr] md:py-28 lg:px-8">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.17em] text-violet-200"><Sparkles size={13} /> A different kind of network</div>
            <h1 className="max-w-3xl text-[clamp(3.2rem,7vw,5.8rem)] font-black leading-[.94] tracking-[-.075em] text-white">Find your<br /><span className="bg-gradient-to-r from-violet-300 via-purple-400 to-indigo-300 bg-clip-text text-transparent">next victory.</span></h1>
            <p className="mt-7 max-w-xl text-base leading-8 text-slate-400 sm:text-lg">Four game modes. One community. Step into ZentrixCraft and make every session count.</p>
            <div className="mt-9 flex flex-wrap gap-3"><Link href="/play/"><Button size="lg">Join the network <ArrowRight size={17} /></Button></Link><Link href="/status/"><Button variant="secondary" size="lg">Server status <Activity size={16} /></Button></Link></div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-semibold text-slate-500"><span className="flex items-center gap-2"><CheckCircle2 size={14} className="text-emerald-400" /> Java + Bedrock</span><span className="flex items-center gap-2"><ShieldCheck size={14} className="text-accent-light" /> Staff-supported</span><span className="flex items-center gap-2"><Zap size={14} className="text-amber-300" /> Competitive modes</span></div>
          </div>
          <div className="relative mx-auto w-full max-w-[500px]">
            <div className="absolute inset-8 rounded-full bg-accent/20 blur-[90px]" />
            <div className="relative rounded-[30px] border border-white/10 bg-gradient-to-br from-white/[.09] to-white/[.015] p-3 shadow-glow backdrop-blur-xl">
              <div className="rounded-[22px] border border-white/[.07] bg-[#0c0b15] p-6 sm:p-8">
                <div className="flex items-center justify-between"><Badge className="border-violet-400/25 bg-violet-400/10 text-violet-200">ZENTRIX NETWORK</Badge><span className="text-[10px] font-bold tracking-[.2em] text-slate-600">EST. 2026</span></div>
                <div className="my-9 flex aspect-square items-center justify-center rounded-[28px] border border-violet-300/10 bg-[radial-gradient(circle_at_50%_42%,rgba(139,92,246,.23),transparent_58%),linear-gradient(145deg,#19172b,#0d0c16)]">
                  <div className="relative grid size-44 place-items-center rounded-[42px] border border-violet-200/20 bg-gradient-to-br from-violet-500/20 to-indigo-500/5 shadow-[0_0_80px_rgba(124,58,237,.18)] sm:size-52"><div className="absolute inset-4 rounded-[30px] border border-white/[.06]" /><span className="relative text-8xl font-black tracking-[-.1em] text-violet-100 sm:text-9xl">Z</span><span className="absolute -bottom-3 rounded-full border border-white/10 bg-[#151322] px-4 py-1.5 text-[9px] font-extrabold tracking-[.25em] text-violet-200">CRAFT YOUR LEGACY</span></div>
                </div>
                <div className="grid grid-cols-2 gap-3"><div className="rounded-xl border border-white/[.06] bg-white/[.025] p-4"><p className="text-[10px] uppercase tracking-[.16em] text-slate-500">Version</p><p className="mt-2 font-bold text-white">1.21.11</p></div><div className="rounded-xl border border-white/[.06] bg-white/[.025] p-4"><p className="text-[10px] uppercase tracking-[.16em] text-slate-500">Crossplay</p><p className="mt-2 font-bold text-white">Java + Bedrock</p></div></div>
              </div>
            </div>
            <div className="absolute -left-7 top-1/4 hidden rounded-xl border border-white/10 bg-[#171525]/90 px-4 py-3 shadow-panel backdrop-blur md:block"><p className="text-[10px] uppercase tracking-[.15em] text-slate-500">Network modes</p><p className="mt-1 text-sm font-bold text-white">4 ways to compete</p></div>
            <div className="absolute -right-5 bottom-12 hidden rounded-xl border border-white/10 bg-[#171525]/90 px-4 py-3 shadow-panel backdrop-blur md:block"><p className="text-[10px] uppercase tracking-[.15em] text-slate-500">Status</p><p className="mt-1 flex items-center gap-2 text-sm font-bold text-white"><span className={`size-2 rounded-full ${status.data?.online ? 'bg-emerald-400' : 'bg-slate-500'}`} />{status.isLoading ? 'Loading status' : status.data?.online ? 'Online now' : 'Under construction'}</p></div>
          </div>
        </div>
      </section>

      <PageContainer className="!py-14">
        <div className="grid gap-4 md:grid-cols-[1.1fr_.9fr]">
          <Card className="relative overflow-hidden p-6 sm:p-8"><div className="absolute -right-12 -top-12 size-48 rounded-full bg-accent/15 blur-3xl" /><div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div><p className="eyebrow">Ready to connect?</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white">Your next session starts here.</h2><p className="mt-2 text-sm text-muted">Use your Minecraft client and join the network.</p></div><div className="shrink-0"><Button onClick={() => void copyAddress()} variant="secondary" disabled={!serverAddress}><Clipboard size={15} /> {serverAddress ? 'Copy server address' : 'Address not published'}</Button></div></div>{serverAddress && <p className="relative mt-5 rounded-xl border border-border bg-black/20 px-4 py-3 font-mono text-sm text-violet-200">{serverAddress}</p>}</Card>
          <StatusPanel status={status.data} loading={status.isLoading} error={status.error} refresh={() => void status.refetch()} />
        </div>
      </PageContainer>

      <PageContainer className="!pt-5">
        <PageIntro eyebrow="Choose your arena" title="Four modes. Your rules." description="Jump into a mode that matches your pace, whether you want a high-stakes survival run or a quick competitive match." actions={<Link href="/play/"><Button variant="ghost">Explore modes <ArrowUpRight size={15} /></Button></Link>} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><ModeCard number="01" name="Lifesteal" description="Take a risk, win a fight and grow your hearts. Every encounter changes the stakes." icon={<Zap size={21} />} /><ModeCard number="02" name="PvP & Duels" description="Sharpen your mechanics in focused fights and prove yourself in the arena." icon={<Swords size={21} />} /><ModeCard number="03" name="BedWars" description="Build your defense, protect your bed and outplay the other teams." icon={<Shield size={21} />} /><ModeCard number="04" name="Arcade" description="Drop into fast rounds, rotating challenges and casual competition." icon={<Gamepad2 size={21} />} /></div>
      </PageContainer>

      <PageContainer className="!pt-4">
        <PageIntro eyebrow="Latest from the network" title="The latest updates." description="Stay informed about new modes, network updates and community events." actions={<Link href="/news/"><Button variant="secondary">All news <ArrowRight size={15} /></Button></Link>} />
        {news.isLoading ? <LoadingState label="Loading news" /> : news.error ? <ErrorState message={news.error.message} retry={() => void news.refetch()} /> : (news.data?.length ?? 0) > 0 ? <div className="grid gap-5 md:grid-cols-3">{news.data?.slice(0, 3).map((post) => <NewsCard key={post.id} post={post} />)}</div> : <EmptyState title="The news desk is quiet" description="There are no published updates at the moment. Check back for future network announcements." />}
      </PageContainer>
    </>
  );
}

function PlayPage() {
  const [copied, setCopied] = useState(false);
  const config = useQuery({ queryKey: ['config'], queryFn: () => apiGet<SiteConfig>('/api/config', false) });
  const address = config.data?.serverAddress;
  async function copy() {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }
  return <PageContainer><PageIntro eyebrow="Connect to ZentrixCraft" title="Your adventure starts with one connection." description="Join from Minecraft Java or Bedrock. The network supports crossplay, so friends can play together across platforms." /><div className="grid gap-5 lg:grid-cols-[1.05fr_.95fr]"><Card className="p-6 sm:p-8"><p className="eyebrow">Server address</p><h2 className="mt-2 text-2xl font-bold text-white">Connect to the network</h2><p className="mt-2 text-sm leading-6 text-muted">Add the published server address to your multiplayer list. The address appears here as soon as the network owner configures it.</p><div className="mt-6 flex flex-col gap-3 sm:flex-row"><div className="flex-1 rounded-xl border border-border bg-black/30 px-4 py-3 font-mono text-sm text-violet-200">{address ?? 'Server address not published'}</div><Button onClick={() => void copy()} disabled={!address}><Clipboard size={15} /> {copied ? 'Copied' : 'Copy address'}</Button></div><div className="mt-8 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-white/[.03] p-4"><p className="text-xs text-muted">Java Edition</p><p className="mt-1 font-bold text-white">1.21.11</p></div><div className="rounded-xl bg-white/[.03] p-4"><p className="text-xs text-muted">Bedrock Edition</p><p className="mt-1 font-bold text-white">Crossplay enabled</p></div></div></Card><Card className="p-6 sm:p-8"><p className="eyebrow">Quick start</p><h2 className="mt-2 text-2xl font-bold text-white">Three simple steps</h2><div className="mt-7 space-y-6">{[{n:'01',t:'Open Multiplayer',d:'Launch Minecraft and open the Multiplayer menu.'},{n:'02',t:'Add a server',d:'Choose Add Server and enter the ZentrixCraft address.'},{n:'03',t:'Join the network',d:'Save the server, connect and choose your game mode.'}].map((step) => <div key={step.n} className="flex gap-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent/20 bg-accent/10 text-xs font-extrabold text-accent-light">{step.n}</span><div><h3 className="font-semibold text-white">{step.t}</h3><p className="mt-1 text-sm leading-6 text-muted">{step.d}</p></div></div>)}</div></Card></div><div className="mt-10"><PageIntro eyebrow="Find your game" title="Pick a mode." description="Each mode has a different rhythm. Try them all and find your place in the network." /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><ModeCard number="01" name="Lifesteal" description="Survival with meaningful fights and progression." icon={<Zap size={20} />} /><ModeCard number="02" name="PvP & Duels" description="Practice, challenge and compete." icon={<Swords size={20} />} /><ModeCard number="03" name="BedWars" description="Team strategy and objective-based battles." icon={<Shield size={20} />} /><ModeCard number="04" name="Arcade" description="Short games and rotating experiences." icon={<Gamepad2 size={20} />} /></div></div></PageContainer>;
}

function StatusPage() {
  const query = useQuery({ queryKey: ['status'], queryFn: () => apiGet<ServerStatus>('/api/status', false), refetchInterval: 30_000 });
  return <PageContainer><PageIntro eyebrow="Network monitoring" title="Live server status." description="A real-time view of the Minecraft network connection, player count and response time." actions={<Button variant="secondary" onClick={() => void query.refetch()}><RefreshCw size={14} /> Refresh</Button>} /><StatusPanel status={query.data} loading={query.isLoading} error={query.error} refresh={() => void query.refetch()} /><div className="mt-6 grid gap-4 sm:grid-cols-3"><Metric label="Game modes" value="04" icon={<Gamepad2 size={17} />} /><Metric label="Protocol" value="1.21.11" icon={<Server size={17} />} /><Metric label="Crossplay" value="Enabled" icon={<Globe2 size={17} />} /></div></PageContainer>;
}

function VotePage() {
  const config = useQuery({ queryKey: ['config'], queryFn: () => apiGet<SiteConfig>('/api/config', false) });
  const leaderboard = useQuery({ queryKey: ['leaderboard'], queryFn: () => apiGet<PlayerProfile[]>('/api/leaderboard', false) });
  return <PageContainer><PageIntro eyebrow="Support the network" title="Every vote helps us grow." description="Choose a configured server-listing site. Your vote is recorded after NuVotifier confirms it on the Minecraft server." /><div className="grid gap-5 lg:grid-cols-[1fr_.82fr]"><div>{config.isLoading ? <LoadingState label="Loading vote sites" /> : config.error ? <ErrorState message={config.error.message} retry={() => void config.refetch()} /> : <VoteCard sites={config.data?.voteSites ?? []} />}</div><Card className="p-6"><div className="mb-5 flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-amber-400/10 text-amber-300"><Award size={20} /></span><div><h2 className="font-bold text-white">Vote rewards</h2><p className="text-xs text-muted">Reward details for network voters</p></div></div><div className="space-y-4 text-sm leading-6 text-muted"><p>Each verified vote increases your network vote count. Streaks advance once per consecutive UTC calendar day.</p><div className="rounded-xl border border-border bg-black/20 p-4"><p className="font-semibold text-white">Twelve-hour cooldown</p><p className="mt-1 text-xs">Each listing site can credit a player once every twelve hours.</p></div><div className="rounded-xl border border-border bg-black/20 p-4"><p className="font-semibold text-white">Server-confirmed rewards</p><p className="mt-1 text-xs">The NuVotifier bridge submits the verified vote to ZentrixCraft before running the in-game reward command.</p></div></div></Card></div><div className="mt-10"><PageIntro eyebrow="Community support" title="Top voters." description="Players who have contributed the most accepted votes." /><Leaderboard rows={leaderboard.data ?? []} loading={leaderboard.isLoading} error={leaderboard.error} /></div></PageContainer>;
}

function Leaderboard({ rows, loading, error }: { rows: PlayerProfile[]; loading: boolean; error: Error | null }) {
  if (loading) return <LoadingState label="Loading leaderboard" />;
  if (error) return <ErrorState message={error.message} />;
  if (rows.length === 0) return <EmptyState title="No votes recorded yet" description="The leaderboard will populate as players vote for ZentrixCraft." />;
  return <div className="space-y-5"><Card className="p-5"><h2 className="mb-5 text-sm font-bold text-white">Top voter activity</h2><div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows.slice(0, 8).map((player) => ({ name: player.minecraftName ?? player.username, votes: player.totalVotes }))} margin={{ top: 8, right: 12, bottom: 8, left: -18 }}><CartesianGrid stroke="rgba(148,163,184,.12)" vertical={false} /><XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: '#15151f', border: '1px solid #343443', borderRadius: 12, color: '#f8fafc' }} /><Bar dataKey="votes" name="Votes" fill="#8b5cf6" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card><div className="overflow-hidden rounded-2xl border border-border bg-surface"><div className="grid grid-cols-[48px_1fr_90px_90px] gap-3 border-b border-border bg-white/[.025] px-4 py-4 text-[10px] font-bold uppercase tracking-[.14em] text-slate-500 sm:grid-cols-[60px_1fr_120px_120px] sm:px-6"><span>Rank</span><span>Player</span><span>Votes</span><span>Streak</span></div>{rows.map((player, index) => <div key={player.id} className="grid grid-cols-[48px_1fr_90px_90px] items-center gap-3 border-b border-white/[.05] px-4 py-4 last:border-0 sm:grid-cols-[60px_1fr_120px_120px] sm:px-6"><span className={`text-sm font-extrabold ${index === 0 ? 'text-amber-300' : 'text-slate-500'}`}>{String(index + 1).padStart(2, '0')}</span><div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{player.minecraftName ?? player.username}</p><p className="mt-1 text-[11px] text-muted">{player.role === 'USER' ? 'Network player' : player.role}</p></div><span className="text-sm font-bold text-violet-200">{player.totalVotes}</span><span className="text-sm font-semibold text-slate-300">{player.voteStreak} days</span></div>)}</div></div>;
}

function NewsPage() {
  const query = useQuery({ queryKey: ['news'], queryFn: () => apiGet<NewsPost[]>('/api/news', false) });
  return <PageContainer><PageIntro eyebrow="Network updates" title="News and announcements." description="Product updates, community notices and important information from the ZentrixCraft team." />{query.isLoading ? <LoadingState label="Loading published posts" /> : query.error ? <ErrorState message={query.error.message} retry={() => void query.refetch()} /> : query.data && query.data.length > 0 ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{query.data.map((post) => <NewsCard key={post.id} post={post} />)}</div> : <EmptyState title="No published news" description="There are no public updates yet. Please check again later." />}</PageContainer>;
}

function NewsDetailPage() {
  const [slug, setSlug] = useState('');
  useEffect(() => { setSlug(new URLSearchParams(window.location.search).get('slug') ?? window.location.pathname.split('/').filter(Boolean).at(-1) ?? ''); }, []);
  const query = useQuery({ queryKey: ['news', slug], queryFn: () => apiGet<NewsPost>(`/api/news/${encodeURIComponent(slug)}`, false), enabled: slug.length > 0 });
  if (!slug || query.isLoading) return <PageContainer><LoadingState label="Loading article" /></PageContainer>;
  if (query.error || !query.data) return <PageContainer><ErrorState message={query.error?.message ?? 'This article could not be found.'} /><Link href="/news/" className="mt-5 inline-block text-sm text-accent-light">Back to news</Link></PageContainer>;
  const post = query.data;
  return <PageContainer className="max-w-4xl"><Link href="/news/" className="mb-8 inline-flex items-center gap-2 text-sm text-muted hover:text-white">← All news</Link><p className="eyebrow">Network update · {formatDate(post.publishedAt ?? post.createdAt)}</p><h1 className="mt-4 text-4xl font-black tracking-tight text-white sm:text-5xl">{post.title}</h1><p className="mt-5 text-lg leading-8 text-slate-400">{post.excerpt}</p><article className="prose prose-invert prose-violet mt-10 max-w-none prose-headings:tracking-tight prose-a:text-violet-300 prose-p:leading-8 prose-li:leading-7"><ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>{post.body}</ReactMarkdown></article></PageContainer>;
}

function SupportPage() {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('OTHER');
  const [body, setBody] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const tickets = useQuery({ queryKey: ['tickets'], queryFn: () => apiGet<{ tickets: SupportTicket[]; profile: SessionProfile }>('/api/tickets'), enabled: Boolean(user) });
  const mutation = useMutation({ mutationFn: () => apiPost<SupportTicket>('/api/tickets', { subject, category, body }), onSuccess: async () => { setSubject(''); setBody(''); setMessage('Your ticket has been created. The support team will respond here.'); await queryClient.invalidateQueries({ queryKey: ['tickets'] }); }, onError: (reason) => setMessage(reason instanceof Error ? reason.message : 'Ticket could not be created.') });
  if (!user) return <PageContainer><PageIntro eyebrow="Player support" title="We're here to help." description="Sign in with Discord to open a private support ticket and keep track of your conversations." /><Card className="max-w-xl p-6"><Button onClick={() => void signInWithDiscord()}>Sign in with Discord</Button></Card></PageContainer>;
  return <PageContainer><PageIntro eyebrow="Player support" title="Open a support ticket." description="Share the details with the team. Please choose the category that best matches your request." /><div className="grid gap-5 lg:grid-cols-[.95fr_1.05fr]"><Card className="p-6"><h2 className="mb-5 text-lg font-bold text-white">New ticket</h2><form onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }} className="space-y-4"><div><label htmlFor="ticket-subject" className="mb-2 block text-xs font-semibold text-slate-300">Subject</label><input id="ticket-subject" className="input-base" value={subject} onChange={(event) => setSubject(event.target.value)} minLength={5} maxLength={120} required placeholder="What do you need help with?" /></div><div><label htmlFor="ticket-category" className="mb-2 block text-xs font-semibold text-slate-300">Category</label><select id="ticket-category" className="input-base" value={category} onChange={(event) => setCategory(event.target.value as TicketCategory)}>{(['BUG', 'APPEAL', 'REPORT', 'PAYMENT', 'OTHER'] as const).map((item) => <option key={item} value={item}>{item}</option>)}</select></div><div><label htmlFor="ticket-body" className="mb-2 block text-xs font-semibold text-slate-300">Description</label><textarea id="ticket-body" className="input-base min-h-32 resize-y" value={body} onChange={(event) => setBody(event.target.value)} minLength={10} maxLength={5000} required placeholder="Describe the issue and include relevant details…" /></div><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Creating…' : 'Create ticket'} <ArrowRight size={15} /></Button>{message && <p role="status" className="text-xs text-accent-light">{message}</p>}</form></Card><div><div className="mb-4 flex items-center justify-between"><h2 className="font-bold text-white">Your tickets</h2><Badge>{tickets.data?.tickets.length ?? 0} total</Badge></div>{tickets.isLoading ? <LoadingState /> : tickets.error ? <ErrorState message={tickets.error.message} retry={() => void tickets.refetch()} /> : tickets.data?.tickets.length ? <div className="space-y-3">{tickets.data.tickets.map((ticket) => <Link key={ticket.id} href={`/support/${ticket.id}/`} className="block rounded-xl border border-border bg-surface p-4 transition hover:border-accent/40"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-white">{ticket.subject}</p><p className="mt-1 text-xs text-muted">{ticket.category} · {formatDate(ticket.createdAt)}</p></div><Badge>{ticket.status}</Badge></div></Link>)}</div> : <EmptyState title="No support tickets" description="Any ticket you create will appear here with its latest status." />}</div></div></PageContainer>;
}

function SupportDetailPage() {
  const [ticketId, setTicketId] = useState('');
  const queryClient = useQueryClient();
  useEffect(() => { setTicketId(new URLSearchParams(window.location.search).get('id') ?? window.location.pathname.split('/').filter(Boolean).at(-1) ?? ''); }, []);
  const query = useQuery({ queryKey: ['ticket', ticketId], queryFn: async () => (await apiGet<{ ticket: SupportTicket }>(`/api/tickets?id=${encodeURIComponent(ticketId)}`)).ticket, enabled: ticketId.length > 0 });
  async function refresh() { await queryClient.invalidateQueries({ queryKey: ['ticket', ticketId] }); }
  async function close() { await apiPost(`/api/tickets/${encodeURIComponent(ticketId)}/close`, {}); await refresh(); }
  if (query.isLoading || !ticketId) return <PageContainer><LoadingState label="Loading support ticket" /></PageContainer>;
  if (query.error || !query.data) return <PageContainer><ErrorState message={query.error?.message ?? 'Ticket not found.'} /><Link href="/support/" className="mt-5 inline-block text-sm text-accent-light">Back to support</Link></PageContainer>;
  return <PageContainer className="max-w-4xl"><div className="mb-8 flex flex-wrap items-center justify-between gap-4"><div><p className="eyebrow">Support conversation</p><h1 className="mt-2 text-3xl font-extrabold text-white">Ticket #{shortId(ticketId)}</h1></div><div className="flex gap-2"><Link href="/support/"><Button variant="secondary" size="sm">All tickets</Button></Link>{query.data.status !== 'CLOSED' && <Button variant="outline" size="sm" onClick={() => void close()}>Close ticket</Button>}</div></div><TicketThread ticket={query.data} onUpdate={() => void refresh()} /></PageContainer>;
}

function RulesPage() {
  const rules = [
    ['Respect every player', 'Harassment, targeted abuse, hate speech and personal attacks have no place in the network.'],
    ['Play fairly', 'Do not use hacked clients, unfair modifications, macros or exploits that provide an unfair advantage.'],
    ['Protect the community', 'Do not share private information, impersonate staff or attempt to compromise another account.'],
    ['Use chat responsibly', 'Avoid spam, flooding, disruptive advertising and content that makes chat unusable.'],
    ['Follow staff instructions', 'Staff decisions should be handled through the support system. Do not disrupt moderation.'],
    ['Report issues properly', 'Use a support ticket for bug reports, player reports and appeals. Include accurate details.']
  ];
  return <PageContainer><PageIntro eyebrow="Community standards" title="A better network is a shared effort." description="These rules apply across all ZentrixCraft game modes, the website and community spaces. Rules may be updated as the network evolves." /><div className="grid gap-3 md:grid-cols-2">{rules.map(([title, description], index) => <Card key={title} className="p-5"><div className="flex gap-4"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-xs font-extrabold text-accent-light">{String(index + 1).padStart(2, '0')}</span><div><h2 className="font-bold text-white">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{description}</p></div></div></Card>)}</div><p className="mt-6 text-sm leading-6 text-muted">Consequences depend on context and severity. To ask about a moderation action, use the appeal category in <Link href="/support/" className="text-violet-300 underline">Player Support</Link>.</p></PageContainer>;
}

function StaffPage() {
  const groups: { role: UserRole; description: string }[] = [
    { role: 'OWNER', description: 'Network direction, infrastructure ownership and final platform decisions.' },
    { role: 'ADMIN', description: 'Operations, player experience, staff coordination and network policy.' },
    { role: 'MODERATOR', description: 'Fair play, reports, appeals and consistent community moderation.' },
    { role: 'HELPER', description: 'Player guidance, first-line support and helpful answers.' },
  ];
  return <PageContainer><PageIntro eyebrow="The people behind the network" title="Meet the staff team." description="Our staff help keep ZentrixCraft welcoming, fair and enjoyable for everyone." /><div className="grid gap-4 sm:grid-cols-2">{groups.map(({ role, description }) => <Card key={role} className="p-5"><RoleBadge role={role} /><p className="mt-4 text-sm leading-7 text-muted">{description}</p></Card>)}</div><Card className="mt-5 p-5"><h2 className="font-bold text-white">Need to contact the team?</h2><p className="mt-2 text-sm leading-6 text-muted">Open a support ticket to reach the staff team. Your ticket is routed to an available staff member and stays attached to your account.</p><Link href="/support/" className="mt-4 inline-flex text-sm font-semibold text-accent-light">Contact support <ArrowRight size={14} className="ml-2" /></Link></Card></PageContainer>;
}

function ProfilePage() {
  const { user, profile, loading, refresh } = useAuth();
  if (loading) return <PageContainer><LoadingState label="Loading player profile" /></PageContainer>;
  if (!user || !profile) return <PageContainer><PageIntro eyebrow="Player account" title="Your network profile." description="Sign in with Discord to see your votes, streak and support activity." /><Button onClick={() => void signInWithDiscord()}>Sign in with Discord</Button></PageContainer>;
  return <PageContainer><PageIntro eyebrow="Player account" title={`Welcome, ${profile.username}.`} description="Your network identity, contribution history and account details." actions={<Link href="/profile/settings/"><Button variant="secondary"><Settings size={15} /> Account settings</Button></Link>} /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Total votes" value={profile.totalVotes} icon={<Vote size={18} />} /><Metric label="Vote streak" value={`${profile.voteStreak} days`} icon={<Zap size={18} />} /><Metric label="Account role" value={profile.role} icon={<ShieldCheck size={18} />} /><Metric label="Minecraft account" value={profile.minecraftName ?? 'Not linked'} icon={<Gamepad2 size={18} />} /></div><div className="mt-6 grid gap-4 lg:grid-cols-[1fr_.8fr]"><Card className="p-6"><h2 className="font-bold text-white">Account details</h2><dl className="mt-5 space-y-4 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted">Discord account</dt><dd className="font-semibold text-white">{user.name || 'Connected'}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Network role</dt><dd><RoleBadge role={profile.role} /></dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Minecraft name</dt><dd className="font-semibold text-white">{profile.minecraftName ?? 'Not linked'}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Account status</dt><dd className={profile.banned ? 'text-rose-300' : 'text-emerald-300'}>{profile.banned ? 'Restricted' : 'Active'}</dd></div></dl></Card><Card className="p-6"><h2 className="font-bold text-white">Your next step</h2><p className="mt-3 text-sm leading-6 text-muted">Join the server, keep your voting streak alive and use support if you need help from the team.</p><div className="mt-5 flex flex-wrap gap-2"><Link href="/play/"><Button size="sm">How to play</Button></Link><Link href="/vote/"><Button size="sm" variant="secondary">Vote now</Button></Link><Button size="sm" variant="ghost" onClick={() => void refresh()}><RefreshCw size={14} /> Refresh profile</Button></div></Card></div></PageContainer>;
}

function SettingsPage() {
  const { user, profile, refresh } = useAuth();
  if (!user || !profile) return <PageContainer><PageIntro eyebrow="Account settings" title="Sign in to manage your profile." description="Your profile preferences are available after Discord sign-in." /><Button onClick={() => void signInWithDiscord()}>Sign in with Discord</Button></PageContainer>;
  return <PageContainer className="max-w-3xl"><PageIntro eyebrow="Account settings" title="Manage your account." description="Review your connected identity and account security." /><Card className="p-6"><h2 className="font-bold text-white">Connected identity</h2><p className="mt-2 text-sm text-muted">Signed in as {user.name || user.$id}. Your Discord authentication is managed securely by Appwrite.</p><div className="mt-5 flex items-center justify-between gap-4"><span className="text-xs text-muted">Current role</span><RoleBadge role={profile.role} /></div><div className="mt-6 border-t border-border pt-5"><h3 className="font-semibold text-white">Minecraft profile</h3><p className="mt-1 text-xs text-muted">Your in-game name is linked when you submit a vote using your authenticated session.</p><div className="mt-4 rounded-xl border border-border bg-black/20 px-4 py-3"><p className="text-sm font-semibold text-white">{profile.minecraftName ?? 'No Minecraft account linked'}</p><p className="mt-1 text-xs text-muted">Your Minecraft name is verified and linked when the server receives a vote from that account.</p></div></div><div className="mt-6 flex flex-wrap items-center gap-3"><Button variant="danger" onClick={async () => { await signOut(); await refresh(); }}>Sign out</Button></div></Card></PageContainer>;
}

function LoginPage() {
  const { user, loading } = useAuth();
  const [message, setMessage] = useState('');
  useEffect(() => { const result = new URLSearchParams(window.location.search).get('oauth'); if (result === 'failed') setMessage('Discord sign-in did not complete. Please try again.'); }, []);
  if (loading) return <PageContainer className="max-w-xl"><LoadingState label="Checking your session" /></PageContainer>;
  if (user) return <PageContainer className="max-w-xl"><Card className="p-8 text-center"><CheckCircle2 className="mx-auto text-emerald-300" size={32} /><h1 className="mt-4 text-2xl font-bold text-white">You're signed in.</h1><p className="mt-2 text-sm text-muted">Your ZentrixCraft account is ready.</p><Link href="/profile/" className="mt-6 inline-block"><Button>Open profile <ArrowRight size={15} /></Button></Link></Card></PageContainer>;
  return <PageContainer className="max-w-xl"><div className="mx-auto max-w-md text-center"><div className="brand-mark mx-auto size-16 text-3xl">Z</div><p className="eyebrow mt-7">Zentrix account</p><h1 className="mt-3 text-3xl font-extrabold text-white">Welcome back.</h1><p className="mt-3 text-sm leading-7 text-muted">Continue with Discord to manage tickets, view your profile and access player features.</p><Button size="lg" className="mt-8 w-full" onClick={() => void signInWithDiscord()}>Continue with Discord <ArrowRight size={16} /></Button><p className="mt-4 text-[11px] leading-5 text-slate-600">Authentication is handled by Appwrite OAuth. ZentrixCraft never receives your Discord password.</p>{message && <p role="alert" className="mt-5 text-sm text-rose-300">{message}</p>}</div></PageContainer>;
}

function MaintenancePage() {
  return <PageContainer className="flex min-h-[65vh] items-center justify-center"><div className="max-w-xl text-center"><div className="mx-auto grid size-16 place-items-center rounded-2xl border border-amber-400/20 bg-amber-400/10 text-amber-300"><Settings size={28} /></div><p className="eyebrow mt-7">Network notice</p><h1 className="mt-3 text-4xl font-black text-white">A short pause. A better return.</h1><p className="mt-4 text-sm leading-7 text-muted">The website is currently in maintenance mode. Please check back soon for updates from the ZentrixCraft team.</p><Link href="/status/" className="mt-7 inline-block"><Button variant="secondary">Check server status <Activity size={15} /></Button></Link></div></PageContainer>;
}

interface AdminStats {
  users: number;
  ticketsOpen: number;
  ticketsTotal: number;
  publishedNews: number;
  votes: number;
  staff: number;
}

function AdminShell({ children, title, description }: { children: ReactNode; title: string; description: string }) {
  const { profile, loading } = useAuth();
  if (loading) return <PageContainer><LoadingState label="Verifying staff permissions" /></PageContainer>;
  if (!profile || !hasMinimumRole(profile.role, 'MODERATOR')) return <PageContainer className="max-w-2xl"><div className="rounded-2xl border border-rose-500/20 bg-rose-500/[.06] p-7"><LockKeyhole className="text-rose-300" size={25} /><h1 className="mt-4 text-2xl font-bold text-white">Staff access required</h1><p className="mt-2 text-sm leading-6 text-muted">This area is restricted to verified moderators and above. Your account does not currently have the required role.</p><Link href="/" className="mt-5 inline-block text-sm text-accent-light">Return to website</Link></div></PageContainer>;
  return <PageContainer><div className="mb-8 flex flex-col gap-5 lg:flex-row"><aside className="w-full shrink-0 lg:w-56"><div className="rounded-2xl border border-border bg-surface p-3"><div className="mb-3 flex items-center gap-2 px-2 py-2"><Shield size={17} className="text-accent-light" /><span className="text-xs font-extrabold uppercase tracking-[.15em] text-white">Control room</span></div><div className="grid grid-cols-2 gap-1 lg:grid-cols-1">{[{href:'/admin/',label:'Overview',icon:<BarChart3 size={15}/>},{href:'/admin/users/',label:'Players',icon:<Users size={15}/>},{href:'/admin/tickets/',label:'Tickets',icon:<Headset size={15}/>},{href:'/admin/news/',label:'News',icon:<Newspaper size={15}/>},{href:'/admin/staff/',label:'Staff',icon:<ShieldCheck size={15}/>},{href:'/admin/audit-log/',label:'Audit log',icon:<Clipboard size={15}/>},{href:'/admin/vote/',label:'Vote tools',icon:<Vote size={15}/>},{href:'/admin/announcements/',label:'Announcements',icon:<MessageSquare size={15}/>},{href:'/admin/logs/',label:'System logs',icon:<Activity size={15}/>}].map((item) => <Link key={item.href} href={item.href} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-400 transition hover:bg-white/5 hover:text-white">{item.icon}{item.label}</Link>)}</div></div><div className="mt-3 rounded-xl border border-border bg-surface/70 p-4"><p className="text-xs text-muted">Signed in as</p><p className="mt-1 truncate text-sm font-semibold text-white">{profile.username}</p><div className="mt-2"><RoleBadge role={profile.role} /></div></div></aside><div className="min-w-0 flex-1"><p className="eyebrow">Staff administration</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white">{title}</h1><p className="mt-2 text-sm leading-6 text-muted">{description}</p><div className="mt-7">{children}</div></div></div></PageContainer>;
}

function AdminOverview() {
  const query = useQuery({ queryKey: ['admin-stats'], queryFn: () => apiGet<AdminStats>('/api/admin/stats') });
  return <AdminShell title="Overview" description="A snapshot of activity across the ZentrixCraft network.">{query.isLoading ? <LoadingState /> : query.error ? <ErrorState message={query.error.message} retry={() => void query.refetch()} /> : <><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><Metric label="Registered players" value={query.data?.users ?? 0} icon={<Users size={17}/>} /><Metric label="Open tickets" value={query.data?.ticketsOpen ?? 0} icon={<Headset size={17}/>} /><Metric label="Total tickets" value={query.data?.ticketsTotal ?? 0} icon={<Ticket size={17}/>} /><Metric label="Published news" value={query.data?.publishedNews ?? 0} icon={<Newspaper size={17}/>} /><Metric label="Votes recorded" value={query.data?.votes ?? 0} icon={<Vote size={17}/>} /><Metric label="Staff members" value={query.data?.staff ?? 0} icon={<ShieldCheck size={17}/>} /></div><Card className="mt-5 p-5"><h2 className="font-semibold text-white">Administrative activity</h2><p className="mt-2 text-sm leading-6 text-muted">Every administrative change is recorded in the immutable audit log. Use the navigation to manage players, support tickets, news, staff roles and announcements.</p><Link href="/admin/audit-log/" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent-light">Review audit log <ArrowRight size={14}/></Link></Card></>}</AdminShell>;
}

function AdminUsers() {
  const query = useQuery({ queryKey: ['admin-users'], queryFn: () => apiGet<PlayerProfile[]>('/api/admin/users') });
  const [search, setSearch] = useState('');
  const rows = useMemo(() => query.data?.filter((user) => `${user.username} ${user.minecraftName ?? ''} ${user.role}`.toLowerCase().includes(search.toLowerCase())) ?? [], [query.data, search]);
  return <AdminShell title="Players" description="Search player accounts and open their staff record."><div className="mb-4 flex items-center gap-2"><div className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input className="input-base pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search username or role" /></div><Badge>{rows.length} results</Badge></div>{query.isLoading ? <LoadingState /> : query.error ? <ErrorState message={query.error.message} /> : <AdminTable rows={rows.map((user) => ({...user,id:user.id}))} columns={[{key:'name',heading:'Player',render:(row)=> <Link href={`/admin/users/${row.id}/`} className="font-semibold text-white hover:text-accent-light">{row.username}</Link>},{key:'minecraft',heading:'Minecraft',render:(row)=>row.minecraftName ?? 'Not linked'},{key:'role',heading:'Role',render:(row)=><RoleBadge role={row.role}/>},{key:'votes',heading:'Votes',render:(row)=>row.totalVotes},{key:'status',heading:'Status',render:(row)=>row.banned ? <span className="text-rose-300">Restricted</span> : <span className="text-emerald-300">Active</span>}]} emptyLabel="No player accounts found."/>}</AdminShell>;
}

function AdminUserDetail() {
  const [userId, setUserId] = useState('');
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => { setUserId(new URLSearchParams(window.location.search).get('userId') ?? window.location.pathname.split('/').filter(Boolean).at(-1) ?? ''); }, []);
  const query = useQuery({ queryKey: ['admin-user', userId], queryFn: () => apiGet<PlayerProfile & { notes: { id: string; body: string; authorId: string; createdAt: string }[] }>(`/api/admin/users/${encodeURIComponent(userId)}`), enabled: userId.length > 0 });
  async function updateRole(role: UserRole) { await apiPatch(`/api/admin/users/${encodeURIComponent(userId)}/role`, { role }); await query.refetch(); setNotice('Player role updated.'); }
  async function addNote(event: FormEvent<HTMLFormElement>) { event.preventDefault(); await apiPost(`/api/admin/users/${encodeURIComponent(userId)}/note`, { body: note }); setNote(''); await query.refetch(); setNotice('Staff note saved.'); }
  return <AdminShell title="Player record" description="Review the player account, permissions and staff-only notes.">{query.isLoading ? <LoadingState /> : query.error || !query.data ? <ErrorState message={query.error?.message ?? 'Player not found.'} /> : <><Card className="p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-white">{query.data.username}</h2><p className="mt-1 text-xs text-muted">Player ID · {query.data.id}</p></div><RoleBadge role={query.data.role}/></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-black/20 p-3"><p className="text-xs text-muted">Minecraft</p><p className="mt-1 font-semibold text-white">{query.data.minecraftName ?? 'Not linked'}</p></div><div className="rounded-xl bg-black/20 p-3"><p className="text-xs text-muted">Votes / streak</p><p className="mt-1 font-semibold text-white">{query.data.totalVotes} / {query.data.voteStreak}</p></div></div><div className="mt-5 flex flex-wrap gap-2">{(['USER','HELPER','MODERATOR','ADMIN','OWNER'] as const).map((role)=><Button key={role} size="sm" variant={query.data.role === role ? 'primary' : 'secondary'} onClick={()=>void updateRole(role)}>{role}</Button>)}</div></Card><Card className="mt-4 p-5"><h3 className="font-bold text-white">Staff notes</h3><form onSubmit={(event)=>void addNote(event)} className="mt-4 space-y-3"><textarea className="input-base min-h-24" value={note} onChange={(event)=>setNote(event.target.value)} placeholder="Add an internal note…" minLength={3} maxLength={3000} required/><Button size="sm" type="submit">Save note</Button></form><div className="mt-5 space-y-2">{query.data.notes.map((item)=><div key={item.id} className="rounded-xl bg-black/20 p-3"><p className="whitespace-pre-wrap text-sm text-slate-300">{item.body}</p><p className="mt-2 text-[10px] text-muted">{formatDate(item.createdAt)} · {shortId(item.authorId)}</p></div>)}{query.data.notes.length===0 && <p className="text-xs text-muted">No staff notes recorded.</p>}</div></Card>{notice && <p role="status" className="mt-3 text-xs text-accent-light">{notice}</p>}</>}</AdminShell>;
}

function AdminTickets() {
  const query = useQuery({ queryKey: ['admin-tickets'], queryFn: () => apiGet<SupportTicket[]>('/api/admin/tickets') });
  async function setStatus(id: string, status: TicketStatus) { await apiPatch(`/api/admin/tickets/${encodeURIComponent(id)}/status`, { status }); await query.refetch(); }
  return <AdminShell title="Support tickets" description="Review incoming support requests and update their status.">{query.isLoading ? <LoadingState /> : query.error ? <ErrorState message={query.error.message} /> : <AdminTable rows={query.data ?? []} columns={[{key:'subject',heading:'Subject',render:(row)=><span className="font-semibold text-white">{row.subject}</span>},{key:'category',heading:'Category',render:(row)=>row.category},{key:'status',heading:'Status',render:(row)=><select aria-label={`Set status for ${row.subject}`} className="rounded-lg border border-border bg-black/20 px-2 py-1.5 text-xs" value={row.status} onChange={(event)=>void setStatus(row.id,event.target.value as TicketStatus)}>{(['OPEN','PENDING','CLOSED'] as const).map((item)=><option key={item}>{item}</option>)}</select>},{key:'assignee',heading:'Assigned to',render:(row)=>row.assignedToId ? shortId(row.assignedToId) : 'Unassigned'},{key:'date',heading:'Created',render:(row)=>formatDate(row.createdAt)}]} emptyLabel="No support tickets have been opened."/>}</AdminShell>;
}

function AdminNews() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['admin-news'], queryFn: () => apiGet<NewsPost[]>('/api/admin/news') });
  const [form, setForm] = useState({ slug: '', title: '', excerpt: '', body: '', published: false });
  const [notice, setNotice] = useState('');
  async function create(event: FormEvent<HTMLFormElement>) { event.preventDefault(); try { await apiPost('/api/admin/news', form); setForm({slug:'',title:'',excerpt:'',body:'',published:false}); setNotice('News post created.'); await queryClient.invalidateQueries({queryKey:['admin-news']}); } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Post could not be created.'); } }
  async function remove(id: string) { await apiDelete(`/api/admin/news/${encodeURIComponent(id)}`); await queryClient.invalidateQueries({queryKey:['admin-news']}); }
  return <AdminShell title="News management" description="Publish network updates and maintain the public news feed."><Card className="mb-5 p-5"><h2 className="font-bold text-white">Create a news post</h2><form onSubmit={(event)=>void create(event)} className="mt-4 grid gap-3"><input className="input-base" placeholder="URL slug (example: season-update)" value={form.slug} onChange={(event)=>setForm({...form,slug:event.target.value})} required/><input className="input-base" placeholder="Title" value={form.title} onChange={(event)=>setForm({...form,title:event.target.value})} required/><input className="input-base" placeholder="Short excerpt" value={form.excerpt} onChange={(event)=>setForm({...form,excerpt:event.target.value})} required/><textarea className="input-base min-h-40" placeholder="Article body in Markdown" value={form.body} onChange={(event)=>setForm({...form,body:event.target.value})} required/><label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={form.published} onChange={(event)=>setForm({...form,published:event.target.checked})}/> Publish immediately</label><Button size="sm" type="submit">Create post</Button></form>{notice && <p role="status" className="mt-3 text-xs text-accent-light">{notice}</p>}</Card>{query.isLoading ? <LoadingState /> : query.error ? <ErrorState message={query.error.message} /> : <AdminTable rows={query.data ?? []} columns={[{key:'title',heading:'Post',render:(row)=><span className="font-semibold text-white">{row.title}</span>},{key:'slug',heading:'Slug',render:(row)=>row.slug},{key:'published',heading:'Visibility',render:(row)=>row.published ? <span className="text-emerald-300">Published</span> : 'Draft'},{key:'actions',heading:'Action',render:(row)=><Button size="sm" variant="danger" onClick={()=>void remove(row.id)}>Delete</Button>}]} emptyLabel="No news posts have been created."/>}</AdminShell>;
}

function AdminStaff() {
  const query = useQuery({ queryKey: ['admin-staff'], queryFn: () => apiGet<PlayerProfile[]>('/api/admin/staff') });
  const [busy, setBusy] = useState<string | null>(null);
  async function updateRole(id: string, role: UserRole) { setBusy(id); try { await apiPost(`/api/admin/staff/${encodeURIComponent(id)}/role`, { role }); await query.refetch(); } finally { setBusy(null); } }
  return <AdminShell title="Staff directory" description="Review staff accounts and apply role changes allowed by your access level.">{query.isLoading ? <LoadingState /> : query.error ? <ErrorState message={query.error.message} /> : <AdminTable rows={query.data ?? []} columns={[{key:'name',heading:'Staff member',render:(row)=><span className="font-semibold text-white">{row.username}</span>},{key:'role',heading:'Role',render:(row)=><RoleBadge role={row.role}/>},{key:'change',heading:'Change role',render:(row)=><select disabled={busy===row.id || row.role==='OWNER'} aria-label={`Change role for ${row.username}`} className="rounded-lg border border-border bg-black/20 px-2 py-1.5 text-xs" value={row.role} onChange={(event)=>void updateRole(row.id,event.target.value as UserRole)}>{(['USER','HELPER','MODERATOR','ADMIN','OWNER'] as const).map((role)=><option key={role}>{role}</option>)}</select>},{key:'votes',heading:'Votes',render:(row)=>row.totalVotes}]} emptyLabel="No staff members are registered."/>}</AdminShell>;
}

interface AuditEntry {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: string | null;
  ip: string | null;
  createdAt: string;
}

function AuditPage({ logsOnly = false }: { logsOnly?: boolean }) {
  const query = useQuery({ queryKey: [logsOnly ? 'admin-system-logs' : 'admin-audit'], queryFn: () => apiGet<AuditEntry[]>(logsOnly ? '/api/admin/logs' : '/api/admin/audit-log') });
  return <AdminShell title={logsOnly ? 'System logs' : 'Immutable audit log'} description={logsOnly ? 'Recent API and staff activity, presented as structured events.' : 'A tamper-resistant history of administrative actions and sensitive changes.'}>{query.isLoading ? <LoadingState /> : query.error ? <ErrorState message={query.error.message} /> : <AdminTable rows={query.data ?? []} columns={[{key:'action',heading:'Action',render:(row)=><span className="font-semibold text-white">{row.action}</span>},{key:'actor',heading:'Actor',render:(row)=>shortId(row.actorId)},{key:'target',heading:'Target',render:(row)=>`${row.targetType} · ${row.targetId ? shortId(row.targetId) : '—'}`},{key:'ip',heading:'IP address',render:(row)=>row.ip ?? '—'},{key:'date',heading:'Timestamp',render:(row)=>formatDate(row.createdAt)}]} emptyLabel="No audit events have been recorded."/>}</AdminShell>;
}

function AdminVote() {
  const [username, setUsername] = useState('');
  const [site, setSite] = useState('staff-simulation');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function simulate(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setNotice(''); try { await apiPost('/api/admin/vote/simulate',{username,site}); setNotice('Vote simulation recorded and audit logged.'); setUsername(''); } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Simulation failed.'); } finally { setBusy(false); } }
  return <AdminShell title="Vote tools" description="Run a controlled test vote to verify the reward and leaderboard pipeline."><Card className="max-w-xl p-5"><div className="mb-5 flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-accent/10 text-accent-light"><Vote size={19}/></span><div><h2 className="font-bold text-white">Simulate a vote</h2><p className="text-xs text-muted">This is a staff-only test action and is written to the audit log.</p></div></div><form onSubmit={(event)=>void simulate(event)} className="space-y-4"><div><label className="mb-2 block text-xs text-slate-300" htmlFor="simulate-name">Minecraft username</label><input id="simulate-name" className="input-base" value={username} onChange={(event)=>setUsername(event.target.value)} required minLength={3} maxLength={16}/></div><div><label className="mb-2 block text-xs text-slate-300" htmlFor="simulate-site">Vote source</label><input id="simulate-site" className="input-base" value={site} onChange={(event)=>setSite(event.target.value)} required maxLength={120}/></div><Button type="submit" disabled={busy}>{busy ? 'Recording…' : 'Simulate vote'}</Button></form>{notice && <p role="status" className="mt-4 text-xs text-accent-light">{notice}</p>}</Card></AdminShell>;
}

function AdminAnnouncements() {
  const config = useQuery({ queryKey: ['config'], queryFn: () => apiGet<SiteConfig>('/api/config', false) });
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  async function publish(event: FormEvent<HTMLFormElement>) { event.preventDefault(); try { await apiPost('/api/admin/announcements',{message,active:true}); setMessage(''); setNotice('Announcement published.'); await queryClient.invalidateQueries({queryKey:['config']}); } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'Announcement could not be published.'); } }
  return <AdminShell title="Announcements" description="Publish a network banner shown at the top of the public website."><Card className="max-w-2xl p-5"><h2 className="font-bold text-white">New announcement</h2><form onSubmit={(event)=>void publish(event)} className="mt-4 space-y-3"><textarea className="input-base min-h-28" value={message} onChange={(event)=>setMessage(event.target.value)} minLength={4} maxLength={300} placeholder="Write a concise network announcement…" required/><Button type="submit">Publish announcement</Button></form>{notice && <p role="status" className="mt-3 text-xs text-accent-light">{notice}</p>}</Card><div className="mt-6"><h2 className="mb-3 font-bold text-white">Active announcements</h2>{config.isLoading ? <LoadingState /> : config.error ? <ErrorState message={config.error.message}/> : config.data?.announcements.length ? config.data.announcements.map((item)=><Card key={item.id} className="mb-2 p-4"><p className="text-sm text-white">{item.message}</p><p className="mt-2 text-[11px] text-muted">{item.expiresAt ? `Expires ${formatDate(item.expiresAt)}` : 'No expiry set'}</p></Card>) : <EmptyState title="No active announcements" description="Published announcements will appear here and on the public homepage."/>}</div></AdminShell>;
}

export function RoutePage({ page }: { page: PageKey }) {
  switch (page) {
    case 'home': return <HomePage />;
    case 'play': return <PlayPage />;
    case 'status': return <StatusPage />;
    case 'vote': return <VotePage />;
    case 'leaderboard': return <PageContainer><PageIntro eyebrow="Community rankings" title="The Zentrix leaderboard." description="A running record of player votes and contribution streaks."/><LeaderboardPage /></PageContainer>;
    case 'news': return <NewsPage />;
    case 'news-detail': return <NewsDetailPage />;
    case 'support': return <SupportPage />;
    case 'support-detail': return <SupportDetailPage />;
    case 'rules': return <RulesPage />;
    case 'staff': return <StaffPage />;
    case 'profile': return <ProfilePage />;
    case 'settings': return <SettingsPage />;
    case 'login': return <LoginPage />;
    case 'maintenance': return <MaintenancePage />;
    case 'admin': return <AdminOverview />;
    case 'admin-users': return <AdminUsers />;
    case 'admin-user-detail': return <AdminUserDetail />;
    case 'admin-tickets': return <AdminTickets />;
    case 'admin-news': return <AdminNews />;
    case 'admin-staff': return <AdminStaff />;
    case 'admin-audit-log': return <AuditPage />;
    case 'admin-vote': return <AdminVote />;
    case 'admin-announcements': return <AdminAnnouncements />;
    case 'admin-logs': return <AuditPage logsOnly />;
    default: return <PageContainer><EmptyState title="Page not found" description="The page you requested does not exist."/></PageContainer>;
  }
}

function LeaderboardPage() {
  const query = useQuery({ queryKey: ['leaderboard'], queryFn: () => apiGet<PlayerProfile[]>('/api/leaderboard', false) });
  return <Leaderboard rows={query.data ?? []} loading={query.isLoading} error={query.error} />;
}
