import React, { useState, useEffect, useRef } from 'react';
import { PillButton } from '../ui/PillButton';
import { Badge } from '../ui/Badge';
import {
  Check,
  Download,
  Edit3,
  Loader2,
  Save,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import API from '../../services/api';
import { lookupStudentByRoll } from '../../utils/studentLookup';

export const FIFTY_ROW_CAPACITY = 50;

export interface SheetRow {
  index: number;
  resultId: string | null;
  rollNo: string;
  studentName: string;
  studentEmail: string;
  gradeClass: string;
  examTerm: string;
  math: string;
  science: string;
  english: string;
  social: string;
  cs: string;
  isEditing: boolean;
  isDirty: boolean;
  saving: boolean;
  rowError: string | null;
  lookupNote: string | null;
}

interface ClassMarksheetGridProps {
  selectedClassKey: string;
  defaultExamTerm: string;
  examTerms: string[];
  classStudents: any[];
  allStudents: any[];
  existingResults: any[];
  onSaved: (message: string) => void;
  onError: (message: string) => void;
  onDownloadPdf: (row: any) => void;
  onDeleteResult: (id: string) => void;
}

const matchesClassKey = (itemGrade = '', itemSection = '', targetKey = '') => {
  const t = targetKey.trim().toLowerCase();
  if (!t) return true;
  const g = String(itemGrade || '').trim().toLowerCase();
  const s = String(itemSection || '').trim().toLowerCase();
  const combined = s && !g.endsWith(`-${s}`) ? `${g}-${s}` : g;
  return combined === t || g === t || t.startsWith(`${g}-`);
};

export const computeRowSummary = (row: Pick<SheetRow, 'math' | 'science' | 'english' | 'social' | 'cs'>) => {
  const math = Number(row.math) || 0;
  const science = Number(row.science) || 0;
  const english = Number(row.english) || 0;
  const social = Number(row.social) || 0;
  const cs = Number(row.cs) || 0;
  const total = math + science + english + social + cs;
  const max = 500;
  const percentage = Number(((total / max) * 100).toFixed(1));
  const grade =
    percentage >= 90
      ? 'A+'
      : percentage >= 80
        ? 'A'
        : percentage >= 70
          ? 'B'
          : percentage >= 60
            ? 'C'
            : percentage >= 40
              ? 'D'
              : 'F';
  const status =
    percentage >= 75 ? 'Distinction' : percentage >= 40 ? 'Pass' : 'Fail';
  return { total, max, percentage, grade, status };
};

export const ClassMarksheetGrid: React.FC<ClassMarksheetGridProps> = ({
  selectedClassKey,
  defaultExamTerm,
  examTerms,
  classStudents,
  allStudents,
  existingResults,
  onSaved,
  onError,
  onDownloadPdf,
  onDeleteResult,
}) => {
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [batchSaving, setBatchSaving] = useState(false);
  const rollInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const markInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const prevSelectionRef = useRef<string>('');

  // Build 50-row grid when class or term changes; preserve dirty/editing rows on background refresh
  useEffect(() => {
    const selectionSignature = `${selectedClassKey}::${defaultExamTerm}`;
    const selectionChanged = prevSelectionRef.current !== selectionSignature;
    prevSelectionRef.current = selectionSignature;

    const classSaved = existingResults.filter((r) =>
      matchesClassKey(r.gradeClass, r.section, selectedClassKey)
    );
    const termFiltered = defaultExamTerm
      ? classSaved.filter(
          (r) => String(r.examTerm || '').trim().toLowerCase() === defaultExamTerm.trim().toLowerCase()
        )
      : classSaved;

    if (!selectionChanged && rows.length === FIFTY_ROW_CAPACITY) {
      // Refresh non-dirty rows cleanly while keeping in-progress edits intact
      setRows((prev) =>
        prev.map((row) => {
          if (row.isDirty || row.isEditing) return row;
          const fresh = termFiltered.find(
            (r) =>
              (row.resultId && r._id === row.resultId) ||
              (row.rollNo && String(r.rollNo || '').trim().toLowerCase() === row.rollNo.trim().toLowerCase())
          );
          if (!fresh) return row;
          return {
            ...row,
            resultId: fresh._id,
            math: String(fresh.marks?.math ?? 0),
            science: String(fresh.marks?.science ?? 0),
            english: String(fresh.marks?.english ?? 0),
            social: String(fresh.marks?.social ?? 0),
            cs: String(fresh.marks?.cs ?? 0),
            lookupNote: 'Saved',
          };
        })
      );
      return;
    }

    const usedRolls = new Set<string>();
    const nextRows: SheetRow[] = [];

    // 1. Saved marksheets first (locked initially, unlocked via Edit button)
    for (const r of termFiltered.slice(0, FIFTY_ROW_CAPACITY)) {
      const roll = String(r.rollNo || '').trim();
      if (roll) usedRolls.add(roll.toLowerCase());
      const cls =
        r.section && r.gradeClass && !String(r.gradeClass).includes(r.section)
          ? `${r.gradeClass}-${r.section}`
          : r.gradeClass || selectedClassKey;

      nextRows.push({
        index: nextRows.length + 1,
        resultId: r._id,
        rollNo: roll,
        studentName: r.studentName || '',
        studentEmail: r.studentEmail || '',
        gradeClass: cls,
        examTerm: r.examTerm || defaultExamTerm || 'Mid-Term Examinations 2026',
        math: String(r.marks?.math ?? 0),
        science: String(r.marks?.science ?? 0),
        english: String(r.marks?.english ?? 0),
        social: String(r.marks?.social ?? 0),
        cs: String(r.marks?.cs ?? 0),
        isEditing: false,
        isDirty: false,
        saving: false,
        rowError: null,
        lookupNote: 'Saved',
      });
    }

    // 2. Remaining enrolled students in this class
    for (const stu of classStudents) {
      if (nextRows.length >= FIFTY_ROW_CAPACITY) break;
      const roll = String(stu.rollNo || stu.studentId || '').trim();
      if (roll && usedRolls.has(roll.toLowerCase())) continue;
      if (roll) usedRolls.add(roll.toLowerCase());
      const cls =
        stu.section && stu.gradeClass && !String(stu.gradeClass).includes(stu.section)
          ? `${stu.gradeClass}-${stu.section}`
          : stu.gradeClass || selectedClassKey;

      nextRows.push({
        index: nextRows.length + 1,
        resultId: null,
        rollNo: roll,
        studentName: stu.name || '',
        studentEmail: stu.email || '',
        gradeClass: cls,
        examTerm: defaultExamTerm || 'Mid-Term Examinations 2026',
        math: '',
        science: '',
        english: '',
        social: '',
        cs: '',
        isEditing: true,
        isDirty: false,
        saving: false,
        rowError: null,
        lookupNote: roll ? 'Enrolled' : null,
      });
    }

    // 3. Pad up to 50 rows total for manual roll entry
    while (nextRows.length < FIFTY_ROW_CAPACITY) {
      nextRows.push({
        index: nextRows.length + 1,
        resultId: null,
        rollNo: '',
        studentName: '',
        studentEmail: '',
        gradeClass: selectedClassKey,
        examTerm: defaultExamTerm || 'Mid-Term Examinations 2026',
        math: '',
        science: '',
        english: '',
        social: '',
        cs: '',
        isEditing: true,
        isDirty: false,
        saving: false,
        rowError: null,
        lookupNote: null,
      });
    }

    setRows(nextRows);
  }, [selectedClassKey, defaultExamTerm, classStudents, existingResults]);

  const updateRow = (idx: number, patch: Partial<SheetRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleRowRollChange = async (idx: number, rawVal: string) => {
    updateRow(idx, {
      rollNo: rawVal,
      isDirty: true,
      rowError: null,
      lookupNote: rawVal.trim() ? 'Searching...' : null,
    });

    const trimmed = rawVal.trim();
    if (!trimmed) {
      updateRow(idx, {
        studentName: '',
        studentEmail: '',
        lookupNote: null,
        resultId: null,
      });
      return;
    }

    const matched = await lookupStudentByRoll(trimmed, allStudents);
    if (!matched) {
      setRows((prev) =>
        prev.map((r, i) =>
          i === idx && r.rollNo.trim() === trimmed ? { ...r, lookupNote: 'Roll not matched yet' } : r
        )
      );
      return;
    }

    const formattedClass =
      matched.section && matched.gradeClass && !String(matched.gradeClass).includes(matched.section)
        ? `${matched.gradeClass}-${matched.section}`
        : matched.gradeClass || selectedClassKey;

    const canonicalRoll = String(matched.rollNo || matched.studentId || rawVal).trim();

    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx || r.rollNo.trim() !== trimmed) return r;
        const currentRowTerm = (r.examTerm || defaultExamTerm || '').trim().toLowerCase();
        const savedMatch = existingResults.find(
          (res) =>
            String(res.rollNo || '').trim().toLowerCase() === canonicalRoll.toLowerCase() &&
            (!currentRowTerm || String(res.examTerm || '').trim().toLowerCase() === currentRowTerm)
        );
        return {
          ...r,
          studentName: matched.name || r.studentName,
          studentEmail: matched.email || '',
          gradeClass: formattedClass,
          resultId: savedMatch?._id || r.resultId,
          math: savedMatch ? String(savedMatch.marks?.math ?? 0) : r.math,
          science: savedMatch ? String(savedMatch.marks?.science ?? 0) : r.science,
          english: savedMatch ? String(savedMatch.marks?.english ?? 0) : r.english,
          social: savedMatch ? String(savedMatch.marks?.social ?? 0) : r.social,
          cs: savedMatch ? String(savedMatch.marks?.cs ?? 0) : r.cs,
          lookupNote: `Matched: ${formattedClass}`,
          rowError: null,
          isDirty: true,
        };
      })
    );
  };

  const validateAndSaveRow = async (idx: number, silent = false): Promise<boolean> => {
    const row = rows[idx];
    if (!row) return false;

    const cleanRoll = row.rollNo.trim();
    const cleanName = row.studentName.trim();
    const cleanTerm = row.examTerm.trim() || defaultExamTerm.trim();

    if (!cleanRoll || !cleanName) {
      updateRow(idx, { rowError: 'Roll No & Name required' });
      if (!silent) onError(`Row #${row.index}: Roll Number and Student Name are required.`);
      return false;
    }
    if (!cleanTerm) {
      updateRow(idx, { rowError: 'Exam term required' });
      if (!silent) onError(`Row #${row.index}: Examination term is required.`);
      return false;
    }

    const marksPayload = {
      math: Math.min(100, Math.max(0, Number(row.math) || 0)),
      science: Math.min(100, Math.max(0, Number(row.science) || 0)),
      english: Math.min(100, Math.max(0, Number(row.english) || 0)),
      social: Math.min(100, Math.max(0, Number(row.social) || 0)),
      cs: Math.min(100, Math.max(0, Number(row.cs) || 0)),
    };

    updateRow(idx, { saving: true, rowError: null });
    try {
      const payload = {
        examTerm: cleanTerm,
        rollNo: cleanRoll,
        studentName: cleanName,
        studentEmail: row.studentEmail,
        gradeClass: row.gradeClass || selectedClassKey,
        marks: marksPayload,
      };

      const res = row.resultId
        ? await API.put(`/exams/results/${row.resultId}`, payload)
        : await API.post('/exams/results', payload);

      const savedDoc = res.data?.data;
      updateRow(idx, {
        saving: false,
        isEditing: false,
        isDirty: false,
        resultId: savedDoc?._id || row.resultId,
        rollNo: savedDoc?.rollNo || cleanRoll,
        studentName: savedDoc?.studentName || cleanName,
        math: String(marksPayload.math),
        science: String(marksPayload.science),
        english: String(marksPayload.english),
        social: String(marksPayload.social),
        cs: String(marksPayload.cs),
        lookupNote: 'Saved',
        rowError: null,
      });

      if (!silent) {
        onSaved(`Saved marksheet for ${cleanName} (Roll ${cleanRoll}).`);
      }
      return true;
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Save failed';
      updateRow(idx, { saving: false, rowError: msg });
      if (!silent) onError(`Row #${row.index}: ${msg}`);
      return false;
    }
  };

  const handleSaveAllDirty = async () => {
    const targetIndices = rows
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => {
        if (!r.rollNo.trim() || !r.studentName.trim()) return false;
        const hasMark = [r.math, r.science, r.english, r.social, r.cs].some((m) => String(m).trim() !== '');
        return (r.isDirty || !r.resultId) && hasMark;
      })
      .map(({ i }) => i);

    if (targetIndices.length === 0) {
      onError('Enter marks for at least one student row before batch saving.');
      return;
    }

    setBatchSaving(true);
    let okCount = 0;
    for (const i of targetIndices) {
      const ok = await validateAndSaveRow(i, true);
      if (ok) okCount++;
    }
    setBatchSaving(false);

    if (okCount > 0) {
      onSaved(`Saved ${okCount} student marksheet(s) for ${selectedClassKey}.`);
    } else {
      onError('Could not save entered rows. Check highlighted row errors.');
    }
  };

  const handleEditRowClick = (idx: number) => {
    const row = rows[idx];
    if (!row) return;
    updateRow(idx, { isEditing: true, rowError: null });
    setTimeout(() => {
      if (!row.rollNo.trim()) {
        rollInputRefs.current[idx]?.focus();
      } else {
        markInputRefs.current[idx]?.focus();
      }
    }, 30);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs">
        <div>
          <span className="font-black text-slate-900">
            50-Student Exam Result Sheet — {selectedClassKey}
          </span>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Enter a Roll Number in any row to auto-fill student details, enter subject marks, or click Edit on any row to modify and store.
          </p>
        </div>
        <PillButton
          type="button"
          variant="green"
          size="sm"
          disabled={batchSaving}
          icon={batchSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          onClick={() => void handleSaveAllDirty()}
        >
          {batchSaving ? 'Saving All...' : 'Save All Entered Rows'}
        </PillButton>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
            <tr>
              <th className="px-3 py-3 text-center w-10">#</th>
              <th className="px-3 py-3 min-w-[130px]">Roll No</th>
              <th className="px-3 py-3 min-w-[165px]">Student Name</th>
              <th className="px-3 py-3 min-w-[175px]">Exam</th>
              <th className="px-2 py-3 text-center w-16">Math</th>
              <th className="px-2 py-3 text-center w-16">Sci</th>
              <th className="px-2 py-3 text-center w-16">Eng</th>
              <th className="px-2 py-3 text-center w-16">Soc</th>
              <th className="px-2 py-3 text-center w-16">CS</th>
              <th className="px-3 py-3 text-center min-w-[135px]">Result</th>
              <th className="px-3 py-3 text-right min-w-[165px]">Actions (Edit / Save)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, idx) => {
              const summary = computeRowSummary(row);
              const hasAnyMark = [row.math, row.science, row.english, row.social, row.cs].some(
                (m) => String(m).trim() !== ''
              );

              return (
                <tr
                  key={row.resultId || `slot-${row.index}`}
                  className={`${
                    row.rowError
                      ? 'bg-rose-50/60'
                      : row.resultId && !row.isEditing
                        ? 'bg-emerald-50/25 hover:bg-slate-50'
                        : 'hover:bg-slate-50/70'
                  }`}
                >
                  <td className="px-3 py-2 text-center font-mono font-bold text-slate-400">
                    {row.index}
                  </td>

                  {/* Roll Number */}
                  <td className="px-2 py-2">
                    {row.isEditing ? (
                      <div>
                        <input
                          ref={(el) => { rollInputRefs.current[idx] = el; }}
                          type="text"
                          placeholder="Enter Roll No"
                          value={row.rollNo}
                          onChange={(e) => void handleRowRollChange(idx, e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono font-bold text-slate-800 bg-white focus:outline-none focus:border-emerald-500"
                        />
                        {row.lookupNote && (
                          <span
                            className={`block text-[10px] font-semibold mt-0.5 ${
                              row.lookupNote.startsWith('Matched')
                                ? 'text-emerald-700'
                                : row.lookupNote.includes('not matched')
                                  ? 'text-amber-600'
                                  : 'text-slate-400'
                            }`}
                          >
                            {row.lookupNote}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="font-mono font-bold text-slate-800">{row.rollNo}</span>
                    )}
                  </td>

                  {/* Student Name */}
                  <td className="px-2 py-2">
                    {row.isEditing ? (
                      <input
                        type="text"
                        placeholder="Auto-fills from Roll No"
                        value={row.studentName}
                        onChange={(e) => updateRow(idx, { studentName: e.target.value, isDirty: true })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-900 bg-white focus:outline-none focus:border-emerald-500"
                      />
                    ) : (
                      <div>
                        <span className="font-bold text-slate-900">{row.studentName}</span>
                        <span className="block text-[10px] text-slate-500">{row.gradeClass}</span>
                      </div>
                    )}
                  </td>

                  {/* Exam Term */}
                  <td className="px-2 py-2">
                    {row.isEditing ? (
                      <input
                        type="text"
                        list="sheet-exam-terms"
                        placeholder="Exam Name"
                        value={row.examTerm}
                        onChange={(e) => updateRow(idx, { examTerm: e.target.value, isDirty: true })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold focus:outline-none focus:border-emerald-500"
                      />
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-700">{row.examTerm}</span>
                    )}
                  </td>

                  {/* 5 Subject Mark Inputs */}
                  {(['math', 'science', 'english', 'social', 'cs'] as const).map((subjKey, sIdx) => (
                    <td key={subjKey} className="px-1 py-2 text-center">
                      {row.isEditing ? (
                        <input
                          ref={sIdx === 0 ? (el) => { markInputRefs.current[idx] = el; } : undefined}
                          type="number"
                          min={0}
                          max={100}
                          placeholder="0"
                          value={row[subjKey]}
                          onChange={(e) =>
                            updateRow(idx, { [subjKey]: e.target.value, isDirty: true, rowError: null } as any)
                          }
                          className="w-14 px-1.5 py-1.5 rounded-lg border border-slate-200 text-center font-bold text-slate-800 bg-white focus:outline-none focus:border-emerald-500"
                        />
                      ) : (
                        <span className="font-bold text-slate-800">{row[subjKey] || 0}</span>
                      )}
                    </td>
                  ))}

                  {/* Computed Result Summary */}
                  <td className="px-2 py-2 text-center">
                    {hasAnyMark ? (
                      <div className="space-y-0.5">
                        <span className="font-black text-slate-900 block">
                          {summary.total}/500 ({summary.percentage}%)
                        </span>
                        <Badge
                          variant={
                            summary.grade === 'A+' || summary.grade === 'A'
                              ? 'green'
                              : summary.grade === 'F'
                                ? 'red'
                                : 'amber'
                          }
                          size="sm"
                        >
                          {summary.grade} · {summary.status}
                        </Badge>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">—</span>
                    )}
                  </td>

                  {/* Actions: Edit + Save + PDF/Delete */}
                  <td className="px-3 py-2 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditRowClick(idx)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                          row.isEditing
                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                        title="Edit this student row"
                      >
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>

                      <button
                        type="button"
                        disabled={row.saving}
                        onClick={() => void validateAndSaveRow(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 transition-colors"
                        title="Save row marks to database"
                      >
                        {row.saving ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : row.resultId && !row.isDirty && !row.isEditing ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Save className="w-3 h-3" />
                        )}
                        Save
                      </button>

                      {row.resultId && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const found = existingResults.find((er) => er._id === row.resultId);
                              if (found) onDownloadPdf(found);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            title="Download Report Card PDF"
                          >
                            <Download className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteResult(row.resultId!)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Saved Marksheet"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                    {row.rowError && (
                      <p className="text-[10px] font-bold text-rose-600 mt-1 flex items-center justify-end gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" /> {row.rowError}
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <datalist id="sheet-exam-terms">
        {examTerms.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
    </div>
  );
};
