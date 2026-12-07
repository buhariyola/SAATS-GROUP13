import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { toast } from 'sonner';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { fmtDateTime, label } from '@/lib/utils';
import { Card, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton, Skeleton } from '@/components/ui/skeleton';
import { BarChartCard } from '@/components/charts';

const TABS = ['Roster & grades', 'Attendance & QR', 'Assignments', 'Analytics', 'Enrolment'] as const;
type Tab = (typeof TABS)[number];

export default function CourseHub() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>('Roster & grades');
  const courses = useQuery({ queryKey: ['courses'], queryFn: async () => (await api.get('/courses')).data });

  const courseId = Number(params.get('course')) || courses.data?.[0]?.id;

  if (courses.isLoading) return <ListSkeleton rows={3} />;
  if (courses.isError) return <ErrorState message={errorMessage(courses.error)} onRetry={() => courses.refetch()} />;
  if (!courses.data?.length) return <EmptyState title="No courses assigned" description="Ask the department to assign you a course." />;

  const current = courses.data.find((c: any) => c.id === courseId) ?? courses.data[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{current.code} · {current.title}</h1>
          <p className="text-sm text-slate-500">{current.semester}</p>
        </div>
        <div className="w-64">
          <Select value={current.id} onChange={(e) => setParams({ course: e.target.value })}>
            {courses.data.map((c: any) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
          </Select>
        </div>
      </div>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {tab === 'Roster & grades' && <RosterGrades courseId={current.id} />}
      {tab === 'Attendance & QR' && <AttendanceQR courseId={current.id} />}
      {tab === 'Assignments' && <AssignmentsPanel courseId={current.id} />}
      {tab === 'Analytics' && <AnalyticsPanel courseId={current.id} />}
      {tab === 'Enrolment' && <EnrolmentPanel courseId={current.id} />}
    </div>
  );
}

function useRoster(courseId: number) {
  return useQuery({
    queryKey: ['roster', courseId],
    queryFn: async () => (await api.get(`/courses/${courseId}/students`)).data,
  });
}

function RosterGrades({ courseId }: { courseId: number }) {
  const qc = useQueryClient();
  const roster = useRoster(courseId);
  const [form, setForm] = useState({ studentId: '', component: 'quiz', score: '', maxScore: '10' });

  const save = useMutation({
    mutationFn: () =>
      api.post('/grades', {
        courseId,
        studentId: Number(form.studentId),
        component: form.component,
        score: Number(form.score),
        maxScore: Number(form.maxScore),
      }),
    onSuccess: () => {
      toast.success('Score recorded and the student notified');
      setForm({ ...form, score: '' });
      qc.invalidateQueries({ queryKey: ['roster', courseId] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not save score')),
  });

  if (roster.isLoading) return <ListSkeleton />;
  if (roster.isError) return <ErrorState message={errorMessage(roster.error)} onRetry={() => roster.refetch()} />;
  if (!roster.data?.length) return <EmptyState title="No students enrolled" description="Use the Enrolment tab to add students by matric number." />;

  return (
    <div className="space-y-6">
      <Card>
        <CardTitle>Record a score</CardTitle>
        <form
          onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}
          className="grid gap-4 md:grid-cols-5"
        >
          <Field label="Student">
            <Select required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              <option value="">Select…</option>
              {roster.data.map((s: any) => <option key={s.student_id} value={s.student_id}>{s.matric_no} · {s.full_name}</option>)}
            </Select>
          </Field>
          <Field label="Component">
            <Select value={form.component} onChange={(e) => setForm({ ...form, component: e.target.value })}>
              <option value="quiz">Quiz (10%)</option>
              <option value="assignment">Assignment (10%)</option>
              <option value="test">Test (20%)</option>
              <option value="exam">Exam (60%)</option>
            </Select>
          </Field>
          <Field label="Score">
            <Input required type="number" min={0} step="0.5" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} />
          </Field>
          <Field label="Out of">
            <Input required type="number" min={1} step="0.5" value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} />
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={save.isPending} className="w-full justify-center">{save.isPending ? 'Saving…' : 'Save score'}</Button>
          </div>
        </form>
      </Card>

      <Card className="overflow-x-auto">
        <CardTitle>Grade grid</CardTitle>
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr><th className="py-2">Matric</th><th>Name</th><th>Quiz</th><th>Assignment</th><th>Test</th><th>Exam</th><th>Attendance</th></tr>
          </thead>
          <tbody>
            {roster.data.map((s: any) => (
              <tr key={s.student_id} className="border-t border-slate-200 dark:border-white/10">
                <td className="py-2 font-mono text-xs">{s.matric_no}</td>
                <td>{s.full_name}</td>
                {['quiz', 'assignment', 'test', 'exam'].map((c) => (
                  <td key={c}>{s.grades[c] ? `${s.grades[c].score}/${s.grades[c].maxScore}` : <span className="text-slate-400">—</span>}</td>
                ))}
                <td>
                  <Badge tone={s.attendancePct != null && s.attendancePct < 75 ? 'danger' : 'success'}>
                    {s.attendancePct != null ? `${s.attendancePct}%` : '—'}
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

function AttendanceQR({ courseId }: { courseId: number }) {
  const qc = useQueryClient();
  const roster = useRoster(courseId);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [minutes, setMinutes] = useState('15');
  const [qr, setQr] = useState<{ url: string; image: string; expires: string } | null>(null);

  const sessions = useQuery({
    queryKey: ['sessions', courseId],
    queryFn: async () => (await api.get(`/attendance/sessions?courseId=${courseId}`)).data,
  });

  const mark = useMutation({
    mutationFn: ({ studentId, status }: { studentId: number; status: string }) =>
      api.post('/attendance', { courseId, studentId, sessionDate: date, status }),
    onSuccess: () => toast.success('Attendance saved'),
    onError: (e) => toast.error(errorMessage(e, 'Could not save attendance')),
  });

  const createSession = useMutation({
    mutationFn: () => api.post('/attendance/sessions', { courseId, durationMinutes: Number(minutes) }).then((r) => r.data),
    onSuccess: async (d) => {
      const url = `${window.location.origin}/scan?token=${d.token}`;
      const image = await QRCode.toDataURL(url, { width: 280, margin: 1 });
      setQr({ url, image, expires: d.expires_at });
      qc.invalidateQueries({ queryKey: ['sessions', courseId] });
      toast.success('QR code is live');
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not create session')),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="space-y-4 lg:col-span-2">
        <CardTitle>Live QR check-in</CardTitle>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Valid for (minutes)">
            <Input type="number" min={1} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </Field>
          <div className="flex items-end">
            <Button onClick={() => createSession.mutate()} disabled={createSession.isPending} className="w-full justify-center">
              {createSession.isPending ? 'Creating…' : 'Start QR session'}
            </Button>
          </div>
        </div>
        {qr ? (
          <div className="grid place-items-center gap-3 rounded-xl bg-white p-4">
            <img src={qr.image} alt="Attendance QR code" className="h-64 w-64" />
            <p className="text-center text-xs text-slate-600">Expires {fmtDateTime(qr.expires)}</p>
            <a href={qr.url} className="break-all text-center text-xs text-indigo-600 underline">{qr.url}</a>
          </div>
        ) : (
          <EmptyState title="No active QR code" description="Start a session to show a QR code students can scan." />
        )}
      </Card>

      <div className="space-y-6 lg:col-span-3">
        <Card>
          <CardTitle>Recent QR sessions</CardTitle>
          {sessions.isLoading && <Skeleton className="h-20" />}
          {sessions.data?.length === 0 && <p className="text-sm text-slate-500">No sessions yet.</p>}
          <ul className="divide-y divide-slate-200 text-sm dark:divide-white/10">
            {sessions.data?.map((s: any) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span>{fmtDateTime(s.created_at)}</span>
                <span className="flex items-center gap-2">
                  <Badge tone={s.live ? 'success' : 'default'}>{s.live ? 'live' : 'closed'}</Badge>
                  <span className="text-slate-500">{s.checkins} check-ins</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardTitle>Manual attendance · {date}</CardTitle>
          <Field label="Session date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="max-w-xs" />
          </Field>
          {roster.isLoading ? (
            <ListSkeleton rows={3} />
          ) : (
            <ul className="mt-4 divide-y divide-slate-200 dark:divide-white/10">
              {roster.data?.map((s: any) => (
                <li key={s.student_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{s.full_name}</p>
                    <p className="font-mono text-xs text-slate-500">{s.matric_no}</p>
                  </div>
                  <div className="flex gap-2">
                    {['present', 'late', 'absent'].map((st) => (
                      <Button key={st} size="sm" variant="outline" onClick={() => mark.mutate({ studentId: s.student_id, status: st })}>
                        {label(st)}
                      </Button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function AssignmentsPanel({ courseId }: { courseId: number }) {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ['course-assignments', courseId],
    queryFn: async () => (await api.get(`/courses/${courseId}/assignments`)).data,
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [form, setForm] = useState({ title: '', dueAt: '', maxScore: '100' });

  const subs = useQuery({
    queryKey: ['submissions', selected],
    enabled: !!selected,
    queryFn: async () => (await api.get(`/assignments/${selected}/submissions`)).data,
  });

  const create = useMutation({
    mutationFn: () =>
      api.post('/assignments', {
        courseId,
        title: form.title,
        dueAt: new Date(form.dueAt).toISOString(),
        maxScore: Number(form.maxScore),
      }),
    onSuccess: () => {
      toast.success('Assignment published to enrolled students');
      setForm({ title: '', dueAt: '', maxScore: '100' });
      qc.invalidateQueries({ queryKey: ['course-assignments', courseId] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not create assignment')),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="space-y-4 lg:col-span-2">
        <CardTitle>New assignment</CardTitle>
        <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="space-y-4">
          <Field label="Title"><Input required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Due date and time"><Input required type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} /></Field>
          <Field label="Maximum score"><Input required type="number" min={1} value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} /></Field>
          <Button type="submit" disabled={create.isPending} className="w-full justify-center">Publish</Button>
        </form>
      </Card>

      <div className="space-y-6 lg:col-span-3">
        <Card>
          <CardTitle>Assignments</CardTitle>
          {list.isLoading && <ListSkeleton rows={2} />}
          {list.data?.length === 0 && <p className="text-sm text-slate-500">No assignments yet.</p>}
          <ul className="divide-y divide-slate-200 dark:divide-white/10">
            {list.data?.map((a: any) => (
              <li key={a.id}>
                <button onClick={() => setSelected(a.id)} className="flex w-full items-center justify-between py-3 text-left hover:opacity-80">
                  <span className="font-medium">{a.title}</span>
                  <span className="text-xs text-slate-500">{fmtDateTime(a.due_at)} · {a.submissions} submitted</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {selected && (
          <Card>
            <CardTitle>Submissions</CardTitle>
            {subs.isLoading && <ListSkeleton rows={2} />}
            {subs.data?.length === 0 && <p className="text-sm text-slate-500">Nothing submitted yet.</p>}
            <ul className="divide-y divide-slate-200 dark:divide-white/10">
              {subs.data?.map((s: any) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-medium">{s.full_name} <span className="font-mono text-xs text-slate-500">{s.matric_no}</span></p>
                    <p className="text-xs text-slate-500">{s.receipt_code} · {fmtDateTime(s.submitted_at)}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => downloadFile(`/submissions/${s.id}/download`, s.original_name)}>Download</Button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

function AnalyticsPanel({ courseId }: { courseId: number }) {
  const q = useQuery({ queryKey: ['analytics', courseId], queryFn: async () => (await api.get(`/analytics/course/${courseId}`)).data });
  if (q.isLoading) return <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}</div>;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  const d = q.data;
  const kpis = [
    { label: 'Enrolled', value: d.enrolled },
    { label: 'Graded', value: d.gradedStudents },
    { label: 'Attendance rate', value: d.attendanceRate != null ? `${d.attendanceRate}%` : '—' },
    { label: 'Submissions', value: `${d.submissions} / ${d.assignments} tasks` },
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <p className="text-xs uppercase tracking-wider text-slate-500">{k.label}</p>
            <p className="mt-2 text-2xl font-bold">{k.value}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <BarChartCard title="Grade distribution" data={d.gradeDistribution} xKey="letter" yKey="count" />
        <BarChartCard
          title="Average % by component"
          data={d.componentAverages.map((c: any) => ({ ...c, component: label(c.component) }))}
          xKey="component"
          yKey="average"
        />
      </div>
    </div>
  );
}

function EnrolmentPanel({ courseId }: { courseId: number }) {
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [result, setResult] = useState<{ enrolled: number; notFound: string[] } | null>(null);
  const matrics = useMemo(() => text.split(/[\s,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean), [text]);

  const enrol = useMutation({
    mutationFn: () => api.post(`/courses/${courseId}/enrollments`, { matricNos: matrics }).then((r) => r.data),
    onSuccess: (d) => {
      setResult(d);
      setText('');
      toast.success(`${d.enrolled} student(s) enrolled`);
      qc.invalidateQueries({ queryKey: ['roster', courseId] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Enrolment failed')),
  });

  useEffect(() => setResult(null), [courseId]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-4">
        <CardTitle>Enrol students by matric number</CardTitle>
        <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="UG22CSC1043, UG22CSC1044&#10;UG22CSC1016" className="font-mono" />
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-500">{matrics.length} matric number(s)</span>
          <Button onClick={() => enrol.mutate()} disabled={!matrics.length || enrol.isPending}>{enrol.isPending ? 'Enrolling…' : 'Enrol'}</Button>
        </div>
      </Card>
      <Card>
        <CardTitle>Last result</CardTitle>
        {!result ? (
          <p className="text-sm text-slate-500">Results appear here after you enrol students.</p>
        ) : (
          <div className="space-y-3 text-sm">
            <p><b>{result.enrolled}</b> student(s) enrolled.</p>
            {result.notFound.length > 0 && (
              <div>
                <p className="mb-2 text-rose-600 dark:text-rose-300">Not found:</p>
                <div className="flex flex-wrap gap-2">{result.notFound.map((m) => <Badge key={m} tone="danger">{m}</Badge>)}</div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
