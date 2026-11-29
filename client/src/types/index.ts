export type UserRole = 
  | 'SUPER_ADMIN'
  | 'INSTITUTION_ADMIN'
  | 'PRINCIPAL'
  | 'TEACHER'
  | 'STUDENT'
  | 'PARENT'
  | 'ACCOUNTANT'
  | 'LIBRARIAN'
  | 'TRANSPORT_MANAGER'
  | 'WARDEN';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  institutionId?: string;
  phone?: string;
  studentEmail?: string;
  studentType?: 'Day Scholar' | 'Hostel';
  isActive: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  user: User;
  token: string;
  refreshToken: string;
}

export interface Institution {
  _id: string;
  name: string;
  code: string;
  type: 'SCHOOL' | 'COLLEGE';
  address?: string;
  phone?: string;
  email?: string;
  logo?: string;
  academicYear?: string;
}

export interface StatItem {
  id: string;
  title: string;
  value: string | number;
  change?: string;
  isPositive?: boolean;
  icon: string;
  badgeText?: string;
}
