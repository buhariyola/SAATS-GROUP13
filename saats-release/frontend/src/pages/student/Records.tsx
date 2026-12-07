import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { fmtDateTime, label } from '@/lib/utils';
import { Card, CardTitle } from '@/components/ui/card';
import { Badge, statusTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton } from '@/components/ui/skeleton';
import { BarChartCard } from '@/components/charts';

const TABS = ['Grades', 'Attendance', 'Appeals', 'Complaints'] as const;
const get = (url: string) => api.get(url).then((r) => r.data);

export default function StudentRecords() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Grades');
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Records</h1>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {tab === 'Grades' && <Grades />}
      {tab === 'Attendance' && <Attendance />}
      {tab === 'Appeals' && <Appeals />}
      {tab === 'Complaints' && <Complaints />}
    </div>
  );
}

function Grades() {
  const q = useQuery({ queryKey: ['grades'], queryFn: () => get('/grades/me') });
  if (q.isLoading) return <ListSkeleton />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data?.length) return <EmptyState title="No grades yet" description="Scores appear here as your lecturers record them." />;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {q.data.map((c: any) => (
        <Card key={c.courseId}>
          <div className="flex items-start justify-between">
            <div>
              <p className="font-semibold">{c.code}</p>
              <p className="text-sm text-slate-500">{c.title}</p>
            </div>
            <span className="text-3xl font-bold text-emerald-500">{c.letter}</span>
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {c.components.map((x: any) => (
              <li key={x.component} className="flex justify-between capitalize">
                <span>{x.component} <span className="text-slate-400">({x.weight}%)</span></span>
                <span>{x.score} / {x.maxScore}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-slate-500">Weighted total: <b className="text-slate-900 dark:text-white">{c.total}</b> / 100</p>
        </Card>
      ))}
    </div>
  );
}

function Attendance() {
  const q = useQuery({ queryKey: ['attendance'], queryFn: () => get('/attendance/me') });
  if (q.isLoading) return <ListSkeleton />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  if (!q.data?.length) return <EmptyState title="No attendance yet" />;
  const chart = q.data.map((r: any) => ({ course: r.code, percentage: r.percentage ?? 0 }));
  return (
    <div className="space-y-6">
      <BarChartCard title="Attendance percentage by course" data={chart} xKey="course" yKey="percentage" />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr><th className="py-2">Course</th><th>Sessions</th><th>Attended</th><th>Percentage</th></tr>
          </thead>
          <tbody>
            {q.data.map((r: any) => (
              <tr key={r.course_id} className="border-t border-slate-200 dark:border-white/10">
                <td className="py-3 font-medium">{r.code}</td>
                <td>{r.total}</td>
                <td>{r.attended}</td>
                <td>
                  <Badge tone={r.percentage != null && r.percentage < 75 ? 'danger' : 'success'}>
                    {r.percentage != null ? `${r.percentage}%` : '—'}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Appeals() {
  const qc = useQueryClient();
  const grades = useQuery({ queryKey: ['grades'], queryFn: () => get('/grades/me') });
  const appeals = useQuery({ queryKey: ['appeals'], queryFn: () => get('/appeals/me') });
  const [gradeId, setGradeId] = useState('');
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const options = (grades.data ?? []).flatMap((c: any) =>
    c.components.map((x: any) => ({ id: x.gradeId, label: `${c.code} · ${x.component}` })),
  );

  const submit = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('gradeId', gradeId);
      fd.append('reason', reason);
      if (file) fd.append('evidence', file);
      return api.post('/appeals', fd).then((r) => r.data);
    },
    onSuccess: () => {
      toast.success('Appeal filed. Your lecturer has been notified.');
      setReason('');
      setFile(null);
      qc.invalidateQueries({ queryKey: ['appeals'] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not submit appeal')),
  });

  const escalate = useMutation({
    mutationFn: (id: number) => api.post(`/appeals/${id}/escalate`),
    onSuccess: () => {
      toast.success('Escalated to the department');
      qc.invalidateQueries({ queryKey: ['appeals'] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not escalate')),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardTitle>File a grade appeal</CardTitle>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Grade component">
            <Select required value={gradeId} onChange={(e) => setGradeId(e.target.value)}>
              <option value="">Select a grade…</option>
              {options.map((o: any) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label="Reason (at least 20 characters)">
            <Textarea required minLength={20} rows={5} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Field label="Evidence (optional, PDF, DOCX, PNG or JPG, max 10MB)">
            <Input type="file" accept=".pdf,.png,.jpg,.jpeg,.docx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Button type="submit" disabled={submit.isPending || !gradeId} className="w-full justify-center">
            {submit.isPending ? 'Submitting…' : 'Submit appeal'}
          </Button>
        </form>
      </Card>

      <div className="space-y-3 lg:col-span-3">
        {appeals.isLoading && <ListSkeleton />}
        {appeals.isError && <ErrorState message={errorMessage(appeals.error)} />}
        {appeals.data?.length === 0 && <EmptyState title="No appeals filed" description="Appeals you file are tracked here until resolved." />}
        {appeals.data?.map((a: any) => (
          <Card key={a.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{a.code} · <span className="capitalize">{a.component}</span></p>
              <Badge tone={statusTone(a.status)}>{label(a.status)}</Badge>
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{a.reason}</p>
            {a.lecturer_response && (
              <p className="mt-3 rounded-lg bg-slate-100 p-3 text-sm dark:bg-white/5"><b>Lecturer:</b> {a.lecturer_response}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {a.evidence_name && (
                <Button size="sm" variant="outline" onClick={() => downloadFile(`/appeals/${a.id}/evidence`, a.evidence_name)}>
                  Evidence
                </Button>
              )}
              {['submitted', 'under_review', 'rejected'].includes(a.status) && (
                <Button size="sm" variant="ghost" onClick={() => escalate.mutate(a.id)}>Escalate to department</Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Complaints() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['complaints'], queryFn: () => get('/complaints/me') });
  const [form, setForm] = useState({ category: 'missing_marks', subject: '', description: '' });

  const submit = useMutation({
    mutationFn: () => api.post('/complaints', form).then((r) => r.data),
    onSuccess: () => {
      toast.success('Complaint submitted');
      setForm({ category: 'missing_marks', subject: '', description: '' });
      qc.invalidateQueries({ queryKey: ['complaints'] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not submit complaint')),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardTitle>Raise a complaint</CardTitle>
        <form onSubmit={(e) => { e.preventDefault(); submit.mutate(); }} className="space-y-4">
          <Field label="Category">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="missing_marks">Missing marks</option>
              <option value="attendance">Incorrect attendance</option>
              <option value="submission">Lost submission</option>
              <option value="grading">Grading concern</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <Field label="Subject">
            <Input required minLength={5} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </Field>
          <Field label="Describe what happened">
            <Textarea required minLength={20} rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Button type="submit" disabled={submit.isPending} className="w-full justify-center">
            {submit.isPending ? 'Submitting…' : 'Submit complaint'}
          </Button>
        </form>
      </Card>

      <div className="space-y-3 lg:col-span-3">
        {q.isLoading && <ListSkeleton />}
        {q.isError && <ErrorState message={errorMessage(q.error)} />}
        {q.data?.length === 0 && <EmptyState title="No complaints" description="Track progress on any complaint you raise here." />}
        {q.data?.map((c: any) => (
          <Card key={c.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{c.subject}</p>
              <Badge tone={statusTone(c.status)}>{label(c.status)}</Badge>
            </div>
            <p className="mt-1 text-xs capitalize text-slate-500">{label(c.category)} · {fmtDateTime(c.created_at)}</p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{c.description}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
