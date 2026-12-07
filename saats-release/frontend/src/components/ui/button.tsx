import * as React from 'react';
import { cn } from '@/lib/utils';

type Variant = 'default' | 'outline' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  default: 'bg-gradient-to-r from-indigo-600 to-emerald-500 text-white shadow hover:brightness-110',
  outline: 'bg-white/60 text-slate-800 ring-1 ring-slate-300 hover:bg-white dark:bg-white/5 dark:text-slate-100 dark:ring-white/15 dark:hover:bg-white/10',
  ghost: 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-200 dark:hover:bg-white/10',
  danger: 'bg-rose-600 text-white hover:bg-rose-500',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm',
        variants[variant],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
