import Link from 'next/link';
import { ArrowUpRight, CalendarDays } from 'lucide-react';
import type { NewsPost } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import { Card } from '@/components/ui/card';

export function NewsCard({ post }: { post: NewsPost }) {
  return (
    <Card className="group overflow-hidden transition duration-200 hover:-translate-y-1 hover:border-accent/40">
      <div className="relative h-36 overflow-hidden border-b border-white/[.06] bg-[radial-gradient(circle_at_80%_15%,rgba(124,58,237,.32),transparent_35%),linear-gradient(135deg,#171526,#0d0d15)]">
        <div className="absolute inset-0 bg-hero-grid bg-[size:26px_26px] opacity-40" />
        <div className="absolute bottom-4 left-5 max-w-[85%] text-2xl font-black tracking-tight text-white/90">ZENTRIX <span className="text-accent-light">UPDATE</span></div>
      </div>
      <div className="p-5">
        <div className="mb-3 flex items-center gap-2 text-xs text-muted"><CalendarDays size={13} /> {formatDate(post.publishedAt ?? post.createdAt)}</div>
        <h3 className="text-lg font-bold leading-snug text-white">{post.title}</h3>
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">{post.excerpt}</p>
        <Link href={`/news/${encodeURIComponent(post.slug)}/`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-accent-light hover:text-white">Read update <ArrowUpRight size={15} /></Link>
      </div>
    </Card>
  );
}
