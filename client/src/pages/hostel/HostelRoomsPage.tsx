import React, { useState, useEffect } from 'react';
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
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const HostelRoomsPage: React.FC = () => {
  const { user } = useAuth();
  const isInstitutionManager = ['INSTITUTION_ADMIN', 'PRINCIPAL'].includes(user?.role || '');
  const [rooms, setRooms] = useState<any[]>([]);
  const [wardens, setWardens] = useState<Array<{ _id: string; name: string; email: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [roomSearch, setRoomSearch] = useState('');
  const [roomBlockFilter, setRoomBlockFilter] = useState('ALL');
  const [roomStatusFilter, setRoomStatusFilter] = useState('ALL');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showRoomModal, setShowRoomModal] = useState(false);
  const [submittingRoom, setSubmittingRoom] = useState(false);

  const [roomForm, setRoomForm] = useState({
    blockName: 'Main Hostel Block',
    roomNo: '',
    floor: '1st Floor',
    roomType: 'Double',
    capacity: 2,
    amenities: 'Wi-Fi, Attached Bath, Study Table',
    wardenName: '',
    wardenEmail: '',
    wardenPhone: '',
    curfewTime: '09:30 PM',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const res = await API.get('/hostel/rooms');
      setRooms(res.data?.data || res.data?.rooms || []);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch rooms', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
    if (isInstitutionManager) {
      API.get('/admin/users', { params: { role: 'WARDEN' } })
        .then((res) => setWardens((res.data?.data || []).filter((item: any) => item.isActive !== false)))
        .catch(() => setWardens([]));
    }
  }, [isInstitutionManager]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomForm.roomNo.trim()) {
      showToast('Room number is required.', 'error');
      return;
    }
    setSubmittingRoom(true);
    try {
      const payload = {
        ...roomForm,
        amenities: roomForm.amenities.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const res = await API.post('/hostel/rooms', payload);
      showToast(res.data?.message || 'Room added to hostel inventory!');
      setShowRoomModal(false);
      setRoomForm({
        blockName: 'Main Hostel Block',
        roomNo: '',
        floor: '1st Floor',
        roomType: 'Double',
        capacity: 2,
        amenities: 'Wi-Fi, Attached Bath, Study Table',
        wardenName: '',
        wardenEmail: '',
        wardenPhone: '',
        curfewTime: '09:30 PM',
      });
      fetchRooms();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to create room.', 'error');
    } finally {
      setSubmittingRoom(false);
    }
  };

  const handleToggleRoomMaintenance = async (rm: any) => {
    const newStatus = rm.status === 'MAINTENANCE' ? (rm.occupied >= rm.capacity ? 'FULL' : 'AVAILABLE') : 'MAINTENANCE';
    try {
      const res = await API.put(`/hostel/rooms/${rm._id}/status`, { status: newStatus });
      showToast(res.data?.message || `Room status updated to ${newStatus}`);
      fetchRooms();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update room status.', 'error');
    }
  };

  const handleAssignWarden = async (room: any, wardenEmail: string) => {
    const selected = wardens.find((warden) => warden.email === wardenEmail);
    try {
      const res = await API.put(`/hostel/rooms/${room._id}`, { wardenEmail });
      setRooms((current) => current.map((item) => item._id === room._id ? { ...item, ...res.data.room } : item));
      showToast(selected ? `${selected.name} assigned to ${room.blockName} ${room.roomNo}.` : `Warden unassigned from ${room.blockName} ${room.roomNo}.`);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update the room warden.', 'error');
    }
  };

  const handleDeleteRoom = async (rm: any) => {
    if (!window.confirm(`Are you sure you want to remove ${rm.blockName} - ${rm.roomNo} from inventory?`)) return;
    try {
      const res = await API.delete(`/hostel/rooms/${rm._id}`);
      showToast(res.data?.message || 'Room removed.');
      fetchRooms();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete room.', 'error');
    }
  };

  const filteredRooms = rooms.filter((rm) => {
    const matchBlock = roomBlockFilter === 'ALL' || rm.blockName === roomBlockFilter;
    const matchStatus = roomStatusFilter === 'ALL' || rm.status === roomStatusFilter;
    const matchSearch =
      (rm.roomNo || '').toLowerCase().includes(roomSearch.toLowerCase()) ||
      (rm.blockName || '').toLowerCase().includes(roomSearch.toLowerCase());
    return matchBlock && matchStatus && matchSearch;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white transition-all transform duration-300 ${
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <Home className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Hostel & Room Management</h1>
            <p className="text-xs text-slate-500 font-medium">Monitor real-time room capacity, bed vacancies, student occupants, and room amenities</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchRooms}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowRoomModal(true)}
          >
            Add Room
          </PillButton>
        </div>
      </div>

      {/* Rooms Directory */}
      <ElevatedCard
        hoverable={false}
        title="Rooms Inventory"
        subtitle={`Showing ${filteredRooms.length} rooms in campus hostel blocks`}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={roomBlockFilter}
              onChange={(e) => setRoomBlockFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Blocks</option>
              {Array.from(new Set(rooms.map((r: any) => r.blockName).filter(Boolean))).map((blk: any) => (
                <option key={blk} value={blk}>{blk}</option>
              ))}
            </select>

            <select
              value={roomStatusFilter}
              onChange={(e) => setRoomStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="AVAILABLE">Vacancies Available</option>
              <option value="FULL">Fully Occupied</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search room # or block..."
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        }
      >
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading rooms...</div>
        ) : filteredRooms.length === 0 ? (
          <div className="py-12 text-center space-y-2 text-slate-500">
            <Home className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-xs font-bold text-slate-800">No rooms found.</p>
            <p className="text-xs text-slate-400">Click &quot;Add Room&quot; to register rooms into the hostel inventory.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredRooms.map((rm) => (
              <div
                key={rm._id}
                className="p-5 rounded-3xl border border-slate-200/80 bg-white hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full">
                      {rm.floor}
                    </span>
                    <Badge variant={rm.status === 'FULL' ? 'red' : rm.status === 'MAINTENANCE' ? 'amber' : 'green'}>
                      {rm.status === 'FULL'
                        ? 'Fully Occupied'
                        : rm.status === 'MAINTENANCE'
                        ? 'Maintenance'
                        : `${rm.capacity - (rm.occupied || 0)} Beds Vacant`}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-base font-black text-slate-900">{rm.roomNo}</h3>
                    <p className="text-xs text-slate-600 font-semibold">{rm.blockName}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Type: <strong>{rm.roomType} Sharing</strong> ({rm.occupied || 0} / {rm.capacity} Beds Occupied)
                    </p>
                  </div>

                  {rm.occupants && rm.occupants.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Current Occupants:
                      </span>
                      {rm.occupants.map((occ: any, i: number) => (
                        <p key={i} className="text-[11px] font-semibold text-slate-700 flex justify-between">
                          <span>{occ.studentName} ({occ.bedNo || `Bed ${i + 1}`})</span>
                          <span className="font-mono text-slate-400">Roll: {occ.studentRoll}</span>
                        </p>
                      ))}
                    </div>
                  )}

                  {rm.amenities && rm.amenities.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {rm.amenities.map((am: string, idx: number) => (
                        <span
                          key={idx}
                          className="text-[10px] font-medium bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md"
                        >
                          {am}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {isInstitutionManager && (
                  <div className="pt-3 border-t border-slate-100">
                    <label className="block text-[10px] font-bold uppercase tracking-wide text-slate-500 mb-1">Assigned Warden</label>
                    <select
                      value={rm.wardenEmail || ''}
                      onChange={(e) => handleAssignWarden(rm, e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                    >
                      <option value="">No warden assigned</option>
                      {wardens.map((warden) => <option key={warden._id} value={warden.email}>{warden.name}</option>)}
                    </select>
                  </div>
                )}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-500">Curfew: {rm.curfewTime || '09:30 PM'}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleRoomMaintenance(rm)}
                      className="text-xs font-bold text-slate-500 hover:text-amber-700 px-2 py-1 rounded-lg hover:bg-amber-50"
                    >
                      {rm.status === 'MAINTENANCE' ? 'Set Available' : 'Maintenance'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRoom(rm)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete Room"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ElevatedCard>

      {/* Add Room Modal */}
      {showRoomModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Home className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Add Room to Hostel</h3>
                  <p className="text-xs text-slate-500">Configure new room and bed capacity</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Hostel Block *</label>
                <input
                  type="text"
                  required
                  list="hostel-block-options"
                  placeholder="e.g. Block A"
                  value={roomForm.blockName}
                  onChange={(e) => setRoomForm({ ...roomForm, blockName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                />
                <datalist id="hostel-block-options">
                  {Array.from(new Set(rooms.map((r: any) => r.blockName).filter(Boolean))).map((blk: any) => (
                    <option key={blk} value={blk} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Room 304"
                    value={roomForm.roomNo}
                    onChange={(e) => setRoomForm({ ...roomForm, roomNo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Floor Level</label>
                  <input
                    type="text"
                    placeholder="3rd Floor"
                    value={roomForm.floor}
                    onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Room Type</label>
                  <select
                    value={roomForm.roomType}
                    onChange={(e) => {
                      const t = e.target.value;
                      const cap = t === 'Single' ? 1 : t === 'Double' ? 2 : t === 'Triple' ? 3 : 4;
                      setRoomForm({ ...roomForm, roomType: t, capacity: cap });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Single">Single Sharing</option>
                    <option value="Double">Double Sharing</option>
                    <option value="Triple">Triple Sharing</option>
                    <option value="4-Sharing">4-Sharing</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bed Capacity</label>
                  <input
                    type="number"
                    min="1"
                    value={roomForm.capacity}
                    onChange={(e) => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Warden</label>
                {isInstitutionManager ? (
                  <select
                    value={roomForm.wardenEmail}
                    onChange={(e) => {
                      const selected = wardens.find((warden) => warden.email === e.target.value);
                      setRoomForm({ ...roomForm, wardenEmail: e.target.value, wardenName: selected?.name || '' });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">No warden assigned</option>
                    {wardens.map((warden) => (
                      <option key={warden._id} value={warden.email}>{warden.name} ({warden.email})</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="email"
                    value={roomForm.wardenEmail}
                    onChange={(e) => setRoomForm({ ...roomForm, wardenEmail: e.target.value })}
                    placeholder="Registered warden email"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                )}
                <p className="mt-1 text-[10px] text-slate-500">Leave requests for residents of this room are sent only to this assigned warden.</p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amenities (comma separated)</label>
                <input
                  type="text"
                  value={roomForm.amenities}
                  onChange={(e) => setRoomForm({ ...roomForm, amenities: e.target.value })}
                  placeholder="Wi-Fi, Attached Bath, Study Table"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowRoomModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingRoom}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submittingRoom ? 'Saving...' : 'Add Room'}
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
