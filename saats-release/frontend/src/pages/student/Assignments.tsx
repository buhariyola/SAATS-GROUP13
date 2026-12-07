import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api';
import { fmtDateTime } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton } from '@/components/ui/skeleton';

export default function StudentAssignments() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['my-assignments'], queryFn: async () => (await api.get('/assignments/me')).data });
  const [files, setFiles] = useState<Record<number, File | null>>({});

  const upload = useMutation({
    mutationFn: ({ id, file }: { id: number; file: File }) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.post(`/assignments/${id}/submissions`, fd).then((r) => r.data);
    },
    onSuccess: (d, vars) => {
      toast.success(`Submitted. Receipt ${d.receipt_code}${d.late ? ' (late)' : ''}`);
      setFiles((f) => ({ ...f, [vars.id]: null }));
      qc.invalidateQueries({ queryKey: ['my-assignments'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Upload failed')),
  });

  if (q.isLoading) return <ListSkeleton rows={3} />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data?.length) return <EmptyState title="No assignments yet" description="Assignments from your courses will appear here." />;

  const now = Date.now();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Assignments</h1>
      {q.data.map((a: any) => {
        const due = new Date(a.due_at).getTime();
        const overdue = due < now;
        const soon = !overdue && due - now < 48 * 3600_000;
        return (
          <Card key={a.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{a.title}</p>
                <p className="text-sm text-slate-500">{a.code} · due {fmtDateTime(a.due_at)}</p>
              </div>
              <Badge tone={overdue ? 'danger' : soon ? 'warning' : 'success'}>{overdue ? 'Closed' : soon ? 'Due soon' : 'Open'}</Badge>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Input
                type="file"
                accept=".pdf,.docx,.pptx,.zip,.png,.jpg,.jpeg"
                onChange={(e) => setFiles((f) => ({ ...f, [a.id]: e.target.files?.[0] ?? null }))}
              />
              <Button
                disabled={!files[a.id] || upload.isPending}
                onClick={() => files[a.id] && upload.mutate({ id: a.id, file: files[a.id]! })}
              >
                {upload.isPending ? 'Uploading…' : 'Submit'}
              </Button>
            </div>

            {a.submissions?.length > 0 && (
              <div className="mt-4 rounded-xl bg-white/60 p-4 dark:bg-white/5">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">Receipts</p>
                <ul className="space-y-2 text-sm">
                  {a.submissions.map((s: any) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">{s.receipt}</span>
                      <span className="truncate text-slate-600 dark:text-slate-300">{s.file}</span>
                      <span className="text-xs text-slate-500">{fmtDateTime(s.submittedAt)}{s.late ? ' · late' : ''}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
