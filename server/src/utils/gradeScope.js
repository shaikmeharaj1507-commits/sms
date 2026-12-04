const VALID_GRADE_RANGES = ['1-10', '1-5', '5-10'];

const normalizeGradeRange = (range) => {
  const clean = String(range || '').trim();
  return VALID_GRADE_RANGES.includes(clean) ? clean : '1-10';
};

const getBoundsForGradeRange = (range) => {
  const normalized = normalizeGradeRange(range);
  if (normalized === '1-5') return { min: 1, max: 5, range: '1-5', label: 'Grades 1st to 5th (Primary)' };
  if (normalized === '5-10') return { min: 5, max: 10, range: '5-10', label: 'Grades 5th to 10th (Middle & High)' };
  return { min: 1, max: 10, range: '1-10', label: 'Grades 1st to 10th (Complete School)' };
};

const getAllowedGradesForRange = (range) => {
  const { min, max } = getBoundsForGradeRange(range);
  const grades = [];
  for (let g = min; g <= max; g += 1) {
    grades.push(`Grade ${g}`);
  }
  return grades;
};

const extractGradeNumber = (gradeStr = '') => {
  const str = String(gradeStr || '').trim();
  const match = str.match(/\b(\d{1,2})\b/);
  return match ? Number(match[1]) : null;
};

const isGradeWithinRange = (gradeStr, range) => {
  const num = extractGradeNumber(gradeStr);
  if (!Number.isInteger(num)) return false;
  const { min, max } = getBoundsForGradeRange(range);
  return num >= min && num <= max;
};

module.exports = {
  VALID_GRADE_RANGES,
  normalizeGradeRange,
  getBoundsForGradeRange,
  getAllowedGradesForRange,
  extractGradeNumber,
  isGradeWithinRange,
};
