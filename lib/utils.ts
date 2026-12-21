import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not set';
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date);
}

export function shortId(value: string): string {
  return value.length > 10 ? `${value.slice(0, 6)}…${value.slice(-3)}` : value;
}
