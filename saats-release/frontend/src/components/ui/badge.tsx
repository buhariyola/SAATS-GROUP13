import * as React from 'react';
import { cn } from '@/lib/utils';

const tones = {
  default: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  success: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  warning: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  danger: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
  info: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
} as const;

export type Tone = keyof typeof tones;

export function Badge({ tone = 'default', className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize', tones[tone], className)}>
      {children}
    </span>
  );
}

export function statusTone(status: string): Tone {
  const map: Record<string, Tone> = {
    submitted: 'info', under_review: 'warning', escalated: 'danger', resolved: 'success',
    rejected: 'default', open: 'warning', in_progress: 'info', closed: 'success',
  };
  return map[status] ?? 'default';
}
