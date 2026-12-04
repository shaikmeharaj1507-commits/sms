export type GradeRangeCode = '1-10' | '1-5' | '5-10';

export const GRADE_RANGE_OPTIONS: Array<{
  value: GradeRangeCode;
  label: string;
  shortLabel: string;
  min: number;
  max: number;
}> = [
  { value: '1-10', label: 'Grades 1st to 10th (Complete School)', shortLabel: 'Grades 1–10', min: 1, max: 10 },
  { value: '1-5', label: 'Grades 1st to 5th (Primary School)', shortLabel: 'Grades 1–5', min: 1, max: 5 },
  { value: '5-10', label: 'Grades 5th to 10th (Secondary School)', shortLabel: 'Grades 5–10', min: 5, max: 10 },
];

export const normalizeGradeRange = (range?: string): GradeRangeCode => {
  const clean = String(range || '').trim();
  if (clean === '1-5' || clean === '5-10' || clean === '1-10') return clean;
  return '1-10';
};

export const getGradeRangeMeta = (range?: string) => {
  const code = normalizeGradeRange(range);
  return GRADE_RANGE_OPTIONS.find((opt) => opt.value === code) || GRADE_RANGE_OPTIONS[0];
};

export const getAllowedGradesForRange = (range?: string): string[] => {
  const { min, max } = getGradeRangeMeta(range);
  const grades: string[] = [];
  for (let g = min; g <= max; g += 1) {
    grades.push(`Grade ${g}`);
  }
  return grades;
};

export const extractGradeNumber = (gradeStr = ''): number | null => {
  const match = String(gradeStr || '').match(/\b(\d{1,2})\b/);
  return match ? Number(match[1]) : null;
};

export const isGradeAllowedForRange = (gradeStr: string, range?: string): boolean => {
  const num = extractGradeNumber(gradeStr);
  if (num === null) return false;
  const { min, max } = getGradeRangeMeta(range);
  return num >= min && num <= max;
};
