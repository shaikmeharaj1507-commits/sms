export type MobileUserRole =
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

export type WebOnlyRole = 'SUPER_ADMIN' | 'INSTITUTION_ADMIN' | 'ADMIN';

export type UserRole = MobileUserRole | WebOnlyRole;

export const WEB_ONLY_ROLES: readonly string[] = [
  'SUPER_ADMIN',
  'INSTITUTION_ADMIN',
  'ADMIN',
];

export type StudentType = '' | 'Day Scholar' | 'Hostel';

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
  institutionId?: string;
  institution?: InstitutionBranding | null;
  phone?: string;
  studentEmail?: string;
  studentType?: StudentType;
  isActive: boolean;
  accountApprovalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt?: string;
}

export interface StudentRecord {
  _id: string;
  studentId: string;
  name: string;
  email: string;
  phone?: string;
  gradeClass: string;
  section: string;
  rollNo: string;
  parentName?: string;
  address?: string;
  studentType: StudentType;
  busRoute?: string;
  busNumber?: string;
  busStop?: string;
  hostelBlock?: string;
  hostelRoom?: string;
  attendancePercent: number | null;
  status: string;
  createdAt?: string;
}

export interface TeacherRecord {
  _id: string;
  teacherId: string;
  name: string;
  email: string;
  department?: string;
  subject?: string;
  phone?: string;
  designation?: string;
  status?: string;
}

export interface TimetableSlot {
  _id: string;
  day: string;
  periodNumber?: number;
  timeSlot: string;
  subject: string;
  gradeClass: string;
  section?: string;
  room?: string;
  roomNo?: string;
  teacherName?: string;
  teacherEmail?: string;
}

export interface AssignmentRecord {
  _id: string;
  title: string;
  subject: string;
  gradeClass?: string;
  section?: string;
  deadline?: string;
  dueDate?: string;
  description?: string;
  instructions?: string;
  totalPoints?: number;
  totalMarks?: number;
  teacherName?: string;
  createdAt?: string;
}

export interface NoticeRecord {
  _id: string;
  title: string;
  content: string;
  category?: string;
  priority?: string;
  audience?: string;
  date?: string;
  status?: string;
  createdAt?: string;
}

export interface FeeInvoiceRecord {
  _id: string;
  invoiceNumber?: string;
  studentName?: string;
  studentRoll?: string;
  studentEmail?: string;
  gradeClass?: string;
  feeStructureName?: string;
  totalAmount?: number;
  paidAmount?: number;
  dueAmount?: number;
  dueDate?: string;
  status: string;
}

export interface FeePaymentRecord {
  _id: string;
  receiptNumber?: string;
  invoiceNumber?: string;
  studentName?: string;
  studentRoll?: string;
  gradeClass?: string;
  amountPaid: number;
  paymentMode: string;
  transactionReference?: string;
  paymentDate?: string;
  collectedBy?: string;
  status: string;
  createdAt?: string;
}

export interface BookRecord {
  _id: string;
  title: string;
  author: string;
  isbn?: string;
  category?: string;
  rackLocation?: string;
  totalCopies: number;
  availableCopies: number;
}

export interface BookIssueRecord {
  _id: string;
  bookId?: { _id: string; title?: string; author?: string } | string;
  bookTitle?: string;
  studentName?: string;
  studentEmail?: string;
  issueDate?: string;
  dueDate?: string;
  returnDate?: string;
  status: string;
  fineAmount?: number;
}

export interface HostelRoomRecord {
  _id: string;
  blockName: string;
  roomNo: string;
  roomType?: string;
  capacity: number;
  occupied: number;
  wardenName?: string;
  wardenPhone?: string;
  status?: string;
}

export interface TransportRouteRecord {
  _id: string;
  routeName: string;
  vehicleNo: string;
  driver: string;
  phone: string;
  morningPickup?: string;
  eveningDrop?: string;
  stops?: string[] | string;
}

export interface LeaveRecord {
  _id: string;
  applicantName?: string;
  applicantEmail?: string;
  applicantRole?: string;
  leaveType?: string;
  startDate?: string;
  endDate?: string;
  reason: string;
  status: string;
  createdAt?: string;
}
