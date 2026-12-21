import Link from 'next/link';
import { MessageCircle, Github, ArrowUpRight } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-24 border-t border-white/[.07] bg-[#08080d]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <div className="mb-4 flex items-center gap-3"><span className="brand-mark brand-mark-small">Z</span><span className="text-sm font-extrabold tracking-[.15em] text-white">ZENTRIX NETWORK</span></div>
          <p className="max-w-sm text-sm leading-7 text-muted">A connected Minecraft community built around competitive modes, fair play and memorable moments.</p>
          <p className="mt-5 text-xs text-slate-600">© {new Date().getFullYear()} ZentrixCraft. All rights reserved.</p>
        </div>
        <div>
          <h2 className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-slate-400">Explore</h2>
          <div className="flex flex-col gap-3 text-sm text-slate-500">
            <Link href="/play/" className="hover:text-white">How to play</Link><Link href="/leaderboard/" className="hover:text-white">Leaderboard</Link><Link href="/news/" className="hover:text-white">News</Link><Link href="/rules/" className="hover:text-white">Network rules</Link>
          </div>
        </div>
        <div>
          <h2 className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-slate-400">Community</h2>
          <div className="flex flex-col gap-3 text-sm text-slate-500"><Link href="/support/" className="hover:text-white">Player support</Link><Link href="/staff/" className="hover:text-white">Our staff</Link><Link href="/status/" className="hover:text-white">Server status</Link></div>
          <div className="mt-5 flex gap-2"><a aria-label="Discord community" href="https://discord.com" target="_blank" rel="noreferrer" className="social-link"><MessageCircle size={16} /></a><a aria-label="GitHub repository" href="https://github.com/hirad990/ZentrixCraft" target="_blank" rel="noreferrer" className="social-link"><Github size={16} /></a><a aria-label="Project repository" href="https://github.com/hirad990/ZentrixCraft" target="_blank" rel="noreferrer" className="social-link"><ArrowUpRight size={16} /></a></div>
        </div>
      </div>
    </footer>
  );
}
