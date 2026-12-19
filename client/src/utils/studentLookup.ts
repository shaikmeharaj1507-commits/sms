import API from '../services/api';

export interface LookupStudent {
  _id: string;
  studentId?: string;
  rollNo?: string;
  name: string;
  email?: string;
  phone?: string;
  gradeClass?: string;
  section?: string;
  studentType?: string;
  parentName?: string;
  parentEmail?: string;
  hostelBlock?: string;
  hostelRoom?: string;
  bedNo?: string;
}

export const findStudentInList = (
  rollInput: string,
  students: LookupStudent[] = []
): LookupStudent | null => {
  const normalized = String(rollInput || '').trim().toLowerCase();
  if (!normalized || !Array.isArray(students) || students.length === 0) return null;
  return (
    students.find(
      (s) =>
        String(s.rollNo || '').trim().toLowerCase() === normalized ||
        String(s.studentId || '').trim().toLowerCase() === normalized
    ) || null
  );
};

export const lookupStudentByRoll = async (
  rollInput: string,
  cachedStudents: LookupStudent[] = []
): Promise<LookupStudent | null> => {
  const clean = String(rollInput || '').trim();
  if (!clean) return null;

  const localMatch = findStudentInList(clean, cachedStudents);
  if (localMatch) return localMatch;

  try {
    const res = await API.get('/students/lookup', { params: { rollNo: clean } });
    return res.data?.student || null;
  } catch {
    return null;
  }
};

export const fetchStudentDirectory = async (): Promise<LookupStudent[]> => {
  try {
    const res = await API.get('/students');
    const list = res.data?.students || res.data?.data || [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
