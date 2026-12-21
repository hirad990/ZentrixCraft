'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, X, ChevronDown, UserRound, LogOut, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/providers';
import { signOut } from '@/lib/appwrite/auth';
import { BASE_PATH } from '@/lib/constants';
import { hasMinimumRole } from '@/lib/rbac';
import { Button } from '@/components/ui/button';

const mainLinks = [
  { href: '/', label: 'Home' },
  { href: '/play/', label: 'How to play' },
  { href: '/status/', label: 'Status' },
  { href: '/vote/', label: 'Vote' },
  { href: '/leaderboard/', label: 'Leaderboard' },
  { href: '/news/', label: 'News' }
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);
  const { user, profile, loading, refresh } = useAuth();

  async function handleSignOut() {
    await signOut();
    await refresh();
    setAccountMenu(false);
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/[.07] bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-3" aria-label="ZentrixCraft home">
          <span className="brand-mark">Z</span>
          <span className="leading-tight">
            <span className="block text-sm font-extrabold tracking-[.15em] text-white">ZENTRIX</span>
            <span className="block text-[10px] font-semibold tracking-[.31em] text-accent-light">NETWORK</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {mainLinks.map((item) => {
            const current = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href.replace(/\/$/, ''));
            return (
              <Link key={item.href} href={item.href} className={cn('nav-link', current && 'nav-link-active')}>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {!loading && user && profile ? (
            <div className="relative">
              <Button variant="secondary" size="sm" onClick={() => setAccountMenu((value) => !value)}>
                <UserRound size={15} /> {profile.username} <ChevronDown size={14} />
              </Button>
              {accountMenu && (
                <div className="absolute right-0 top-12 w-52 rounded-xl border border-border bg-elevated p-2 shadow-panel">
                  <Link onClick={() => setAccountMenu(false)} className="menu-item" href="/profile/">My profile</Link>
                  <Link onClick={() => setAccountMenu(false)} className="menu-item" href="/profile/settings/">Settings</Link>
                  {hasMinimumRole(profile.role, 'MODERATOR') && <Link onClick={() => setAccountMenu(false)} className="menu-item" href="/admin/"><Shield size={14} /> Staff panel</Link>}
                  <button className="menu-item w-full text-rose-300" onClick={() => void handleSignOut()}><LogOut size={14} /> Sign out</button>
                </div>
              )}
            </div>
          ) : (
            <Button size="sm" onClick={() => { window.location.href = `${BASE_PATH}/login/`; }}>Sign in with Discord</Button>
          )}
        </div>

        <button className="rounded-lg p-2 text-slate-300 hover:bg-white/5 lg:hidden" onClick={() => setOpen((value) => !value)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <div className="border-t border-white/[.07] bg-surface px-4 py-4 lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col gap-1" aria-label="Mobile navigation">
            {mainLinks.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm text-slate-300 hover:bg-white/5 hover:text-white">{item.label}</Link>
            ))}
            {user && profile ? (
              <>
                <Link href="/profile/" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm text-slate-300">My profile</Link>
                {hasMinimumRole(profile.role, 'MODERATOR') && <Link href="/admin/" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-sm text-accent-light">Staff panel</Link>}
                <button onClick={() => void handleSignOut()} className="rounded-lg px-3 py-3 text-left text-sm text-rose-300">Sign out</button>
              </>
            ) : <Link href="/login/" onClick={() => setOpen(false)} className="mt-2 rounded-xl bg-accent px-4 py-3 text-center text-sm font-semibold text-white">Sign in with Discord</Link>}
          </nav>
        </div>
      )}
    </header>
  );
}
