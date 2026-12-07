import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const fmtDateTime = (d: string | Date) =>
  new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString(undefined, { dateStyle: 'medium' });

export const label = (s: string) => s.replace(/_/g, ' ');
