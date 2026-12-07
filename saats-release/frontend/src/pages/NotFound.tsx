import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center text-slate-900 dark:bg-[#0b1224] dark:text-slate-100">
      <div className="max-w-md space-y-4">
        <Compass className="mx-auto h-12 w-12 text-indigo-500" />
        <p className="text-sm font-medium uppercase tracking-wider text-emerald-500">Error 404</p>
        <h1 className="text-3xl font-semibold tracking-tight">This page does not exist</h1>
        <p className="text-slate-500 dark:text-slate-400">The address may be mistyped, or the page may have moved.</p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to="/" className="rounded-lg bg-gradient-to-r from-indigo-600 to-emerald-500 px-4 py-2 text-sm font-medium text-white shadow">Go to SAATS</Link>
          <Link to="/about" className="rounded-lg ring-1 ring-slate-300 px-4 py-2 text-sm dark:ring-white/15">About SAATS</Link>
        </div>
      </div>
    </div>
  );
}
