import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Html5Qrcode } from 'html5-qrcode';
import { CheckCircle2, Camera, CameraOff } from 'lucide-react';
import { toast } from 'sonner';
import { api, errorMessage } from '@/lib/api';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const extractToken = (text: string) => {
  try {
    return new URL(text).searchParams.get('token') ?? text.trim();
  } catch {
    return text.trim();
  }
};

export default function StudentScan() {
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const [manual, setManual] = useState(params.get('token') ?? '');
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);

  const checkIn = useMutation({
    mutationFn: (token: string) => api.post('/attendance/check-in', { token }).then((r) => r.data),
    onSuccess: (d) => {
      setResult(d);
      setScanning(false);
      qc.invalidateQueries({ queryKey: ['attendance'] });
      if (d.alreadyRecorded) toast.info(`Attendance already recorded for ${d.course} today`);
      else toast.success(`Attendance recorded for ${d.course}`);
    },
    onError: (e) => {
      setResult(null);
      toast.error(errorMessage(e, 'Check-in failed'));
    },
  });

  // Opening a link that contains a token checks the student in directly.
  useEffect(() => {
    const t = params.get('token');
    if (t) checkIn.mutate(extractToken(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!scanning) return;
    const scanner = new Html5Qrcode('qr-reader');
    let done = false;
    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (text) => {
          if (done) return;
          done = true;
          setManual(extractToken(text));
          checkIn.mutate(extractToken(text));
          scanner.stop().catch(() => {});
        },
        () => {},
      )
      .catch(() => setCamError('Camera unavailable. Allow camera access, or enter the code below.'));
    return () => {
      done = true;
      scanner.stop().catch(() => {}).finally(() => {
        try {
          scanner.clear();
        } catch {
          /* already cleared */
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Scan attendance QR</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">Point your camera at the QR code your lecturer shows in class, or paste the code.</p>
      </div>

      <Card className="space-y-4">
        <div id="qr-reader" className={scanning ? 'overflow-hidden rounded-xl' : 'hidden'} />
        {!scanning ? (
          <Button onClick={() => { setCamError(null); setScanning(true); }} className="w-full justify-center">
            <Camera className="h-4 w-4" /> Open camera
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setScanning(false)} className="w-full justify-center">
            <CameraOff className="h-4 w-4" /> Close camera
          </Button>
        )}
        {camError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{camError}</p>}
      </Card>

      <Card>
        <CardTitle>Enter code manually</CardTitle>
        <form onSubmit={(e) => { e.preventDefault(); checkIn.mutate(extractToken(manual)); }} className="flex flex-col gap-3 sm:flex-row">
          <Input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Paste the QR link or code" className="font-mono" />
          <Button type="submit" disabled={!manual || checkIn.isPending}>{checkIn.isPending ? 'Checking…' : 'Check in'}</Button>
        </form>
      </Card>

      {result && (
        <Card className="flex items-center gap-4 border border-emerald-500/30">
          <CheckCircle2 className="h-10 w-10 shrink-0 text-emerald-500" />
          <div>
            <p className="font-semibold">{result.alreadyRecorded ? `Already recorded for ${result.course}` : `You are marked present for ${result.course}`}</p>
            <Badge tone="success" className="mt-1">{result.alreadyRecorded ? 'duplicate' : 'present'}</Badge>
          </div>
        </Card>
      )}
    </div>
  );
}
