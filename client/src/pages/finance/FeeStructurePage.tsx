import React, { useState, useEffect } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Building2,
  Plus,
  Trash2,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export const FeeStructurePage: React.FC = () => {
  const { user } = useAuth();
  const canManageSlabs = Boolean(
    user && ['INSTITUTION_ADMIN', 'SUPER_ADMIN', 'PRINCIPAL'].includes(String(user.role).toUpperCase())
  );

  const [structures, setStructures] = useState<any[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const currentAcademicYear = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
  const [form, setForm] = useState({
    name: '',
    academicYear: currentAcademicYear,
    gradeClass: '',
    frequency: 'ANNUAL',
    dueDate: new Date().toISOString().split('T')[0],
    lateFinePerDay: 50,
    heads: [
      { name: 'Tuition Fee', amount: 0 },
    ],
  });

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchStructures = async () => {
    setLoading(true);
    try {
      const [feeRes, clsRes] = await Promise.allSettled([
        API.get('/finance/fee-structures'),
        API.get('/academics/classes'),
      ]);
      if (feeRes.status === 'fulfilled') {
        setStructures(feeRes.value.data?.data || []);
      } else {
        showToast('Failed to fetch fee structures', 'error');
      }
      if (clsRes.status === 'fulfilled') {
        const list = clsRes.value.data?.classes || clsRes.value.data?.data || [];
        setClasses(
          Array.from(
            new Set(list.map((c: any) => String(c.name || c.gradeClass || '').trim()).filter(Boolean))
          )
        );
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to fetch fee structures', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStructures();

    const handleSync = () => fetchStructures();
    window.addEventListener('focus', handleSync);
    window.addEventListener('eduos_fee_structures_updated', handleSync);
    window.addEventListener('storage', handleSync);
    const timer = setInterval(fetchStructures, 15000);

    return () => {
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('eduos_fee_structures_updated', handleSync);
      window.removeEventListener('storage', handleSync);
      clearInterval(timer);
    };
  }, []);

  const handleAddHead = () => {
    setForm({
      ...form,
      heads: [...form.heads, { name: '', amount: 1000 }],
    });
  };

  const handleRemoveHead = (idx: number) => {
    setForm({
      ...form,
      heads: form.heads.filter((_, i) => i !== idx),
    });
  };

  const handleHeadChange = (idx: number, field: string, val: any) => {
    const updated = [...form.heads];
    updated[idx] = { ...updated[idx], [field]: val };
    setForm({ ...form, heads: updated });
  };

  const totalCalculatedAmount = form.heads.reduce((sum, h) => sum + (Number(h.amount) || 0), 0);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast('Fee structure plan name is required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await API.post('/finance/fee-structures', form);
      showToast(res.data?.message || 'Fee structure uploaded successfully!');
      setShowCreateModal(false);
      setForm({
        name: '',
        academicYear: currentAcademicYear,
        gradeClass: '',
        frequency: 'ANNUAL',
        dueDate: new Date().toISOString().split('T')[0],
        lateFinePerDay: 50,
        heads: [{ name: 'Tuition Fee', amount: 0 }],
      });
      localStorage.setItem('eduos_fee_sync_ts', String(Date.now()));
      window.dispatchEvent(new Event('eduos_fee_structures_updated'));
      fetchStructures();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to create fee structure.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteStructure = async (id: string) => {
    if (!window.confirm('Delete this institutional fee structure?')) return;
    try {
      const res = await API.delete(`/finance/fee-structures/${id}`);
      showToast(res.data?.message || 'Structure removed.');
      fetchStructures();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to delete structure.', 'error');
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
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Institutional Fee Structure</h1>
            <p className="text-xs text-slate-500 font-semibold mt-0.5">
              Live fee structures uploaded by Institution Administration (INR ₹)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <PillButton
            variant="outline"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchStructures}
          >
            Refresh
          </PillButton>
          {canManageSlabs && (
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setShowCreateModal(true)}
            >
              Upload Fee Structure
            </PillButton>
          )}
        </div>
      </div>

      {/* Fee Slabs Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading fee structures...</div>
      ) : structures.length === 0 ? (
        <div className="py-12 text-center space-y-2 text-slate-500 bg-white rounded-3xl border border-slate-100 p-8">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-800">No fee structures uploaded by Administration yet.</p>
          <p className="text-xs text-slate-400">
            {canManageSlabs
              ? 'Click "Upload Fee Structure" above to publish a fee plan.'
              : 'Fee plans uploaded by the Institution Admin will appear here automatically.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {structures.map((tier) => (
            <ElevatedCard key={tier._id} hoverable className="p-6 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md">
                      {tier.gradeClass}
                    </span>
                    <h3 className="text-sm font-black text-slate-900 mt-1 leading-snug">{tier.name}</h3>
                    <p className="text-[11px] font-semibold text-slate-400">{tier.academicYear} • {tier.frequency}</p>
                  </div>
                  <Badge variant="blue" size="sm">Active</Badge>
                </div>

                {/* Itemized Dues */}
                <div className="py-3 space-y-1.5 text-xs divide-y divide-slate-50">
                  {tier.heads && tier.heads.map((h: any, i: number) => (
                    <div key={i} className="flex justify-between py-1 text-slate-600">
                      <span>{h.name}</span>
                      <span className="font-bold text-slate-800">₹{Number(h.amount).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Fee (INR)</span>
                    <span className="text-lg font-black text-slate-900">
                      ₹{(tier.totalAmount || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400 block text-right">
                      Due: {tier.dueDate}
                      <span className="block text-amber-700 font-semibold">Fine: ₹{tier.lateFinePerDay}/day</span>
                    </span>
                    {canManageSlabs && (
                      <button
                        type="button"
                        onClick={() => handleDeleteStructure(tier._id)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Fee Structure"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </ElevatedCard>
          ))}
        </div>
      )}

      {/* Define New Fee Slab Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Define Institutional Fee Slab</h3>
                  <p className="text-xs text-slate-500">Configure class-level tuition, lab, and exam components</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fee Structure Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Grade 10 Composite Annual Fee"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Class *</label>
                  <input
                    type="text"
                    required
                    list="fee-structure-classes"
                    placeholder="Enter or select class"
                    value={form.gradeClass}
                    onChange={(e) => setForm({ ...form, gradeClass: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                  />
                  <datalist id="fee-structure-classes">
                    {Array.from(new Set([...classes, ...structures.map((s) => s.gradeClass)].filter(Boolean))).map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Frequency</label>
                  <select
                    value={form.frequency}
                    onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="ANNUAL">Annual</option>
                    <option value="SEMESTER">Semester</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>

              {/* Dynamic Fee Heads */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Itemized Fee Heads</span>
                  <button
                    type="button"
                    onClick={handleAddHead}
                    className="text-[11px] font-bold text-emerald-600 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Head
                  </button>
                </div>

                {form.heads.map((head, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Head Name (e.g. Lab Fee)"
                      value={head.name}
                      onChange={(e) => handleHeadChange(idx, 'name', e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
                    />
                    <input
                      type="number"
                      placeholder="Amount"
                      min="0"
                      value={head.amount}
                      onChange={(e) => handleHeadChange(idx, 'amount', Number(e.target.value))}
                      className="w-28 px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-mono font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveHead(idx)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                <div className="pt-2 flex justify-between font-bold text-slate-900 text-xs">
                  <span>Calculated Total Annual Fee:</span>
                  <span className="text-sm font-black text-emerald-800">₹{totalCalculatedAmount.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  disabled={submitting}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submitting ? 'Saving...' : 'Establish Fee Slab'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default FeeStructurePage;
