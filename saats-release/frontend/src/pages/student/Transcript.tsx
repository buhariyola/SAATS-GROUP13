import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { fmtDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { ListSkeleton } from '@/components/ui/skeleton';

export default function StudentTranscript() {
  const q = useQuery({ queryKey: ['transcript'], queryFn: async () => (await api.get('/reports/transcript/me')).data });

  if (q.isLoading) return <ListSkeleton rows={4} />;
  if (q.isError) return <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />;
  const t = q.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="text-3xl font-semibold tracking-tight">Transcript</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
          <Button onClick={() => downloadFile('/reports/transcript/me.csv', `transcript-${t.profile.matric_no}.csv`)}>
            <Download className="h-4 w-4" /> CSV
          </Button>
        </div>
      </div>

      <Card className="print:bg-white print:text-black print:shadow-none print:ring-0">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-white/10">
          <div>
            <p className="text-lg font-semibold">{t.profile.full_name}</p>
            <p className="text-sm text-slate-500">{t.profile.matric_no} · Level {t.profile.level} · {t.profile.department}</p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-slate-500">GPA</p>
            <p className="text-3xl font-bold text-emerald-500">{t.gpa ?? '—'}</p>
          </div>
        </div>
        <table className="mt-4 w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr><th className="py-2">Code</th><th>Title</th><th>Units</th><th>Total</th><th>Grade</th></tr>
          </thead>
          <tbody>
            {t.courses.map((c: any) => (
              <tr key={c.courseId} className="border-t border-slate-200 dark:border-white/10">
                <td className="py-2 font-medium">{c.code}</td>
                <td>{c.title}</td>
                <td>{c.creditUnits}</td>
                <td>{c.total}</td>
                <td className="font-semibold">{c.letter}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-6 text-xs text-slate-500">Generated {fmtDate(t.generatedAt)} · Total units {t.totalUnits}</p>
      </Card>
    </div>
  );
}
