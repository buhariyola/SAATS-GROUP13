import { cn } from '@/lib/utils';

export function Tabs<T extends string>({ items, value, onChange }: { items: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex flex-wrap gap-2">
      {items.map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={value === t}
          type="button"
          onClick={() => onChange(t)}
          className={cn(
            'rounded-full px-4 py-1.5 text-sm transition',
            value === t
              ? 'bg-gradient-to-r from-indigo-600 to-emerald-500 text-white shadow'
              : 'bg-white/70 ring-1 ring-slate-200 hover:bg-white dark:bg-white/5 dark:ring-white/10',
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
