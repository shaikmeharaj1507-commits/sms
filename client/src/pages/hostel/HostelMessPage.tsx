import React, { useState, useEffect, useMemo } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  Utensils,
  Edit3,
  Printer,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';

export const HostelMessPage: React.FC = () => {
  const [messMenu, setMessMenu] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMessDay, setSelectedMessDay] = useState<string>('Monday');
  const [showEditMessModal, setShowEditMessModal] = useState(false);
  const [submittingMess, setSubmittingMess] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [messEditForm, setMessEditForm] = useState({
    breakfast: '',
    lunch: '',
    snacks: '',
    dinner: '',
    specialDiet: '',
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchMessMenu = async () => {
    setLoading(true);
    try {
      const res = await API.get('/hostel/mess');
      setMessMenu(res.data?.data || res.data?.mess || null);
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch mess menu', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessMenu();
  }, []);

  const currentDaySchedule = useMemo(() => {
    if (!messMenu || !messMenu.schedule) return null;
    return messMenu.schedule.find((s: any) => s.day === selectedMessDay) || messMenu.schedule[0];
  }, [messMenu, selectedMessDay]);

  const handleOpenEditMess = () => {
    setMessEditForm({
      breakfast: currentDaySchedule?.breakfast || '',
      lunch: currentDaySchedule?.lunch || '',
      snacks: currentDaySchedule?.snacks || '',
      dinner: currentDaySchedule?.dinner || '',
      specialDiet: currentDaySchedule?.specialDiet || '',
    });
    setShowEditMessModal(true);
  };

  const handleSaveMessDay = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingMess(true);
    try {
      const existingSchedule = messMenu?.schedule || [];
      let updatedSchedule = existingSchedule.map((item: any) => {
        if (item.day === selectedMessDay) {
          return { ...item, ...messEditForm };
        }
        return item;
      });

      if (!updatedSchedule.some((s: any) => s.day === selectedMessDay)) {
        updatedSchedule.push({ day: selectedMessDay, ...messEditForm });
      }

      const res = await API.put('/hostel/mess', {
        schedule: updatedSchedule,
        timings: messMenu?.timings || {
          breakfast: '07:30 AM - 09:00 AM',
          lunch: '12:30 PM - 02:30 PM',
          snacks: '05:00 PM - 06:00 PM',
          dinner: '08:00 PM - 09:30 PM',
        },
        specialNotices: messMenu?.specialNotices || ['Weekly mess schedule active'],
      });
      showToast(res.data?.message || `Mess menu for ${selectedMessDay} updated!`);
      setShowEditMessModal(false);
      fetchMessMenu();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update mess menu.', 'error');
    } finally {
      setSubmittingMess(false);
    }
  };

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
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Utensils className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Hostel Mess & Dining Management</h1>
            <p className="text-xs text-slate-500 font-medium">Weekly rotational dining menu, meal schedules, and nutritional monitoring</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchMessMenu}
          >
            Refresh
          </PillButton>
          <PillButton
            variant="outline"
            size="sm"
            icon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => window.print()}
          >
            Print Timetable
          </PillButton>
          <PillButton
            variant="green"
            size="sm"
            icon={<Edit3 className="w-4 h-4" />}
            onClick={handleOpenEditMess}
          >
            Update {selectedMessDay} Menu
          </PillButton>
        </div>
      </div>

      {/* Day Selector Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => setSelectedMessDay(day)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
              selectedMessDay === day
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {day}
          </button>
        ))}
      </div>

      {/* Meal Slots Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading mess menu...</div>
      ) : currentDaySchedule ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Breakfast */}
          <ElevatedCard hoverable={false} className="p-5 space-y-3 border-t-4 border-t-amber-400">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full">
                Breakfast
              </span>
              <span className="text-[10px] text-slate-400 font-mono">07:30 AM - 09:00 AM</span>
            </div>
            <h4 className="text-sm font-bold text-slate-900 leading-snug">{currentDaySchedule.breakfast}</h4>
            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
              Served hot with tea, coffee, and fresh milk
            </p>
          </ElevatedCard>

          {/* Lunch */}
          <ElevatedCard hoverable={false} className="p-5 space-y-3 border-t-4 border-t-emerald-500">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                Lunch
              </span>
              <span className="text-[10px] text-slate-400 font-mono">12:30 PM - 02:30 PM</span>
            </div>
            <h4 className="text-sm font-bold text-slate-900 leading-snug">{currentDaySchedule.lunch}</h4>
            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
              Unlimited rice, fresh rotis, curd, and garden salad
            </p>
          </ElevatedCard>

          {/* Evening Snacks */}
          <ElevatedCard hoverable={false} className="p-5 space-y-3 border-t-4 border-t-blue-500">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase text-blue-800 bg-blue-50 px-2.5 py-0.5 rounded-full">
                Snacks
              </span>
              <span className="text-[10px] text-slate-400 font-mono">05:00 PM - 06:00 PM</span>
            </div>
            <h4 className="text-sm font-bold text-slate-900 leading-snug">{currentDaySchedule.snacks}</h4>
            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
              Evening refreshments and hot beverages
            </p>
          </ElevatedCard>

          {/* Dinner */}
          <ElevatedCard hoverable={false} className="p-5 space-y-3 border-t-4 border-t-indigo-600">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase text-indigo-800 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                Dinner
              </span>
              <span className="text-[10px] text-slate-400 font-mono">08:00 PM - 09:30 PM</span>
            </div>
            <h4 className="text-sm font-bold text-slate-900 leading-snug">{currentDaySchedule.dinner}</h4>
            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
              Special Diet: {currentDaySchedule.specialDiet || 'Boiled eggs / Fruit bowl'}
            </p>
          </ElevatedCard>
        </div>
      ) : (
        <div className="py-12 text-center text-xs text-slate-400">No mess menu schedule found.</div>
      )}

      {/* Mess Timings & Notice Box */}
      <div className="p-5 rounded-3xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold shrink-0">
            <Utensils className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900">Dining Hall Sanitation & Hygiene Standards</h4>
            <p className="text-[11px] text-slate-500">
              Mess Committee food inspection verified weekly by Chief Medical Officer & Institutional Warden.
            </p>
          </div>
        </div>
        <PillButton
          variant="outline"
          size="sm"
          icon={<Printer className="w-3.5 h-3.5" />}
          onClick={() => window.print()}
        >
          Print Weekly Schedule
        </PillButton>
      </div>

      {/* Edit Day Menu Modal */}
      {showEditMessModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Utensils className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Edit {selectedMessDay} Menu</h3>
                  <p className="text-xs text-slate-500">Update meal items and special nutritional items</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEditMessModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMessDay} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Breakfast Menu (07:30 - 09:00 AM)</label>
                <input
                  type="text"
                  required
                  value={messEditForm.breakfast}
                  onChange={(e) => setMessEditForm({ ...messEditForm, breakfast: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Lunch Menu (12:30 - 02:30 PM)</label>
                <input
                  type="text"
                  required
                  value={messEditForm.lunch}
                  onChange={(e) => setMessEditForm({ ...messEditForm, lunch: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Evening Snacks (05:00 - 06:00 PM)</label>
                <input
                  type="text"
                  required
                  value={messEditForm.snacks}
                  onChange={(e) => setMessEditForm({ ...messEditForm, snacks: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Dinner Menu (08:00 - 09:30 PM)</label>
                <input
                  type="text"
                  required
                  value={messEditForm.dinner}
                  onChange={(e) => setMessEditForm({ ...messEditForm, dinner: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Special Diet / Extra Nutrition</label>
                <input
                  type="text"
                  value={messEditForm.specialDiet}
                  onChange={(e) => setMessEditForm({ ...messEditForm, specialDiet: e.target.value })}
                  placeholder="e.g. Boiled eggs / Fruit bowl / Herbal tea"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowEditMessModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submittingMess}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submittingMess ? 'Saving...' : 'Save Changes'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default HostelMessPage;
