import type { UserRole } from '../types';

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN')}`;
}

export function formatDate(value?: string | Date | null): string {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRoleLabel(role?: UserRole | string): string {
  if (!role) return 'User';
  return role
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}

export function getStatusTone(status?: string): 'green' | 'blue' | 'amber' | 'rose' | 'slate' {
  const s = String(status || '').toUpperCase();
  if (
    ['ACTIVE', 'PAID', 'COMPLETED', 'APPROVED', 'PRESENT', 'RESOLVED', 'RETURNED', 'OFFER_ACCEPTED', 'HEALTHY'].includes(s)
  ) {
    return 'green';
  }
  if (['IN_PROGRESS', 'SUBMITTED', 'ISSUED', 'UNDER_REVIEW', 'LATE', 'INFO', 'IN_CAMPUS'].includes(s)) {
    return 'blue';
  }
  if (['PENDING', 'PENDING_APPROVAL', 'PARTIAL', 'OPEN', 'REQUESTED', 'WARNING'].includes(s)) {
    return 'amber';
  }
  if (['REJECTED', 'OVERDUE', 'ABSENT', 'CANCELLED', 'VOIDED', 'CRITICAL', 'SUSPENDED', 'UNPAID'].includes(s)) {
    return 'rose';
  }
  return 'slate';
}

export function getTodayName(): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const name = days[new Date().getDay()];
  return name === 'Sunday' ? 'Monday' : name;
}
