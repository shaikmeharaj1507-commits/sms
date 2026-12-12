import React, { useState, useEffect, useCallback } from 'react';
import { StatCard } from '../../components/ui/StatCard';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { HeartPulse, ShieldAlert, ClipboardList, CheckCircle2, Plus, Stethoscope } from 'lucide-react';
import API from '../../services/api';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';

export const NurseDashboard: React.FC = () => {
  const [data, setData] = useState<any>({
    stats: {
      restingCount: 0,
      pickupAlertsCount: 0,
      todayVisitsCount: 0,
      profilesCount: 0,
    },
    visits: [],
    profiles: [],
    students: [],
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [visitForm, setVisitForm] = useState({
    studentId: '',
    symptoms: '',
    temperature: '',
    treatmentGiven: '',
    disposition: 'RESTING_IN_CLINIC',
  });
  const [profileForm, setProfileForm] = useState({
    studentId: '',
    bloodGroup: 'O+',
    allergies: '',
    chronicConditions: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  const flash = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchHealth = useCallback(async () => {
    try {
      const res = await API.get('/health/overview');
      if (res.data?.data) {
        const d = res.data.data;
        setData(d);
        if (d.students?.length > 0) {
          setVisitForm((p) => ({ ...p, studentId: p.studentId || d.students[0]._id }));
          setProfileForm((p) => ({ ...p, studentId: p.studentId || d.students[0]._id }));
        }
      }
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to load infirmary records.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHealth();
  }, [fetchHealth]);

  useRealtimeSync(['health_updated', 'student_updated'], () => {
    void fetchHealth();
  });

  const handleLogVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await API.post('/health/visits', visitForm);
      flash(res.data?.message || 'Infirmary visit recorded.');
      setVisitForm((p) => ({ ...p, symptoms: '', temperature: '', treatmentGiven: '' }));
      await fetchHealth();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not log visit.', 'error');
    }
  };

  const handleMarkReturned = async (visitId: string) => {
    try {
      const res = await API.patch(`/health/visits/${visitId}`, { disposition: 'RETURNED_TO_CLASS' });
      flash(res.data?.message || 'Student cleared to class.');
      await fetchHealth();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Could not update visit.', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileForm.studentId) return;
    try {
      const res = await API.put(`/health/profiles/${profileForm.studentId}`, profileForm);
      flash(res.data?.message || 'Student medical profile updated.');
      await fetchHealth();
    } catch (err: any) {
      flash(err.response?.data?.message || 'Failed to save medical profile.', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Campus Infirmary &amp; Nurse Station</h1>
        <p className="text-xs font-semibold text-slate-500 mt-1">
          Privacy-scoped medical records, live clinic logs &amp; instant parent pickup notifications
        </p>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
            toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard title="Resting in Clinic" value={loading ? '...' : String(data.stats.restingCount)} icon={<Stethoscope className="w-5 h-5" />} badgeText="Active" colorScheme="blue" />
        <StatCard title="Parent Pickup Alerts" value={loading ? '...' : String(data.stats.pickupAlertsCount)} icon={<ShieldAlert className="w-5 h-5" />} badgeText="Urgent" colorScheme="amber" />
        <StatCard title="Today Clinic Visits" value={loading ? '...' : String(data.stats.todayVisitsCount)} icon={<HeartPulse className="w-5 h-5" />} badgeText="Today" colorScheme="green" />
        <StatCard title="Health Profiles" value={loading ? '...' : String(data.stats.profilesCount)} icon={<ClipboardList className="w-5 h-5" />} badgeText="On File" colorScheme="indigo" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <ElevatedCard title="Log Infirmary Visit" subtitle="Urgent dispositions alert only that student's verified Parent &amp; staff">
            {data.students.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No active enrolled students found.</p>
            ) : (
              <form onSubmit={handleLogVisit} className="space-y-3 text-xs mt-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student</label>
                  <select
                    value={visitForm.studentId}
                    onChange={(e) => setVisitForm({ ...visitForm, studentId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    {data.students.map((s: any) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.gradeClass || 'Student'}{s.rollNo ? ` • Roll ${s.rollNo}` : ''})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Symptoms *"
                    value={visitForm.symptoms}
                    onChange={(e) => setVisitForm({ ...visitForm, symptoms: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    placeholder="Temp / Vitals (e.g. 100.4°F)"
                    value={visitForm.temperature}
                    onChange={(e) => setVisitForm({ ...visitForm, temperature: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <input
                  type="text"
                  placeholder="First-aid / Medication given"
                  value={visitForm.treatmentGiven}
                  onChange={(e) => setVisitForm({ ...visitForm, treatmentGiven: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
                <select
                  value={visitForm.disposition}
                  onChange={(e) => setVisitForm({ ...visitForm, disposition: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  <option value="RESTING_IN_CLINIC">Resting in Clinic</option>
                  <option value="RETURNED_TO_CLASS">Returned to Class</option>
                  <option value="PARENT_PICKUP_REQUIRED">Parent Pickup Required (Sends Live Alert)</option>
                  <option value="HOSPITAL_REFERRAL">Hospital Referral (Urgent Alert)</option>
                </select>
                <PillButton type="submit" variant="green" size="md" className="w-full" icon={<Plus className="w-4 h-4" />}>
                  Save Clinic Entry
                </PillButton>
              </form>
            )}
          </ElevatedCard>

          <ElevatedCard title="Update Student Health Profile" subtitle="Blood group, allergies &amp; emergency contact">
            {data.students.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No students available yet.</p>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-3 text-xs mt-2">
                <select
                  value={profileForm.studentId}
                  onChange={(e) => setProfileForm({ ...profileForm, studentId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {data.students.map((s: any) => (
                    <option key={s._id} value={s._id}>{s.name} ({s.gradeClass || '-'})</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Blood Group (O+, A+...)"
                    value={profileForm.bloodGroup}
                    onChange={(e) => setProfileForm({ ...profileForm, bloodGroup: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <input
                    type="text"
                    placeholder="Allergies (comma separated)"
                    value={profileForm.allergies}
                    onChange={(e) => setProfileForm({ ...profileForm, allergies: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Emergency Contact Phone"
                  value={profileForm.emergencyContactPhone}
                  onChange={(e) => setProfileForm({ ...profileForm, emergencyContactPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
                <PillButton type="submit" variant="blue" size="md" className="w-full">
                  Save Medical Profile
                </PillButton>
              </form>
            )}
          </ElevatedCard>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <ElevatedCard title="Recent Infirmary Visits" subtitle="Live real-time clinic check-ins">
            {data.visits.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No infirmary visits logged yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs mt-2">
                {data.visits.map((v: any) => (
                  <div key={v._id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-black text-slate-900">
                        {v.studentName} ({v.gradeClass || '-'})
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Symptoms: {v.symptoms} {v.temperature ? `• ${v.temperature}` : ''} {v.treatmentGiven ? `• Tx: ${v.treatmentGiven}` : ''}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(v.checkInAt).toLocaleString('en-IN')} • Nurse: {v.attendedBy || 'Clinic'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={v.disposition === 'RETURNED_TO_CLASS' ? 'green' : v.disposition === 'RESTING_IN_CLINIC' ? 'blue' : 'amber'}>
                        {v.disposition.replace(/_/g, ' ')}
                      </Badge>
                      {v.disposition !== 'RETURNED_TO_CLASS' && (
                        <button
                          type="button"
                          onClick={() => void handleMarkReturned(v._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Clear to Class
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ElevatedCard>
        </div>
      </div>
    </div>
  );
};
