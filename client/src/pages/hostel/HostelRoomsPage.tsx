import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { Badge } from '../../components/ui/Badge';
import { PillButton } from '../../components/ui/PillButton';
import {
  Home,
  Search,
  Plus,
  Trash2,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Save,
  ArrowLeft,
  ArrowRight,
  Users,
  FileDown,
  Building2,
  Columns3,
  Check,
  Loader2,
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { exportInstitutionTablePdf } from '../../utils/exportUtils';

const DEFAULT_HEADERS = {
  studentName: 'Name',
  gradeClass: 'Class',
  studentRoll: 'Roll No',
  guardianName: 'Parent Name',
  guardianPhone: 'Parent Phone Number',
};

type BuiltinColumnKey = keyof typeof DEFAULT_HEADERS;

export const HostelRoomsPage: React.FC = () => {
  const { user } = useAuth();
  const isInstitutionManager = ['INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');

  const [blocks, setBlocks] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [wardens, setWardens] = useState<Array<{ _id: string; name: string; email: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Drill-down navigation: '' (All Blocks) -> Block Name -> Room ID
  const [selectedBlock, setSelectedBlock] = useState<string>('');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [blockSearch, setBlockSearch] = useState('');
  const [roomSearch, setRoomSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');

  // Add / Edit Block Modal
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [editingBlock, setEditingBlock] = useState<any | null>(null);
  const [blockForm, setBlockForm] = useState({ name: '', description: '' });
  const [submittingBlock, setSubmittingBlock] = useState(false);

  // Add Room Modal
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [submittingRoom, setSubmittingRoom] = useState(false);
  const [roomForm, setRoomForm] = useState({
    blockName: '',
    roomNo: '',
    floor: '1st Floor',
    capacity: 0,
    wardenEmail: '',
    wardenName: '',
  });

  // Add Student to Room Modal
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [submittingStudent, setSubmittingStudent] = useState(false);
  const [lookingUpRoll, setLookingUpRoll] = useState(false);
  const [studentForm, setStudentForm] = useState({
    studentRoll: '',
    studentName: '',
    gradeClass: '',
    guardianName: '',
    guardianPhone: '',
    customFields: {} as Record<string, string>,
  });

  // Inline Row Editing
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [rowEditForm, setRowEditForm] = useState({
    studentName: '',
    gradeClass: '',
    studentRoll: '',
    guardianName: '',
    guardianPhone: '',
    customFields: {} as Record<string, string>,
  });
  const [savingRow, setSavingRow] = useState(false);

  // Inline Column Header Editing + Add Column
  const [editingCol, setEditingCol] = useState<{ kind: 'builtin' | 'extra'; key: string; currentLabel: string } | null>(null);
  const [colLabelDraft, setColLabelDraft] = useState('');
  const [showAddColumnModal, setShowAddColumnModal] = useState(false);
  const [newColumnName, setNewColumnName] = useState('');
  const [savingColumns, setSavingColumns] = useState(false);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  }, []);

  const fetchAllData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [blocksRes, roomsRes] = await Promise.allSettled([
        API.get('/hostel/blocks'),
        API.get('/hostel/rooms'),
      ]);
      if (blocksRes.status === 'fulfilled') {
        setBlocks(blocksRes.value.data?.blocks || blocksRes.value.data?.data || []);
      }
      if (roomsRes.status === 'fulfilled') {
        setRooms(roomsRes.value.data?.rooms || roomsRes.value.data?.data || []);
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to load hostel blocks and rooms.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchAllData();
    if (isInstitutionManager) {
      API.get('/admin/users', { params: { role: 'WARDEN' } })
        .then((res) => setWardens((res.data?.data || []).filter((item: any) => item.isActive !== false)))
        .catch(() => setWardens([]));
    }
  }, [fetchAllData, isInstitutionManager]);

  useRealtimeSync(['hostel_updated', 'student_updated'], () => {
    void fetchAllData(true);
  });

  // Merge blocks from API + any block names attached to rooms
  const availableBlocks = useMemo(() => {
    const map = new Map<
      string,
      { _id: string | null; name: string; description: string; roomCount: number; studentCount: number }
    >();
    blocks.forEach((b) => {
      const clean = String(b.name || '').trim();
      if (!clean) return;
      map.set(clean.toLowerCase(), {
        _id: b._id || null,
        name: clean,
        description: b.description || '',
        roomCount: 0,
        studentCount: 0,
      });
    });
    rooms.forEach((rm) => {
      const clean = String(rm.blockName || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { _id: null, name: clean, description: '', roomCount: 0, studentCount: 0 });
      }
      const entry = map.get(key)!;
      entry.roomCount += 1;
      entry.studentCount += (rm.occupants || []).length;
    });
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    );
  }, [blocks, rooms]);

  const roomsInSelectedBlock = useMemo(() => {
    if (!selectedBlock) return [];
    const q = roomSearch.trim().toLowerCase();
    return rooms
      .filter((rm) => String(rm.blockName || '').trim().toLowerCase() === selectedBlock.toLowerCase())
      .filter((rm) => !q || String(rm.roomNo || '').toLowerCase().includes(q) || String(rm.floor || '').toLowerCase().includes(q))
      .sort((a, b) => String(a.roomNo || '').localeCompare(String(b.roomNo || ''), undefined, { numeric: true }));
  }, [rooms, selectedBlock, roomSearch]);

  const selectedRoom = useMemo(
    () => rooms.find((r) => String(r._id) === String(selectedRoomId)) || null,
    [rooms, selectedRoomId]
  );

  const tableHeaders: Record<BuiltinColumnKey, string> = useMemo(
    () => ({
      ...DEFAULT_HEADERS,
      ...(selectedRoom?.tableHeaders || {}),
    }),
    [selectedRoom]
  );

  const extraColumns: string[] = useMemo(
    () => (Array.isArray(selectedRoom?.extraColumns) ? selectedRoom.extraColumns : []),
    [selectedRoom]
  );

  const filteredRoomStudents = useMemo(() => {
    const list: any[] = selectedRoom?.occupants || [];
    const q = studentSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        String(s.studentName || '').toLowerCase().includes(q) ||
        String(s.studentRoll || '').toLowerCase().includes(q) ||
        String(s.gradeClass || '').toLowerCase().includes(q) ||
        String(s.guardianName || '').toLowerCase().includes(q) ||
        String(s.guardianPhone || '').toLowerCase().includes(q)
    );
  }, [selectedRoom, studentSearch]);

  // Block Actions
  const handleOpenAddBlock = () => {
    setEditingBlock(null);
    setBlockForm({ name: '', description: '' });
    setShowBlockModal(true);
  };

  const handleSaveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = blockForm.name.trim();
    if (!cleanName) {
      showToast('Please enter a Block name (e.g. Block A).', 'error');
      return;
    }
    setSubmittingBlock(true);
    try {
      if (editingBlock?._id) {
        const res = await API.put(`/hostel/blocks/${editingBlock._id}`, {
          name: cleanName,
          description: blockForm.description.trim(),
        });
        showToast(res.data?.message || 'Block updated!');
        if (selectedBlock.toLowerCase() === String(editingBlock.name).toLowerCase()) {
          setSelectedBlock(cleanName);
        }
      } else {
        const res = await API.post('/hostel/blocks', {
          name: cleanName,
          description: blockForm.description.trim(),
        });
        showToast(res.data?.message || `Block "${cleanName}" added!`);
      }
      setShowBlockModal(false);
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to save block.', 'error');
    } finally {
      setSubmittingBlock(false);
    }
  };

  const handleDeleteBlock = async (blk: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!blk._id) {
      showToast('Remove all rooms in this block first.', 'error');
      return;
    }
    if (!window.confirm(`Delete block "${blk.name}"?`)) return;
    try {
      const res = await API.delete(`/hostel/blocks/${blk._id}`);
      showToast(res.data?.message || 'Block removed.');
      if (selectedBlock.toLowerCase() === String(blk.name).toLowerCase()) {
        setSelectedBlock('');
        setSelectedRoomId('');
      }
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Could not delete block.', 'error');
    }
  };

  // Room Actions
  const handleOpenAddRoom = () => {
    setRoomForm({
      blockName: selectedBlock || availableBlocks[0]?.name || '',
      roomNo: '',
      floor: '1st Floor',
      capacity: 0,
      wardenEmail: '',
      wardenName: '',
    });
    setShowRoomModal(true);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomForm.blockName.trim() || !roomForm.roomNo.trim()) {
      showToast('Both Block and Room Number are required.', 'error');
      return;
    }
    setSubmittingRoom(true);
    try {
      const res = await API.post('/hostel/rooms', {
        blockName: roomForm.blockName.trim(),
        roomNo: roomForm.roomNo.trim(),
        floor: roomForm.floor.trim() || '1st Floor',
        roomType: 'Flexible',
        capacity: Number(roomForm.capacity) || 0,
        wardenEmail: roomForm.wardenEmail || undefined,
        wardenName: roomForm.wardenName || undefined,
      });
      showToast(res.data?.message || 'Room added!');
      setShowRoomModal(false);
      if (!selectedBlock) {
        setSelectedBlock(roomForm.blockName.trim());
      }
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to add room.', 'error');
    } finally {
      setSubmittingRoom(false);
    }
  };

  const handleDeleteRoom = async (rm: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Remove ${rm.blockName} - ${rm.roomNo} from inventory?`)) return;
    try {
      const res = await API.delete(`/hostel/rooms/${rm._id}`);
      showToast(res.data?.message || 'Room deleted.');
      if (selectedRoomId === rm._id) {
        setSelectedRoomId('');
      }
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete room.', 'error');
    }
  };

  // Auto-fill student details by Roll No when adding a student row
  const handleRollLookup = async (rollVal: string) => {
    const clean = rollVal.trim();
    if (!clean) return;
    setLookingUpRoll(true);
    try {
      const res = await API.get('/students/lookup', { params: { rollNo: clean } });
      const s = res.data?.student;
      if (s) {
        setStudentForm((prev) => ({
          ...prev,
          studentName: s.name || prev.studentName,
          gradeClass: s.gradeClass || prev.gradeClass,
          guardianName: (s.parentName && s.parentName !== 'Not specified' ? s.parentName : '') || prev.guardianName,
          guardianPhone: s.parentPhone || s.phone || prev.guardianPhone,
        }));
        showToast(`Auto-filled details for ${s.name} (${s.gradeClass || 'Enrolled'}).`);
      }
    } catch {
      // Manual entry remains allowed if not found in enrolled students
    } finally {
      setLookingUpRoll(false);
    }
  };

  const handleAddStudentToRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    if (!studentForm.studentName.trim() || !studentForm.studentRoll.trim()) {
      showToast('Student Name and Roll Number are required.', 'error');
      return;
    }
    setSubmittingStudent(true);
    try {
      const res = await API.post(`/hostel/rooms/${selectedRoom._id}/students`, {
        studentName: studentForm.studentName.trim(),
        gradeClass: studentForm.gradeClass.trim(),
        studentRoll: studentForm.studentRoll.trim(),
        guardianName: studentForm.guardianName.trim(),
        guardianPhone: studentForm.guardianPhone.trim(),
        customFields: studentForm.customFields,
      });
      showToast(res.data?.message || 'Student added to room!');
      setShowAddStudentModal(false);
      setStudentForm({
        studentRoll: '',
        studentName: '',
        gradeClass: '',
        guardianName: '',
        guardianPhone: '',
        customFields: {},
      });
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to add student.', 'error');
    } finally {
      setSubmittingStudent(false);
    }
  };

  const handleStartRowEdit = (occ: any) => {
    setEditingRowId(occ._id);
    setRowEditForm({
      studentName: occ.studentName || '',
      gradeClass: occ.gradeClass || '',
      studentRoll: occ.studentRoll || '',
      guardianName: occ.guardianName || '',
      guardianPhone: occ.guardianPhone || '',
      customFields: { ...(occ.customFields || {}) },
    });
  };

  const handleSaveRowEdit = async (occ: any) => {
    if (!rowEditForm.studentName.trim() || !rowEditForm.studentRoll.trim()) {
      showToast('Student Name and Roll No cannot be empty.', 'error');
      return;
    }
    setSavingRow(true);
    try {
      const res = await API.put(`/hostel/residents/${occ._id}`, rowEditForm);
      showToast(res.data?.message || 'Student row updated!');
      setEditingRowId(null);
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update row.', 'error');
    } finally {
      setSavingRow(false);
    }
  };

  const handleRemoveStudentRow = async (occ: any) => {
    if (!window.confirm(`Remove ${occ.studentName} from ${selectedRoom?.roomNo}?`)) return;
    try {
      const res = await API.delete(`/hostel/residents/${occ._id}`);
      showToast(res.data?.message || 'Student removed.');
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to remove student.', 'error');
    }
  };

  // Column Heading Edit / Add / Delete
  const handleSaveColumnRename = async () => {
    if (!selectedRoom || !editingCol) return;
    const clean = colLabelDraft.trim();
    if (!clean) {
      showToast('Column heading cannot be empty.', 'error');
      return;
    }
    setSavingColumns(true);
    try {
      if (editingCol.kind === 'builtin') {
        const nextHeaders = { ...tableHeaders, [editingCol.key]: clean };
        await API.put(`/hostel/rooms/${selectedRoom._id}/columns`, {
          tableHeaders: nextHeaders,
          extraColumns,
        });
      } else {
        const oldCol = editingCol.key;
        const nextExtras = extraColumns.map((c) => (c === oldCol ? clean : c));
        await API.put(`/hostel/rooms/${selectedRoom._id}/columns`, {
          tableHeaders,
          extraColumns: nextExtras,
        });
      }
      setEditingCol(null);
      showToast(`Column updated to "${clean}".`);
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update column heading.', 'error');
    } finally {
      setSavingColumns(false);
    }
  };

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom) return;
    const clean = newColumnName.trim();
    if (!clean) return;
    if (extraColumns.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      showToast(`Column "${clean}" already exists.`, 'error');
      return;
    }
    setSavingColumns(true);
    try {
      await API.put(`/hostel/rooms/${selectedRoom._id}/columns`, {
        tableHeaders,
        extraColumns: [...extraColumns, clean],
      });
      setNewColumnName('');
      setShowAddColumnModal(false);
      showToast(`Column "${clean}" added!`);
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to add column.', 'error');
    } finally {
      setSavingColumns(false);
    }
  };

  const handleDeleteExtraColumn = async (colName: string) => {
    if (!selectedRoom) return;
    if (!window.confirm(`Remove column "${colName}" from this room's table?`)) return;
    setSavingColumns(true);
    try {
      await API.put(`/hostel/rooms/${selectedRoom._id}/columns`, {
        tableHeaders,
        extraColumns: extraColumns.filter((c) => c !== colName),
      });
      showToast(`Removed column "${colName}".`);
      await fetchAllData(true);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to remove column.', 'error');
    } finally {
      setSavingColumns(false);
    }
  };

  // PDF Export (works for selected room OR block/all blocks)
  const handleExportPdf = () => {
    if (selectedRoom) {
      const cols = [
        { header: '#', width: 12, align: 'center' as const },
        { header: tableHeaders.studentName, align: 'left' as const, bold: true },
        { header: tableHeaders.gradeClass, align: 'left' as const },
        { header: tableHeaders.studentRoll, align: 'left' as const, bold: true },
        { header: tableHeaders.guardianName, align: 'left' as const },
        { header: tableHeaders.guardianPhone, align: 'left' as const },
        ...extraColumns.map((col) => ({ header: col, align: 'left' as const })),
      ];
      const rows = filteredRoomStudents.map((s, idx) => [
        String(idx + 1),
        s.studentName || '—',
        s.gradeClass || '—',
        s.studentRoll || '—',
        s.guardianName || '—',
        s.guardianPhone || '—',
        ...extraColumns.map((col) => (s.customFields && s.customFields[col] ? String(s.customFields[col]) : '—')),
      ]);
      exportInstitutionTablePdf({
        filename: `Hostel_${selectedRoom.blockName}_${selectedRoom.roomNo}_Students`.replace(/\s+/g, '_'),
        title: `HOSTEL ROOM STUDENT REGISTER (${selectedRoom.blockName.toUpperCase()} — ${selectedRoom.roomNo.toUpperCase()})`,
        subtitle: `Block: ${selectedRoom.blockName} | Room: ${selectedRoom.roomNo} | Total Students: ${rows.length}`,
        orientation: cols.length > 6 ? 'landscape' : 'portrait',
        columns: cols,
        rows,
        emptyMessage: `No students added in ${selectedRoom.blockName} - ${selectedRoom.roomNo} yet.`,
      });
      showToast(`Downloaded ${selectedRoom.blockName} (${selectedRoom.roomNo}) student PDF!`);
      return;
    }

    const scopeRooms = selectedBlock ? roomsInSelectedBlock : rooms;
    const flatRows: string[][] = [];
    scopeRooms.forEach((rm) => {
      (rm.occupants || []).forEach((s: any) => {
        flatRows.push([
          rm.blockName || '—',
          rm.roomNo || '—',
          s.studentName || '—',
          s.gradeClass || '—',
          s.studentRoll || '—',
          s.guardianName || '—',
          s.guardianPhone || '—',
        ]);
      });
    });

    exportInstitutionTablePdf({
      filename: selectedBlock
        ? `Hostel_${selectedBlock.replace(/\s+/g, '_')}_Students`
        : 'Hostel_All_Blocks_Students',
      title: selectedBlock
        ? `HOSTEL STUDENT DIRECTORY — ${selectedBlock.toUpperCase()}`
        : 'HOSTEL BLOCKS & ROOMS STUDENT DIRECTORY',
      subtitle: `Scope: ${selectedBlock || 'All Blocks'} | Rooms: ${scopeRooms.length} | Total Students: ${flatRows.length}`,
      orientation: 'landscape',
      columns: [
        { header: 'Block', width: 32, align: 'left', bold: true },
        { header: 'Room', width: 28, align: 'left', bold: true },
        { header: 'Name', width: 52, align: 'left', bold: true },
        { header: 'Class', width: 32, align: 'left' },
        { header: 'Roll No', width: 30, align: 'left', bold: true },
        { header: 'Parent Name', width: 48, align: 'left' },
        { header: 'Parent Phone Number', width: 47, align: 'left' },
      ],
      rows: flatRows,
      emptyMessage: 'No hostel student records added yet.',
    });
    showToast('Downloaded Hostel Student Details PDF!');
  };

  return (
    <div className="space-y-6 pb-8">
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white ${
            notification.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notification.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-[26px] font-black text-[#292D32] tracking-tight">
              {selectedRoom
                ? `${selectedRoom.blockName} — ${selectedRoom.roomNo}`
                : selectedBlock
                  ? `${selectedBlock} — Hostel Rooms`
                  : 'Hostel Blocks & Rooms'}
            </h1>
            <Badge variant="green" size="sm">
              {availableBlocks.length} {availableBlocks.length === 1 ? 'Block' : 'Blocks'} · {rooms.length} Rooms
            </Badge>
          </div>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            {selectedRoom
              ? 'Manage students in this room, edit rows & column headings freely (no room capacity limit), and download PDF'
              : selectedBlock
                ? `Select any room created in ${selectedBlock} to open its editable student table, or add a new room`
                : 'Add hostel blocks (e.g. Block A, Block B), create rooms inside any block, and manage student details per room'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedRoom ? (
            <PillButton
              variant="outline"
              size="sm"
              icon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                setSelectedRoomId('');
                setEditingRowId(null);
                setEditingCol(null);
              }}
            >
              Back to Rooms
            </PillButton>
          ) : selectedBlock ? (
            <PillButton
              variant="outline"
              size="sm"
              icon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                setSelectedBlock('');
                setRoomSearch('');
              }}
            >
              Back to Blocks
            </PillButton>
          ) : null}

          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="w-4 h-4" />}
            onClick={handleExportPdf}
          >
            {selectedRoom ? 'Download Room PDF' : 'Export PDF'}
          </PillButton>

          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => void fetchAllData()}
          >
            Refresh
          </PillButton>

          <PillButton
            variant="outline"
            size="sm"
            icon={<Building2 className="w-4 h-4 text-[#078653]" />}
            onClick={handleOpenAddBlock}
          >
            Add Block
          </PillButton>

          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={handleOpenAddRoom}
          >
            Add Room
          </PillButton>
        </div>
      </div>

      {/* Block Switcher Tabs (quick jump once blocks exist) */}
      {availableBlocks.length > 0 && !selectedRoom && (
        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2.5 text-xs">
          <button
            type="button"
            onClick={() => setSelectedBlock('')}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
              !selectedBlock ? 'bg-[#078653] text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Blocks ({availableBlocks.length})
          </button>
          {availableBlocks.map((blk) => (
            <button
              key={blk.name}
              type="button"
              onClick={() => {
                setSelectedBlock(blk.name);
                setSelectedRoomId('');
              }}
              className={`px-3.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                selectedBlock.toLowerCase() === blk.name.toLowerCase()
                  ? 'bg-[#078653] text-white'
                  : 'bg-slate-50 text-slate-700 hover:bg-[#ECFDF5] hover:text-[#078653]'
              }`}
            >
              {blk.name} ({blk.roomCount} {blk.roomCount === 1 ? 'Room' : 'Rooms'})
            </button>
          ))}
        </div>
      )}

      {/* VIEW 1: BLOCK PICKER */}
      {!selectedBlock && (
        <ElevatedCard
          hoverable={false}
          title="Hostel Blocks — Select a Block"
          subtitle="Choose any block you added (e.g. Block A, Block B) to view its rooms and student tables"
          action={
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search block..."
                value={blockSearch}
                onChange={(e) => setBlockSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-200 focus:outline-none focus:border-[#078653]"
              />
            </div>
          }
        >
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#078653]" /> Loading blocks...
            </div>
          ) : availableBlocks.length === 0 ? (
            <div className="py-12 text-center space-y-3 text-slate-500">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">No hostel blocks created yet.</p>
              <p className="text-xs text-slate-500">Click &quot;Add Block&quot; to add Block A, Block B, or any custom block name.</p>
              <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={handleOpenAddBlock}>
                Add First Block
              </PillButton>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-2">
              {availableBlocks
                .filter((b) => !blockSearch.trim() || b.name.toLowerCase().includes(blockSearch.trim().toLowerCase()))
                .map((blk) => (
                  <div
                    key={blk.name}
                    onClick={() => {
                      setSelectedBlock(blk.name);
                      setSelectedRoomId('');
                    }}
                    className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-[#ECFDF5]/60 hover:border-[#078653]/50 transition-all cursor-pointer group space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-[#D1FAE5] text-[#078653] flex items-center justify-center">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-black text-[#292D32] group-hover:text-[#078653]">{blk.name}</h3>
                          <p className="text-xs font-semibold text-slate-500">
                            {blk.roomCount} {blk.roomCount === 1 ? 'Room' : 'Rooms'} • {blk.studentCount}{' '}
                            {blk.studentCount === 1 ? 'Student' : 'Students'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {blk._id && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingBlock(blk);
                                setBlockForm({ name: blk.name, description: blk.description || '' });
                                setShowBlockModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#078653] hover:bg-white"
                              title="Edit Block Name"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => void handleDeleteBlock(blk, e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white"
                              title="Delete Block"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#078653]" />
                      </div>
                    </div>
                    {blk.description && (
                      <p className="text-xs text-slate-500 truncate">{blk.description}</p>
                    )}
                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-semibold">Flexible Room Strength</span>
                      <span className="font-bold text-[#078653]">Open Rooms →</span>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </ElevatedCard>
      )}

      {/* VIEW 2: ROOMS IN SELECTED BLOCK */}
      {selectedBlock && !selectedRoom && (
        <ElevatedCard
          hoverable={false}
          title={`${selectedBlock} — Created Rooms (${roomsInSelectedBlock.length})`}
          subtitle={`Click any room inside ${selectedBlock} to view and edit its student details table`}
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search room..."
                  value={roomSearch}
                  onChange={(e) => setRoomSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-200 focus:outline-none focus:border-[#078653]"
                />
              </div>
              <PillButton variant="green" size="sm" icon={<Plus className="w-4 h-4" />} onClick={handleOpenAddRoom}>
                Add Room to {selectedBlock}
              </PillButton>
            </div>
          }
        >
          {roomsInSelectedBlock.length === 0 ? (
            <div className="py-12 text-center space-y-3 text-slate-500">
              <Home className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">No rooms created in {selectedBlock} yet.</p>
              <p className="text-xs text-slate-500">Click &quot;Add Room to {selectedBlock}&quot; to create a room and add students.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-2">
              {roomsInSelectedBlock.map((rm) => {
                const count = (rm.occupants || []).length;
                return (
                  <div
                    key={rm._id}
                    onClick={() => {
                      setSelectedRoomId(rm._id);
                      setStudentSearch('');
                      setEditingRowId(null);
                      setEditingCol(null);
                    }}
                    className="p-5 rounded-2xl border border-slate-200 bg-white hover:bg-[#ECFDF5]/40 hover:border-[#078653]/50 hover:shadow-sm transition-all cursor-pointer group flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                          {rm.floor || 'Hostel Floor'}
                        </span>
                        <Badge variant="green" size="sm">
                          <Users className="w-3 h-3 mr-1" />
                          {count} {count === 1 ? 'Student' : 'Students'}
                        </Badge>
                      </div>

                      <div>
                        <h3 className="text-lg font-black text-[#292D32] group-hover:text-[#078653]">{rm.roomNo}</h3>
                        <p className="text-xs font-semibold text-slate-500">{rm.blockName}</p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {Number(rm.capacity || 0) > 0
                            ? `${count} / ${rm.capacity} Assigned (Flexible — add more anytime)`
                            : `${count} Student(s) Assigned (Flexible Capacity)`}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#078653]">Open Student Table →</span>
                      <button
                        type="button"
                        onClick={(e) => void handleDeleteRoom(rm, e)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete Room"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ElevatedCard>
      )}

      {/* VIEW 3: PER-ROOM EDITABLE STUDENT TABLE */}
      {selectedRoom && (
        <ElevatedCard
          hoverable={false}
          title={`${selectedRoom.blockName} • ${selectedRoom.roomNo} — Student Details Table (${filteredRoomStudents.length})`}
          subtitle="Add any number of students, edit any row or column heading, and download PDF"
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search student, class, roll..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-200 focus:outline-none focus:border-[#078653]"
                />
              </div>

              <PillButton
                variant="outline"
                size="sm"
                icon={<Columns3 className="w-4 h-4" />}
                onClick={() => setShowAddColumnModal(true)}
              >
                Add Column
              </PillButton>

              <PillButton
                variant="green"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => {
                  setStudentForm({
                    studentRoll: '',
                    studentName: '',
                    gradeClass: '',
                    guardianName: '',
                    guardianPhone: '',
                    customFields: {},
                  });
                  setShowAddStudentModal(true);
                }}
              >
                Add Student to Room
              </PillButton>
            </div>
          }
        >
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-700">
                  <th className="py-3.5 px-4 w-12 text-center">#</th>
                  {(
                    ['studentName', 'gradeClass', 'studentRoll', 'guardianName', 'guardianPhone'] as BuiltinColumnKey[]
                  ).map((colKey) => {
                    const isEditingThisCol = editingCol?.kind === 'builtin' && editingCol.key === colKey;
                    return (
                      <th key={colKey} className="py-3.5 px-4 whitespace-nowrap">
                        {isEditingThisCol ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              value={colLabelDraft}
                              onChange={(e) => setColLabelDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleSaveColumnRename();
                                if (e.key === 'Escape') setEditingCol(null);
                              }}
                              className="w-36 px-2 py-1 text-xs font-bold rounded-lg border border-[#078653] bg-white normal-case focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={savingColumns}
                              onClick={() => void handleSaveColumnRename()}
                              className="p-1 rounded-md bg-[#078653] text-white hover:bg-[#064E3B] cursor-pointer"
                              title="Save Heading"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCol(null)}
                              className="p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <span>{tableHeaders[colKey]}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCol({ kind: 'builtin', key: colKey, currentLabel: tableHeaders[colKey] });
                                setColLabelDraft(tableHeaders[colKey]);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-[#078653] hover:bg-[#ECFDF5] cursor-pointer"
                              title={`Edit "${tableHeaders[colKey]}" column heading`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </th>
                    );
                  })}

                  {extraColumns.map((colName) => {
                    const isEditingExtra = editingCol?.kind === 'extra' && editingCol.key === colName;
                    return (
                      <th key={colName} className="py-3.5 px-4 whitespace-nowrap bg-[#ECFDF5]/60 text-[#078653]">
                        {isEditingExtra ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              autoFocus
                              value={colLabelDraft}
                              onChange={(e) => setColLabelDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleSaveColumnRename();
                                if (e.key === 'Escape') setEditingCol(null);
                              }}
                              className="w-32 px-2 py-1 text-xs font-bold rounded-lg border border-[#078653] bg-white normal-case focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={savingColumns}
                              onClick={() => void handleSaveColumnRename()}
                              className="p-1 rounded-md bg-[#078653] text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCol(null)}
                              className="p-1 rounded-md text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <span>{colName}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCol({ kind: 'extra', key: colName, currentLabel: colName });
                                setColLabelDraft(colName);
                              }}
                              className="p-1 rounded-md text-[#078653]/70 hover:text-[#078653] hover:bg-white cursor-pointer"
                              title={`Rename "${colName}"`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteExtraColumn(colName)}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-white cursor-pointer"
                              title={`Delete "${colName}" column`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </th>
                    );
                  })}

                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredRoomStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7 + extraColumns.length} className="py-12 text-center text-sm text-slate-500">
                      No students added in <strong>{selectedRoom.roomNo}</strong> yet. Click &quot;Add Student to Room&quot; to add rows.
                    </td>
                  </tr>
                ) : (
                  filteredRoomStudents.map((occ, idx) => {
                    const isEditingRow = editingRowId === occ._id;
                    return (
                      <tr key={occ._id} className={isEditingRow ? 'bg-[#ECFDF5]/40' : 'hover:bg-slate-50/80 transition-colors'}>
                        <td className="py-3.5 px-4 text-center font-mono text-slate-400 font-bold">{idx + 1}</td>

                        {/* Name */}
                        <td className="py-3.5 px-4">
                          {isEditingRow ? (
                            <input
                              type="text"
                              value={rowEditForm.studentName}
                              onChange={(e) => setRowEditForm({ ...rowEditForm, studentName: e.target.value })}
                              className="w-full min-w-[140px] px-2.5 py-1.5 rounded-lg border border-[#078653] bg-white font-bold text-slate-900 focus:outline-none"
                            />
                          ) : (
                            <span className="font-bold text-[#292D32]">{occ.studentName}</span>
                          )}
                        </td>

                        {/* Class */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isEditingRow ? (
                            <input
                              type="text"
                              value={rowEditForm.gradeClass}
                              onChange={(e) => setRowEditForm({ ...rowEditForm, gradeClass: e.target.value })}
                              placeholder="e.g. Grade 8"
                              className="w-28 px-2.5 py-1.5 rounded-lg border border-[#078653] bg-white font-semibold text-slate-900 focus:outline-none"
                            />
                          ) : (
                            <span>{occ.gradeClass || '—'}</span>
                          )}
                        </td>

                        {/* Roll No */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isEditingRow ? (
                            <input
                              type="text"
                              value={rowEditForm.studentRoll}
                              onChange={(e) => setRowEditForm({ ...rowEditForm, studentRoll: e.target.value })}
                              className="w-28 px-2.5 py-1.5 rounded-lg border border-[#078653] bg-white font-mono font-bold text-slate-900 focus:outline-none"
                            />
                          ) : (
                            <span className="font-mono font-bold text-slate-900">{occ.studentRoll || '—'}</span>
                          )}
                        </td>

                        {/* Parent Name */}
                        <td className="py-3.5 px-4">
                          {isEditingRow ? (
                            <input
                              type="text"
                              value={rowEditForm.guardianName}
                              onChange={(e) => setRowEditForm({ ...rowEditForm, guardianName: e.target.value })}
                              className="w-full min-w-[140px] px-2.5 py-1.5 rounded-lg border border-[#078653] bg-white font-medium text-slate-900 focus:outline-none"
                            />
                          ) : (
                            <span>{occ.guardianName || '—'}</span>
                          )}
                        </td>

                        {/* Parent Phone Number */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isEditingRow ? (
                            <input
                              type="text"
                              value={rowEditForm.guardianPhone}
                              onChange={(e) => setRowEditForm({ ...rowEditForm, guardianPhone: e.target.value })}
                              className="w-36 px-2.5 py-1.5 rounded-lg border border-[#078653] bg-white font-mono text-slate-900 focus:outline-none"
                            />
                          ) : (
                            <span className="font-mono text-[#078653] font-semibold">{occ.guardianPhone || '—'}</span>
                          )}
                        </td>

                        {/* Extra Custom Columns */}
                        {extraColumns.map((colName) => (
                          <td key={colName} className="py-3.5 px-4">
                            {isEditingRow ? (
                              <input
                                type="text"
                                value={rowEditForm.customFields[colName] || ''}
                                onChange={(e) =>
                                  setRowEditForm({
                                    ...rowEditForm,
                                    customFields: { ...rowEditForm.customFields, [colName]: e.target.value },
                                  })
                                }
                                className="w-32 px-2.5 py-1.5 rounded-lg border border-[#078653] bg-white text-slate-900 focus:outline-none"
                              />
                            ) : (
                              <span>{(occ.customFields && occ.customFields[colName]) || '—'}</span>
                            )}
                          </td>
                        ))}

                        {/* Row Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isEditingRow ? (
                              <>
                                <button
                                  type="button"
                                  disabled={savingRow}
                                  onClick={() => void handleSaveRowEdit(occ)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#078653] hover:bg-[#064E3B] text-white font-bold text-xs cursor-pointer"
                                >
                                  <Save className="w-3.5 h-3.5" /> Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingRowId(null)}
                                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                                  title="Cancel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleStartRowEdit(occ)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#078653] hover:bg-[#D1FAE5] font-bold text-xs cursor-pointer"
                                  title="Edit Student Row"
                                >
                                  <Edit3 className="w-3.5 h-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveStudentRow(occ)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Remove Student from Room"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </ElevatedCard>
      )}

      {/* ADD / EDIT BLOCK MODAL */}
      {showBlockModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#D1FAE5] text-[#078653] flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {editingBlock ? `Edit Block — ${editingBlock.name}` : 'Add Hostel Block'}
                  </h3>
                  <p className="text-xs text-slate-500">Create or name hostel blocks (e.g. Block A, Block B)</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowBlockModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBlock} className="space-y-4 text-xs">
              {!editingBlock && (
                <div>
                  <span className="block font-bold text-slate-600 mb-1.5">Quick Fill Block Name:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {['Block A', 'Block B', 'Block C', 'Block D'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBlockForm({ ...blockForm, name: preset })}
                        className={`px-3 py-1 rounded-full font-bold border cursor-pointer transition-colors ${
                          blockForm.name === preset
                            ? 'bg-[#078653] text-white border-[#078653]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-[#ECFDF5]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Block Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Block A"
                  value={blockForm.name}
                  onChange={(e) => setBlockForm({ ...blockForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-[#078653]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes / Wing Description (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Senior Boys Wing"
                  value={blockForm.description}
                  onChange={(e) => setBlockForm({ ...blockForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#078653]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowBlockModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submittingBlock}>
                  {submittingBlock ? 'Saving...' : editingBlock ? 'Save Block' : 'Add Block'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD ROOM MODAL */}
      {showRoomModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#D1FAE5] text-[#078653] flex items-center justify-center">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Add Room</h3>
                  <p className="text-xs text-slate-500">Assign room to a hostel block (capacity is flexible)</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowRoomModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Block *</label>
                {availableBlocks.length > 0 ? (
                  <select
                    required
                    value={roomForm.blockName}
                    onChange={(e) => setRoomForm({ ...roomForm, blockName: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 focus:outline-none focus:border-[#078653]"
                  >
                    <option value="">-- Select Block --</option>
                    {availableBlocks.map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="e.g. Block A"
                    value={roomForm.blockName}
                    onChange={(e) => setRoomForm({ ...roomForm, blockName: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-[#078653]"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Number / Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Room 101"
                    value={roomForm.roomNo}
                    onChange={(e) => setRoomForm({ ...roomForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-[#078653]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Floor (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. 1st Floor"
                    value={roomForm.floor}
                    onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#078653]"
                  />
                </div>
              </div>

              {isInstitutionManager && wardens.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assigned Warden (Optional)</label>
                  <select
                    value={roomForm.wardenEmail}
                    onChange={(e) => {
                      const selected = wardens.find((w) => w.email === e.target.value);
                      setRoomForm({ ...roomForm, wardenEmail: e.target.value, wardenName: selected?.name || '' });
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Shared / Any Warden</option>
                    {wardens.map((w) => (
                      <option key={w._id} value={w.email}>
                        {w.name} ({w.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="p-3 rounded-xl bg-[#ECFDF5]/60 border border-[#A7F3D0] text-[11px] font-semibold text-[#064E3B]">
                Room student strength is flexible — you can add any number of students to this room&apos;s table anytime.
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowRoomModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submittingRoom}>
                  {submittingRoom ? 'Adding...' : 'Add Room'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD STUDENT TO ROOM MODAL */}
      {showAddStudentModal && selectedRoom && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Add Student to {selectedRoom.blockName} — {selectedRoom.roomNo}
                </h3>
                <p className="text-xs text-slate-500">
                  Enter Roll No to auto-fill enrolled student details, or enter manually
                </p>
              </div>
              <button type="button" onClick={() => setShowAddStudentModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddStudentToRoom} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tableHeaders.studentRoll} *</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="Enter Roll No"
                      value={studentForm.studentRoll}
                      onChange={(e) => setStudentForm({ ...studentForm, studentRoll: e.target.value })}
                      onBlur={(e) => void handleRollLookup(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono font-bold focus:outline-none focus:border-[#078653]"
                    />
                    <button
                      type="button"
                      disabled={lookingUpRoll}
                      onClick={() => void handleRollLookup(studentForm.studentRoll)}
                      className="px-2.5 py-2 rounded-xl bg-[#ECFDF5] text-[#078653] font-bold border border-[#A7F3D0] hover:bg-[#D1FAE5] shrink-0 cursor-pointer"
                    >
                      {lookingUpRoll ? '...' : 'Fill'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tableHeaders.gradeClass}</label>
                  <input
                    type="text"
                    placeholder="e.g. Grade 8"
                    value={studentForm.gradeClass}
                    onChange={(e) => setStudentForm({ ...studentForm, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#078653]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{tableHeaders.studentName} *</label>
                <input
                  type="text"
                  required
                  placeholder="Student Full Name"
                  value={studentForm.studentName}
                  onChange={(e) => setStudentForm({ ...studentForm, studentName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-[#078653]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tableHeaders.guardianName}</label>
                  <input
                    type="text"
                    placeholder="Parent / Guardian Name"
                    value={studentForm.guardianName}
                    onChange={(e) => setStudentForm({ ...studentForm, guardianName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#078653]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{tableHeaders.guardianPhone}</label>
                  <input
                    type="tel"
                    placeholder="Parent Mobile Number"
                    value={studentForm.guardianPhone}
                    onChange={(e) => setStudentForm({ ...studentForm, guardianPhone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono focus:outline-none focus:border-[#078653]"
                  />
                </div>
              </div>

              {extraColumns.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  {extraColumns.map((col) => (
                    <div key={col}>
                      <label className="block font-bold text-[#078653] mb-1">{col}</label>
                      <input
                        type="text"
                        value={studentForm.customFields[col] || ''}
                        onChange={(e) =>
                          setStudentForm({
                            ...studentForm,
                            customFields: { ...studentForm.customFields, [col]: e.target.value },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#078653]"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddStudentModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={submittingStudent}>
                  {submittingStudent ? 'Saving...' : 'Add Student to Room'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD CUSTOM COLUMN MODAL */}
      {showAddColumnModal && selectedRoom && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">Add Table Column</h3>
              <button type="button" onClick={() => setShowAddColumnModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddColumn} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Column Heading Name *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Bed Number or Section or Home Town"
                  value={newColumnName}
                  onChange={(e) => setNewColumnName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:border-[#078653]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowAddColumnModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={savingColumns}>
                  Add Column
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HostelRoomsPage;
