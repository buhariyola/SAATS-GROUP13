import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { fmtDateTime } from '@/lib/utils';
import { Card, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ListSkeleton } from '@/components/ui/skeleton';

export default function Invigilator() {
  const qc = useQueryClient();
  const [courseId, setCourseId] = useState('');
  const [search, setSearch] = useState('');

  const courses = useQuery({ queryKey: ['courses'], queryFn: async () => (await api.get('/courses')).data });
  const active = courseId || String(courses.data?.[0]?.id ?? '');

  const roster = useQuery({
    queryKey: ['exam-roster', active],
    enabled: !!active,
    queryFn: async () => (await api.get(`/courses/${active}/students`)).data,
  });
  const checkins = useQuery({
    queryKey: ['exam-checkins', active],
    enabled: !!active,
    queryFn: async () => (await api.get(`/exam-attendance?courseId=${active}`)).data,
  });

  const checkIn = useMutation({
    mutationFn: (studentId: number) => api.post('/exam-attendance', { courseId: Number(active), studentId }),
    onSuccess: () => {
      toast.success('Student verified for the exam');
      qc.invalidateQueries({ queryKey: ['exam-roster', active] });
      qc.invalidateQueries({ queryKey: ['exam-checkins', active] });
    },
    onError: (e) => toast.error(errorMessage(e, 'Check-in failed')),
  });

  if (courses.isLoading) return <ListSkeleton rows={3} />;
  if (courses.isError) return <ErrorState message={errorMessage(courses.error)} onRetry={() => courses.refetch()} />;
  if (!courses.data?.length) return <EmptyState title="No courses found" />;

  const students = (roster.data ?? []).filter((s: any) =>
    `${s.matric_no} ${s.full_name}`.toLowerCase().includes(search.toLowerCase()),
  );
  const checked = (roster.data ?? []).filter((s: any) => s.exam_checked).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-semibold tracking-tight"><UserCheck className="h-7 w-7 text-emerald-500" /> Exam check-in</h1>
          <p className="text-slate-500">Verify each student's identity at the hall door. Every check-in is audited.</p>
        </div>
        <Button variant="outline" onClick={() => downloadFile(`/exam-attendance/export?courseId=${active}`, `exam-attendance-${active}.csv`)}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Course">
          <Select value={active} onChange={(e) => setCourseId(e.target.value)}>
            {courses.data.map((c: any) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
          </Select>
        </Field>
        <Field label="Search by matric or name">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="UG22CSC…" />
        </Field>
        <Card className="flex flex-col justify-center">
          <p className="text-xs uppercase tracking-wider text-slate-500">Verified</p>
          <p className="text-2xl font-bold">{checked} / {roster.data?.length ?? 0}</p>
        </Card>
      </div>

      <Card>
        <CardTitle>Enrolled students</CardTitle>
        {roster.isLoading && <ListSkeleton />}
        {roster.isError && <ErrorState message={errorMessage(roster.error)} />}
        {roster.data?.length === 0 && <EmptyState title="No students enrolled in this course" />}
        <ul className="divide-y divide-slate-200 dark:divide-white/10">
          {students.map((s: any) => (
            <li key={s.student_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{s.full_name}</p>
                <p className="font-mono text-xs text-slate-500">{s.matric_no} · Level {s.level}</p>
              </div>
              {s.exam_checked ? (
                <Badge tone="success">Verified</Badge>
              ) : (
                <Button size="sm" disabled={checkIn.isPending} onClick={() => checkIn.mutate(s.student_id)}>Verify & check in</Button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardTitle>Recent check-ins</CardTitle>
        {checkins.data?.length === 0 && <p className="text-sm text-slate-500">No one has been verified yet.</p>}
        <ul className="divide-y divide-slate-200 text-sm dark:divide-white/10">
          {checkins.data?.slice(0, 15).map((c: any) => (
            <li key={c.id} className="flex justify-between py-2">
              <span>{c.full_name} <span className="font-mono text-xs text-slate-500">{c.matric_no}</span></span>
              <span className="text-xs text-slate-500">{fmtDateTime(c.checked_in_at)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
