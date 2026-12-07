import { useQuery } from '@tanstack/react-query';
import { api, TOKEN_KEY } from './api';

export type Role = 'student' | 'lecturer' | 'invigilator' | 'admin';

export interface Me {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  department: string | null;
  matric_no?: string;
  level?: number;
  staff_no?: string;
}

export function useMe() {
  return useQuery<Me>({
    queryKey: ['me'],
    queryFn: async () => (await api.get('/auth/me')).data,
    enabled: !!localStorage.getItem(TOKEN_KEY),
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export const HOME: Record<Role, string> = {
  student: '/dashboard',
  lecturer: '/courses',
  invigilator: '/invigilator',
  admin: '/admin',
};

export interface NavItem {
  to: string;
  label: string;
  icon: string;
}

export const NAV: Record<Role, NavItem[]> = {
  student: [
    { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { to: '/records', label: 'Records', icon: 'records' },
    { to: '/assignments', label: 'Assignments', icon: 'assignments' },
    { to: '/scan', label: 'Scan QR', icon: 'scan' },
    { to: '/transcript', label: 'Transcript', icon: 'transcript' },
  ],
  lecturer: [
    { to: '/courses', label: 'My courses', icon: 'courses' },
    { to: '/reviews', label: 'Reviews', icon: 'reviews' },
  ],
  invigilator: [{ to: '/invigilator', label: 'Exam check-in', icon: 'invigilator' }],
  admin: [
    { to: '/admin', label: 'Overview', icon: 'overview' },
    { to: '/courses', label: 'Courses', icon: 'courses' },
    { to: '/reviews', label: 'Reviews', icon: 'reviews' },
  ],
};

export const ACTIVE_APPEAL = ['submitted', 'under_review', 'escalated'];
export const OPEN_COMPLAINT = ['open', 'in_progress'];
