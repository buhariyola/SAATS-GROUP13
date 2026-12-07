import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '@/lib/api';
import { ACTIVE_APPEAL, OPEN_COMPLAINT } from '@/lib/session';
import { fmtDate, fmtDateTime } from '@/lib/utils';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton, Skeleton } from '@/components/ui/skeleton';
import { BarChartCard } from '@/components/charts';

const sumFor = (rows: any[], statuses: string[]) =>
  rows.filter((r: any) => statuses.includes(r.status)).reduce((s: number, r: any) => s + r.n, 0);

export default function StudentDashboard() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: async () => (await api.get('/dashboard/student')).data });
  const read = useMutation({
    mutationFn: (id: number) => api.post(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  });

  if (q.isLoading)
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-2/3" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>
        <ListSkeleton rows={3} />
      </div>
    );
  if (q.isError) return <ErrorState message={errorMessage(q.error, 'Could not load your dashboard')} onRetry={() => q.refetch()} />;
  const d = q.data;

  const stats = [
    { label: 'GPA', value: d.gpa ?? '—', cls: 'from-indigo-500 to-indigo-700' },
    { label: 'Attendance', value: d.attendancePct != null ? `${d.attendancePct}%` : '—', cls: 'from-emerald-500 to-teal-600' },
    { label: 'Active appeals', value: sumFor(d.appeals, ACTIVE_APPEAL), cls: 'from-amber-500 to-orange-600' },
    { label: 'Open complaints', value: sumFor(d.complaints, OPEN_COMPLAINT), cls: 'from-rose-500 to-pink-600' },
  ];
  const chart = d.courses.map((c: any) => ({ course: c.code, total: c.total }));

  return (
    <div className="space-y-8">
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-semibold tracking-tight">Your academic record, in one place</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">Every score, attendance mark, appeal and complaint is recorded and time-stamped.</p>
      </motion.section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className={`rounded-2xl bg-gradient-to-br ${s.cls} p-5 text-white shadow-lg`}
          >
            <p className="text-sm opacity-80">{s.label}</p>
            <p className="mt-2 text-3xl font-bold">{s.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <BarChartCard title="Weighted totals by course" data={chart} xKey="course" yKey="total" />
        </div>
        <Card>
          <CardTitle>Upcoming deadlines</CardTitle>
          {d.upcomingAssignments.length === 0 ? (
            <EmptyState title="Nothing due" description="Deadlines from your courses appear here." />
          ) : (
            <ul className="space-y-3 text-sm">
              {d.upcomingAssignments.map((a: any) => (
                <li key={a.id} className="flex items-start justify-between gap-2">
                  <span>{a.title} <span className="text-slate-500">({a.code})</span></span>
                  <span className="whitespace-nowrap text-xs text-slate-500">{fmtDate(a.due_at)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/assignments" className="mt-4 inline-block text-sm text-indigo-600 underline dark:text-indigo-300">Submit an assignment</Link>
        </Card>
      </div>

      <Card>
        <CardTitle>Courses</CardTitle>
        {d.courses.length === 0 ? (
          <EmptyState title="No courses yet" description="Your enrolments will appear here once the department adds you." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {d.courses.map((c: any) => (
              <div key={c.courseId} className="flex items-center justify-between rounded-xl bg-white/60 p-4 dark:bg-white/5">
                <div>
                  <p className="font-medium">{c.code} <span className="font-normal text-slate-500">· {c.title}</span></p>
                  <p className="text-xs text-slate-500">{c.creditUnits} units · {c.components.length}/4 components recorded</p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold text-emerald-500">{c.letter}</p>
                  <p className="text-xs text-slate-500">{c.total} / 100</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>Notifications</CardTitle>
        {d.notifications.length === 0 ? (
          <EmptyState title="No notifications yet" />
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-white/10">
            {d.notifications.map((n: any) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className={n.read ? 'text-slate-500' : 'font-medium'}>{n.message}</p>
                  <p className="text-xs text-slate-500">{fmtDateTime(n.created_at)}</p>
                </div>
                {!n.read && (
                  <Button size="sm" variant="outline" onClick={() => read.mutate(n.id)}>Mark read</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
