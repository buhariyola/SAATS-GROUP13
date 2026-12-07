import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api';
import { fmtDateTime, label } from '@/lib/utils';
import { Card, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton, Skeleton } from '@/components/ui/skeleton';
import { BarChartCard, DonutCard } from '@/components/charts';

const TABS = ['Overview', 'Users', 'Courses', 'Audit log'] as const;

export default function AdminPanel() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview');
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Department administration</h1>
        <p className="text-slate-500">Platform health, complaint load, accounts, courses and the full audit trail.</p>
      </div>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {tab === 'Overview' && <Overview />}
      {tab === 'Users' && <Users />}
      {tab === 'Courses' && <Courses />}
      {tab === 'Audit log' && <AuditLog />}
    </div>
  );
}

function Overview() {
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: async () => (await api.get('/admin/stats')).data });
  const ov = useQuery({ queryKey: ['analytics-overview'], queryFn: async () => (await api.get('/analytics/overview')).data });

  if (stats.isLoading || ov.isLoading)
    return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>;
  if (stats.isError) return <ErrorState message={errorMessage(stats.error)} onRetry={() => stats.refetch()} />;

  const totalUsers = stats.data.users.reduce((s: number, r: any) => s + r.n, 0);
  const openAppeals = stats.data.appeals
    .filter((r: any) => ['submitted', 'under_review', 'escalated'].includes(r.status))
    .reduce((s: number, r: any) => s + r.n, 0);
  const escalated = stats.data.appeals.find((r: any) => r.status === 'escalated')?.n ?? 0;

  const kpis = [
    { label: 'Users', value: totalUsers },
    { label: 'Courses', value: ov.data?.courseCount ?? 0 },
    { label: 'Attendance rate', value: ov.data?.attendanceRate != null ? `${ov.data.attendanceRate}%` : '—' },
    { label: 'Open appeals', value: `${openAppeals}${escalated ? ` (${escalated} escalated)` : ''}` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl bg-gradient-to-br from-indigo-500 to-emerald-500 p-5 text-white shadow-lg">
            <p className="text-sm opacity-80">{k.label}</p>
            <p className="mt-2 text-2xl font-bold">{k.value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <DonutCard
          title="Complaints by category"
          data={(ov.data?.complaintsByCategory ?? []).map((r: any) => ({ ...r, category: label(r.category) }))}
          nameKey="category"
          valueKey="n"
        />
        <DonutCard
          title="Appeals by status"
          data={(ov.data?.appealsByStatus ?? []).map((r: any) => ({ ...r, status: label(r.status) }))}
          nameKey="status"
          valueKey="n"
        />
        <div className="lg:col-span-2">
          <BarChartCard title="Submissions, last 14 days" data={ov.data?.submissionsByDay ?? []} xKey="day" yKey="n" />
        </div>
      </div>
    </div>
  );
}

function Users() {
  const qc = useQueryClient();
  const users = useQuery({ queryKey: ['admin-users'], queryFn: async () => (await api.get('/admin/users')).data });
  const depts = useQuery({ queryKey: ['departments'], queryFn: async () => (await api.get('/departments')).data });
  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'lecturer', departmentId: '', staffNo: '', matricNo: '', level: '100' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  const create = useMutation({
    mutationFn: () =>
      api.post('/admin/users', {
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        role: form.role,
        departmentId: Number(form.departmentId),
        ...(form.role === 'lecturer' ? { staffNo: form.staffNo } : {}),
        ...(form.role === 'student' ? { matricNo: form.matricNo, level: Number(form.level) } : {}),
      }),
    onSuccess: () => {
      toast.success('Account created');
      setForm({ ...form, fullName: '', email: '', password: '', staffNo: '', matricNo: '' });
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not create account')),
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) => api.patch(`/admin/users/${id}`, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
    onError: (e) => toast.error(errorMessage(e, 'Could not change status')),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardTitle>Create account</CardTitle>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Role">
            <Select value={form.role} onChange={set('role')}>
              <option value="lecturer">Lecturer</option>
              <option value="invigilator">Invigilator</option>
              <option value="admin">Administrator</option>
              <option value="student">Student</option>
            </Select>
          </Field>
          <Field label="Full name"><Input required value={form.fullName} onChange={set('fullName')} /></Field>
          <Field label="Email"><Input required type="email" value={form.email} onChange={set('email')} /></Field>
          <Field label="Temporary password (min 8)"><Input required minLength={8} type="password" value={form.password} onChange={set('password')} /></Field>
          <Field label="Department">
            <Select required value={form.departmentId} onChange={set('departmentId')}>
              <option value="">Select…</option>
              {(depts.data ?? []).map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </Field>
          {form.role === 'lecturer' && <Field label="Staff number"><Input required value={form.staffNo} onChange={set('staffNo')} /></Field>}
          {form.role === 'student' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Matric number"><Input required value={form.matricNo} onChange={set('matricNo')} /></Field>
              <Field label="Level"><Input required type="number" min={100} max={700} step={100} value={form.level} onChange={set('level')} /></Field>
            </div>
          )}
          <Button type="submit" disabled={create.isPending} className="w-full justify-center">{create.isPending ? 'Creating…' : 'Create account'}</Button>
        </form>
      </Card>

      <Card className="overflow-x-auto lg:col-span-3">
        <CardTitle>All accounts</CardTitle>
        {users.isLoading && <ListSkeleton />}
        {users.isError && <ErrorState message={errorMessage(users.error)} />}
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr><th className="py-2">Name</th><th>Role</th><th>ID</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {users.data?.map((u: any) => (
              <tr key={u.id} className="border-t border-slate-200 dark:border-white/10">
                <td className="py-2">
                  <p className="font-medium">{u.full_name}</p>
                  <p className="text-xs text-slate-500">{u.email}</p>
                </td>
                <td><Badge tone="info">{u.role}</Badge></td>
                <td className="font-mono text-xs">{u.matric_no ?? u.staff_no ?? '—'}</td>
                <td><Badge tone={u.is_active ? 'success' : 'default'}>{u.is_active ? 'active' : 'disabled'}</Badge></td>
                <td className="text-right">
                  <Button size="sm" variant="outline" onClick={() => toggle.mutate({ id: u.id, isActive: !u.is_active })}>
                    {u.is_active ? 'Disable' : 'Enable'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Courses() {
  const qc = useQueryClient();
  const courses = useQuery({ queryKey: ['admin-courses'], queryFn: async () => (await api.get('/admin/courses')).data });
  const users = useQuery({ queryKey: ['admin-users'], queryFn: async () => (await api.get('/admin/users')).data });
  const lecturers = (users.data ?? []).filter((u: any) => u.role === 'lecturer');
  const [form, setForm] = useState({ code: '', title: '', creditUnits: '3', semester: '2026/2027 First Semester', lecturerId: '' });

  const create = useMutation({
    mutationFn: () =>
      api.post('/admin/courses', {
        code: form.code,
        title: form.title,
        creditUnits: Number(form.creditUnits),
        semester: form.semester,
        ...(form.lecturerId ? { lecturerId: Number(form.lecturerId) } : {}),
      }),
    onSuccess: () => {
      toast.success('Course created');
      setForm({ ...form, code: '', title: '' });
      qc.invalidateQueries({ queryKey: ['admin-courses'] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Could not create course')),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardTitle>New course</CardTitle>
        <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="space-y-3">
          <Field label="Course code"><Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="CSC401" /></Field>
          <Field label="Title"><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Units"><Input required type="number" min={1} max={6} value={form.creditUnits} onChange={(e) => setForm({ ...form, creditUnits: e.target.value })} /></Field>
            <Field label="Semester"><Input required value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} /></Field>
          </div>
          <Field label="Lecturer">
            <Select value={form.lecturerId} onChange={(e) => setForm({ ...form, lecturerId: e.target.value })}>
              <option value="">Unassigned</option>
              {lecturers.map((l: any) => <option key={l.id} value={l.id}>{l.full_name}</option>)}
            </Select>
          </Field>
          <Button type="submit" disabled={create.isPending} className="w-full justify-center">Create course</Button>
        </form>
      </Card>

      <Card className="overflow-x-auto lg:col-span-3">
        <CardTitle>Courses</CardTitle>
        {courses.isLoading && <ListSkeleton />}
        {courses.data?.length === 0 && <EmptyState title="No courses yet" />}
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr><th className="py-2">Code</th><th>Title</th><th>Lecturer</th><th>Students</th></tr>
          </thead>
          <tbody>
            {courses.data?.map((c: any) => (
              <tr key={c.id} className="border-t border-slate-200 dark:border-white/10">
                <td className="py-2 font-medium">{c.code}</td>
                <td>{c.title}</td>
                <td>{c.lecturer ?? <span className="text-slate-400">Unassigned</span>}</td>
                <td>{c.students}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function AuditLog() {
  const q = useQuery({ queryKey: ['audit'], queryFn: async () => (await api.get('/admin/audit?limit=200')).data });
  const [filter, setFilter] = useState('');
  if (q.isLoading) return <ListSkeleton rows={5} />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  const rows = (q.data ?? []).filter((a: any) =>
    JSON.stringify([a.actor, a.action, a.entity, a.detail]).toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <Card className="space-y-4 overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="mb-0">Audit trail</CardTitle>
        <Input placeholder="Filter by actor, action or entity…" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-xs" />
      </div>
      {rows.length === 0 && <EmptyState title="No matching activity" />}
      <table className="w-full text-left text-xs">
        <thead className="text-slate-500">
          <tr><th className="py-2">When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Detail</th></tr>
        </thead>
        <tbody>
          {rows.map((a: any) => (
            <tr key={a.id} className="border-t border-slate-200 align-top dark:border-white/10">
              <td className="whitespace-nowrap py-2 pr-3">{fmtDateTime(a.created_at)}</td>
              <td className="pr-3">{a.actor ?? 'anonymous'}</td>
              <td className="pr-3 font-medium">{a.action}</td>
              <td className="pr-3">{a.entity}{a.entity_id ? ` #${a.entity_id}` : ''}</td>
              <td className="max-w-xs truncate font-mono text-slate-500">{JSON.stringify(a.detail)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
