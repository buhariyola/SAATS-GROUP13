import { AlertTriangle, Inbox } from 'lucide-react';
import { Button } from './button';

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-white/15">
      <Inbox className="mb-3 h-8 w-8 text-slate-400" />
      <p className="font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-rose-500/10 p-4 text-sm text-rose-600 dark:text-rose-300">
      <span className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4" />
        {message}
      </span>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
