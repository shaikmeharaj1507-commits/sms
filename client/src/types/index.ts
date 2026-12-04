export type UserRole = 
  | 'SUPER_ADMIN'
  | 'INSTITUTION_ADMIN'
  | 'PRINCIPAL'
  | 'TEACHER'
  | 'STUDENT'
  | 'PARENT'
  | 'ACCOUNTANT'
  | 'LIBRARIAN'
  | 'WARDEN';

export interface InstitutionBranding {
  _id?: string | null;
  institutionId?: string | null;
  name: string;
  code: string;
  type?: 'SCHOOL' | 'COLLEGE';
  logo?: string;
  affiliation?: string;
  principalName?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  academicYear?: string;
  currencySymbol?: string;
  receiptFooterNote?: string;
  signatureLabel?: string;
  isActive?: boolean;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  institutionId?: string | null;
  institution?: InstitutionBranding | null;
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
  institution?: InstitutionBranding | null;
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
  website?: string;
  affiliation?: string;
  logo?: string;
  academicYear?: string;
  isActive?: boolean;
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
