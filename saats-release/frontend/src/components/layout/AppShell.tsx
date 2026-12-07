import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen, ClipboardList, FileText, GraduationCap, Info, LayoutDashboard, LogOut, Moon, QrCode,
  Scale, ShieldCheck, Sun, UserCheck,
} from 'lucide-react';
import { api, TOKEN_KEY } from '@/lib/api';
import { NAV, useMe, type Role } from '@/lib/session';
import { cn } from '@/lib/utils';

const ICONS: Record<string, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard, records: FileText, assignments: ClipboardList, scan: QrCode,
  transcript: GraduationCap, courses: BookOpen, reviews: Scale, overview: ShieldCheck, invigilator: UserCheck, about: Info,
};

const ABOUT_ITEM = { to: '/about', label: 'About SAATS', icon: 'about' };

export default function AppShell() {
  const { data: me } = useMe();
  const nav = useNavigate();
  const loc = useLocation();
  const [dark, setDark] = useState(() => localStorage.getItem('saats_theme') !== 'light');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('saats_theme', dark ? 'dark' : 'light');
  }, [dark]);

  const logout = async () => {
    await api.post('/auth/logout').catch(() => {});
    localStorage.removeItem(TOKEN_KEY);
    nav('/login');
  };

  const items = [...(me ? NAV[me.role as Role] : []), ABOUT_ITEM];
  const roleLabel = me ? me.role.charAt(0).toUpperCase() + me.role.slice(1) : '';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-[#0b1224] dark:text-slate-100">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_20%_0%,rgba(99,102,241,.18),transparent_40%),radial-gradient(circle_at_80%_20%,rgba(16,185,129,.12),transparent_40%)]" />
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200/70 bg-white/60 p-4 backdrop-blur lg:flex dark:border-white/10 dark:bg-[#0b1224]/60">
          <Brand name={me?.full_name} role={roleLabel} />
          <nav className="mt-8 flex flex-col gap-1">
            {items.map((i) => {
              const Icon = ICONS[i.icon] ?? LayoutDashboard;
              return (
                <NavLink
                  key={i.to}
                  to={i.to}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition',
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-emerald-500 text-white shadow'
                        : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/10',
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  {i.label}
                </NavLink>
              );
            })}
          </nav>
          <div className="mt-auto flex gap-2">
            <button onClick={() => setDark((d) => !d)} aria-label="Toggle theme" className="grid h-9 w-9 place-items-center rounded-lg ring-1 ring-slate-300 dark:ring-white/15">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button onClick={logout} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white dark:bg-white dark:text-slate-900">
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/70 backdrop-blur lg:hidden dark:border-white/10 dark:bg-[#0b1224]/70">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <Brand name={me?.full_name} role={roleLabel} compact />
              <div className="flex gap-2">
                <button onClick={() => setDark((d) => !d)} aria-label="Toggle theme" className="grid h-9 w-9 place-items-center rounded-lg ring-1 ring-slate-300 dark:ring-white/15">
                  {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <button onClick={logout} aria-label="Logout" className="grid h-9 w-9 place-items-center rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
            <nav className="flex gap-1 overflow-x-auto px-4 pb-3">
              {items.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  className={({ isActive }) =>
                    cn('shrink-0 rounded-full px-3 py-1.5 text-xs', isActive ? 'bg-indigo-600 text-white' : 'ring-1 ring-slate-300 dark:ring-white/15')
                  }
                >
                  {i.label}
                </NavLink>
              ))}
            </nav>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 lg:px-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={loc.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </div>
  );
}

function Brand({ name, role, compact }: { name?: string; role: string; compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-500 font-bold text-white">S</div>
      <div className={cn('leading-tight', compact && 'min-w-0')}>
        <p className="font-semibold">SAATS</p>
        {!compact && (
          <>
            <p className="max-w-[12rem] truncate text-xs text-slate-500">{name}</p>
            <p className="text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">{role}</p>
          </>
        )}
      </div>
    </div>
  );
}
