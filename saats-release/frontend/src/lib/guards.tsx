import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { TOKEN_KEY } from './api';
import { HOME, useMe, type Role } from './session';
import { ListSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';

/**
 * Only a rejected session sends the user to sign-in. A network or server error shows a retryable message
 * instead, so a temporary outage does not log people out.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { data, isLoading, isError, error, refetch } = useMe();
  const status = (error as any)?.response?.status;
  if (!localStorage.getItem(TOKEN_KEY) || status === 401 || status === 403) {
    return <Navigate to="/login" replace />;
  }
  if (isError) {
    return <ErrorState message="SAATS cannot be reached right now. Check your connection and try again." onRetry={() => refetch()} />;
  }
  if (isLoading || !data) return <div className="p-8"><ListSkeleton rows={4} /></div>;
  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { data } = useMe();
  if (!data) return null;
  if (!roles.includes(data.role)) return <Navigate to={HOME[data.role]} replace />;
  return <>{children}</>;
}

export function RoleHome() {
  const { data } = useMe();
  if (!data) return null;
  return <Navigate to={HOME[data.role]} replace />;
}
