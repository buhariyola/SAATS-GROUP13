import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl bg-white/70 p-5 shadow-sm ring-1 ring-slate-200 backdrop-blur dark:bg-white/5 dark:ring-white/10',
        className,
      )}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn('mb-4 font-semibold tracking-tight', className)} {...props} />;
}
