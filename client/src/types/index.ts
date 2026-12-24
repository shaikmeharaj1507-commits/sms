export type UserRole = 
  | 'SUPER_ADMIN'
  | 'INSTITUTION_ADMIN'
  | 'PRINCIPAL'
  | 'TEACHER'
  | 'STUDENT'
  | 'PARENT'
  | 'ACCOUNTANT'
  | 'LIBRARIAN'
  | 'WARDEN'
  | 'TRANSPORT_MANAGER'
  | 'EXAM_CONTROLLER'
  | 'RECEPTIONIST'
  | 'NURSE'
  | 'SECURITY';

export interface InstitutionEntitlements {
  planCode: string;
  planName: string;
  baseStudentLimit: number;
  extraStudentQuota: number;
  customStudentLimit?: number | null;
  studentLimit: number;
  baseStaffLimit: number;
  extraStaffQuota: number;
  customStaffLimit?: number | null;
  staffLimit: number;
  planFeatures: string[];
  unlockedFeatures: string[];
  enabledFeatures: string[];
}

export interface InstitutionBranding {
  _id?: string | null;
  institutionId?: string | null;
  name: string;
  code: string;
  type?: 'SCHOOL' | 'COLLEGE';
  gradeRange?: '1-10' | '1-5' | '5-10';
  logo?: string;
  campusImage?: string;
  campusImageMeta?: {
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
    width?: number;
    height?: number;
    uploadedAt?: string;
    uploadedBy?: string;
  } | null;
  affiliation?: string;
  principalName?: string;
  principalEmail?: string;
  principalPhone?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  establishedYear?: string;
  about?: string;
  phone?: string;
  email?: string;
  website?: string;
  academicYear?: string;
  currencySymbol?: string;
  receiptFooterNote?: string;
  signatureLabel?: string;
  isActive?: boolean;
  entitlements?: InstitutionEntitlements | null;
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
  accountApprovalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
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
