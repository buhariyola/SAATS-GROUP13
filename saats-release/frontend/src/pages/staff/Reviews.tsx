import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { fmtDateTime, label } from '@/lib/utils';
import { useMe } from '@/lib/session';
import { Card } from '@/components/ui/card';
import { Badge, statusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Select, Textarea } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton } from '@/components/ui/skeleton';

const TABS = ['Grade appeals', 'Complaints'] as const;

export default function Reviews() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Grade appeals');
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Reviews</h1>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {tab === 'Grade appeals' ? <AppealsReview /> : <ComplaintsReview />}
    </div>
  );
}

function AppealsReview() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['appeals-review'], queryFn: async () => (await api.get('/appeals/review')).data });
  const [filter, setFilter] = useState<'open' | 'all'>('open');

  if (q.isLoading) return <ListSkeleton rows={3} />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  const rows = (q.data ?? []).filter((a: any) =>
    filter === 'all' ? true : ['submitted', 'under_review', 'escalated'].includes(a.status),
  );

  return (
    <div className="space-y-4">
      <div className="flex gap-2 text-sm">
        <Button size="sm" variant={filter === 'open' ? 'default' : 'outline'} onClick={() => setFilter('open')}>Open</Button>
        <Button size="sm" variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>All</Button>
      </div>
      {rows.length === 0 && <EmptyState title="Nothing to review" description="New appeals for your courses appear here." />}
      {rows.map((a: any) => (
        <AppealCard key={a.id} a={a} isAdmin={me?.role === 'admin'} onSaved={() => qc.invalidateQueries({ queryKey: ['appeals-review'] })} />
      ))}
    </div>
  );
}

function AppealCard({ a, isAdmin, onSaved }: { a: any; isAdmin: boolean; onSaved: () => void }) {
  const [status, setStatus] = useState(a.status === 'escalated' ? 'resolved' : 'under_review');
  const [response, setResponse] = useState('');
  const save = useMutation({
    mutationFn: () => api.patch(`/appeals/${a.id}`, { status, response: response || undefined }),
    onSuccess: () => {
      toast.success('Appeal updated and the student notified');
      setResponse('');
      onSaved();
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not update appeal')),
  });
  const options = isAdmin
    ? ['under_review', 'resolved', 'rejected', 'escalated']
    : ['under_review', 'resolved', 'rejected'];

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{a.code} · <span className="capitalize">{label(a.component)}</span></p>
          <p className="text-sm text-slate-500">{a.full_name} <span className="font-mono text-xs">{a.matric_no}</span> · score {a.score}/{a.max_score} · {fmtDateTime(a.created_at)}</p>
        </div>
        <Badge tone={statusTone(a.status)}>{label(a.status)}</Badge>
      </div>
      <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{a.reason}</p>
      {a.evidence_name && (
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => downloadFile(`/appeals/${a.id}/evidence`, a.evidence_name)}>
          Download evidence ({a.evidence_name})
        </Button>
      )}
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="mt-4 grid gap-3 md:grid-cols-4">
        <Field label="Decision">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {options.map((o) => <option key={o} value={o}>{label(o)}</option>)}
          </Select>
        </Field>
        <div className="md:col-span-2">
          <Field label="Response to student">
            <Textarea rows={2} value={response} onChange={(e) => setResponse(e.target.value)} placeholder="Explain the decision" />
          </Field>
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={save.isPending} className="w-full justify-center">Save</Button>
        </div>
      </form>
    </Card>
  );
}

function ComplaintsReview() {
  const q = useQuery({ queryKey: ['complaints-staff'], queryFn: async () => (await api.get('/complaints')).data });
  if (q.isLoading) return <ListSkeleton rows={3} />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data?.length) return <EmptyState title="No complaints" description="Complaints from students in your courses appear here." />;
  return (
    <div className="space-y-4">
      {q.data.map((c: any) => (
        <ComplaintCard key={c.id} c={c} />
      ))}
    </div>
  );
}

function ComplaintCard({ c }: { c: any }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState('in_progress');
  const [message, setMessage] = useState('');
  const save = useMutation({
    mutationFn: () => api.post(`/complaints/${c.id}/updates`, { message, status }),
    onSuccess: () => {
      toast.success('Update posted');
      setMessage('');
      qc.invalidateQueries({ queryKey: ['complaints-staff'] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not post update')),
  });
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{c.subject}</p>
          <p className="text-xs text-slate-500">{c.full_name} <span className="font-mono">{c.matric_no}</span> · {label(c.category)} · {fmtDateTime(c.created_at)}</p>
        </div>
        <Badge tone={statusTone(c.status)}>{label(c.status)}</Badge>
      </div>
      <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{c.description}</p>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="mt-4 grid gap-3 md:grid-cols-4">
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </Select>
        </Field>
        <div className="md:col-span-2">
          <Field label="Update for the student">
            <Textarea rows={2} required minLength={5} value={message} onChange={(e) => setMessage(e.target.value)} />
          </Field>
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={save.isPending} className="w-full justify-center">Post update</Button>
        </div>
      </form>
    </Card>
  );
}
