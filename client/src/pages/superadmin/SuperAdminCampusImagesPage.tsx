import React, { useState, useEffect, useCallback } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
  Edit3,
  Trash2,
  Image as ImageIcon,
  School,
  Sparkles,
  RotateCcw,
  X,
  Save,
  Eye,
} from 'lucide-react';
import API from '../../services/api';
import { prepareCampusImageFile } from '../../utils/imageUpload';

interface OverviewImageMeta {
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  uploadedAt?: string;
  uploadedBy?: string;
}

interface OverviewCampusImageEntry {
  _id: string;
  schoolName: string;
  schoolCode?: string;
  institutionId?: string | null;
  imageUrl: string;
  meta?: OverviewImageMeta;
  isActiveOnOverview?: boolean;
}

interface EnrolledInstitution {
  _id: string;
  name: string;
  code: string;
}

export const SuperAdminCampusImagesPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [images, setImages] = useState<OverviewCampusImageEntry[]>([]);
  const [institutions, setInstitutions] = useState<EnrolledInstitution[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Upload Draft State
  const [selectedInstId, setSelectedInstId] = useState<string>('');
  const [schoolNameInput, setSchoolNameInput] = useState<string>('');
  const [draftUrl, setDraftUrl] = useState<string>('');
  const [draftMeta, setDraftMeta] = useState<OverviewImageMeta | null>(null);
  const [activateOnUpload, setActivateOnUpload] = useState<boolean>(true);

  // Edit Modal State
  const [editingEntry, setEditingEntry] = useState<OverviewCampusImageEntry | null>(null);
  const [editSchoolName, setEditSchoolName] = useState<string>('');
  const [editInstId, setEditInstId] = useState<string>('');
  const [editImageUrl, setEditImageUrl] = useState<string>('');
  const [editMeta, setEditMeta] = useState<OverviewImageMeta | null>(null);
  const [editSetActive, setEditSetActive] = useState<boolean>(false);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  const showToast = (type: 'success' | 'error', msg: string) => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 3500);
  };

  const fetchGallery = useCallback(async () => {
    try {
      const res = await API.get('/super-admin/overview-campus-images');
      setImages(res.data?.images || []);
      setInstitutions(res.data?.institutions || []);
    } catch (err: any) {
      showToast('error', err.response?.data?.message || 'Unable to load school overview images.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGallery();
  }, [fetchGallery]);

  const activeEntry = images.find((img) => img.isActiveOnOverview) || null;

  const handleSelectInstitution = (instId: string) => {
    setSelectedInstId(instId);
    const matched = institutions.find((i) => i._id === instId);
    if (matched) {
      setSchoolNameInput(matched.name);
    } else if (!instId) {
      setSchoolNameInput('');
    }
  };

  const handlePickUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const prepared = await prepareCampusImageFile(file);
      setDraftUrl(prepared.dataUrl);
      setDraftMeta(prepared.meta);
    } catch (err: any) {
      showToast('error', err.message || 'Unable to process image file.');
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftUrl) {
      showToast('error', 'Please select a PNG, JPG, JPEG, or WEBP school image first.');
      return;
    }
    setSubmitting(true);
    try {
      const matched = institutions.find((i) => i._id === selectedInstId);
      const res = await API.post('/super-admin/overview-campus-images', {
        imageUrl: draftUrl,
        institutionId: selectedInstId || null,
        schoolName: schoolNameInput.trim() || matched?.name || 'Edu Sync AI Showcase Campus',
        schoolCode: matched?.code || '',
        meta: draftMeta,
        setActive: activateOnUpload,
      });
      setImages(res.data?.images || []);
      setDraftUrl('');
      setDraftMeta(null);
      setSelectedInstId('');
      setSchoolNameInput('');
      window.dispatchEvent(new Event('eduos_institution_settings_updated'));
      showToast('success', res.data?.message || 'School overview image uploaded!');
    } catch (err: any) {
      showToast('error', err.response?.data?.message || 'Failed to upload school image.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateForOverview = async (entry: OverviewCampusImageEntry) => {
    setBusyId(entry._id);
    try {
      const res = await API.patch(`/super-admin/overview-campus-images/${entry._id}/select`);
      setImages(res.data?.images || []);
      window.dispatchEvent(new Event('eduos_institution_settings_updated'));
      showToast('success', res.data?.message || `"${entry.schoolName}" is now live on the Main Overview Page!`);
    } catch (err: any) {
      showToast('error', err.response?.data?.message || 'Failed to update main overview selection.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteEntry = async (entry: OverviewCampusImageEntry) => {
    setBusyId(entry._id);
    try {
      const res = await API.delete(`/super-admin/overview-campus-images/${entry._id}`);
      setImages(res.data?.images || []);
      window.dispatchEvent(new Event('eduos_institution_settings_updated'));
      showToast('success', res.data?.message || 'Image removed.');
    } catch (err: any) {
      showToast('error', err.response?.data?.message || 'Failed to delete school image.');
    } finally {
      setBusyId(null);
    }
  };

  const openEditModal = (entry: OverviewCampusImageEntry) => {
    setEditingEntry(entry);
    setEditSchoolName(entry.schoolName || '');
    setEditInstId(entry.institutionId ? String(entry.institutionId) : '');
    setEditImageUrl('');
    setEditMeta(null);
    setEditSetActive(Boolean(entry.isActiveOnOverview));
  };

  const handlePickEditFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const prepared = await prepareCampusImageFile(file);
      setEditImageUrl(prepared.dataUrl);
      setEditMeta(prepared.meta);
    } catch (err: any) {
      showToast('error', err.message || 'Unable to process replacement image.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setSavingEdit(true);
    try {
      const matched = institutions.find((i) => i._id === editInstId);
      const res = await API.put(`/super-admin/overview-campus-images/${editingEntry._id}`, {
        institutionId: editInstId || null,
        schoolName: editSchoolName.trim() || matched?.name || editingEntry.schoolName,
        schoolCode: matched?.code || '',
        imageUrl: editImageUrl || undefined,
        meta: editMeta || undefined,
        setActive: editSetActive,
      });
      setImages(res.data?.images || []);
      setEditingEntry(null);
      window.dispatchEvent(new Event('eduos_institution_settings_updated'));
      showToast('success', res.data?.message || 'School overview image updated!');
    } catch (err: any) {
      showToast('error', err.response?.data?.message || 'Failed to save changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#078653] mx-auto" />
        <p className="text-xs font-bold text-[#64748B]">Loading Overview Campus Images...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl pb-10">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold shadow-2xl border ${
            toast.type === 'success'
              ? 'bg-[#292D32] text-white border-[#078653]'
              : 'bg-rose-900 text-white border-rose-500/60'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#D1FAE5]" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-300" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#292D32]">Overview Campus Images</h1>
          <p className="text-xs font-semibold text-[#64748B] mt-1">
            Super Admin Exclusive Control: Upload, edit, and select which school campus photograph renders on the Main Overview Page.
          </p>
        </div>
        <a
          href="/explore"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#078653] border border-[#A7F3D0] text-xs font-extrabold transition-colors self-start sm:self-auto"
        >
          <Eye className="w-3.5 h-3.5" /> Preview Main Overview Page
        </a>
      </div>

      {/* Live Overview Preview & Upload Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Upload New School Photo */}
        <ElevatedCard
          className="lg:col-span-7"
          title="Upload School Image for Main Overview"
          subtitle="Upload a PNG, JPG, JPEG, or WEBP photograph (Super Admin only)"
        >
          <form onSubmit={handleUploadSubmit} className="space-y-4 text-xs mt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-bold text-[#292D32] mb-1">Assign to Enrolled School (Optional)</label>
                <div className="relative">
                  <School className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={selectedInstId}
                    onChange={(e) => handleSelectInstitution(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-[#078653] bg-white text-[#292D32] font-medium"
                  >
                    <option value="">General Platform Showcase</option>
                    {institutions.map((inst) => (
                      <option key={inst._id} value={inst._id}>
                        {inst.name} ({inst.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#292D32] mb-1">School / Campus Label</label>
                <input
                  type="text"
                  placeholder="e.g. Green Valley Public School"
                  value={schoolNameInput}
                  onChange={(e) => setSchoolNameInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-[#078653]"
                />
              </div>
            </div>

            <div className="rounded-2xl border-2 border-dashed border-[#A7F3D0] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="w-full sm:w-52 h-32 rounded-xl overflow-hidden bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0">
                {draftUrl ? (
                  <img src={draftUrl} alt="Upload preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center text-[#64748B] space-y-1 px-3">
                    <ImageIcon className="w-6 h-6 text-[#078653] mx-auto" />
                    <p className="text-[11px] font-semibold">Live preview before saving</p>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-2.5 text-center sm:text-left">
                <p className="text-[11px] text-[#64748B] leading-relaxed">
                  Accepted: <strong>PNG, JPG, JPEG, WEBP</strong>. Preserves quality cleanly across Desktop, Tablet, and Mobile views.
                </p>
                {draftMeta?.fileName && (
                  <p className="text-[11px] font-bold text-[#078653]">
                    Selected: {draftMeta.fileName}
                    {draftMeta.width && draftMeta.height ? ` (${draftMeta.width}x${draftMeta.height}px)` : ''}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#078653] hover:bg-[#066d43] text-white font-bold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    {draftUrl ? 'Choose Another File' : 'Choose School Photo'}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handlePickUploadFile}
                    />
                  </label>
                  {draftUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftUrl('');
                        setDraftMeta(null);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#292D32] font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#292D32] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activateOnUpload}
                  onChange={(e) => setActivateOnUpload(e.target.checked)}
                  className="rounded accent-[#078653]"
                />
                Show on Main Overview Page immediately after upload
              </label>

              <PillButton
                type="submit"
                variant="green"
                size="sm"
                icon={submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                disabled={!draftUrl || submitting}
              >
                {submitting ? 'Uploading...' : 'Upload School Image'}
              </PillButton>
            </div>
          </form>
        </ElevatedCard>

        {/* Currently Active Overview Image Card */}
        <ElevatedCard
          className="lg:col-span-5"
          title="Live on Main Overview Page"
          subtitle={activeEntry ? `Currently displaying: ${activeEntry.schoolName}` : 'Showing built-in default campus image'}
        >
          <div className="space-y-3 mt-2">
            <div className="relative rounded-2xl overflow-hidden border border-[#A7F3D0] bg-[#ECFDF5] h-52">
              <img
                src={activeEntry?.imageUrl || '/default-campus.jpg'}
                alt="Currently Active Overview"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#078653] text-white text-[10px] font-extrabold shadow-md">
                <Sparkles className="w-3 h-3" /> {activeEntry ? 'Active on Overview' : 'Default Image'}
              </span>
            </div>
            {activeEntry ? (
              <div className="flex items-center justify-between text-xs pt-1">
                <div>
                  <p className="font-black text-[#292D32]">{activeEntry.schoolName}</p>
                  {activeEntry.schoolCode && (
                    <p className="text-[11px] font-mono text-[#078653]">{activeEntry.schoolCode}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openEditModal(activeEntry)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#078653] text-[#292D32] font-bold text-xs cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#078653]" /> Edit Active
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-[#64748B]">
                Upload a school image on the left or click <strong>Select for Overview</strong> on any uploaded image below.
              </p>
            )}
          </div>
        </ElevatedCard>
      </div>

      {/* Saved School Images Gallery */}
      <ElevatedCard
        title="Uploaded School Overview Gallery"
        subtitle="Select which uploaded image appears on the Main Overview Page, or edit/replace existing images"
      >
        {images.length === 0 ? (
          <div className="py-12 text-center text-xs font-semibold text-[#64748B] space-y-2">
            <ImageIcon className="w-8 h-8 text-[#078653] mx-auto opacity-70" />
            <p>No custom school overview images uploaded yet. Use the upload form above to add your first campus photo.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-3">
            {images.map((item) => {
              const isBusy = busyId === item._id;
              return (
                <div
                  key={item._id}
                  className={`rounded-2xl overflow-hidden border transition-all flex flex-col justify-between bg-white ${
                    item.isActiveOnOverview
                      ? 'border-[#078653] ring-2 ring-[#D1FAE5] shadow-md'
                      : 'border-[#E2E8F0] hover:border-[#A7F3D0] shadow-xs'
                  }`}
                >
                  <div className="relative h-44 bg-[#F8FAFC] overflow-hidden">
                    <img src={item.imageUrl} alt={item.schoolName} className="w-full h-full object-cover" />
                    {item.isActiveOnOverview && (
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#078653] text-white text-[10px] font-extrabold shadow-md">
                        Selected for Overview
                      </span>
                    )}
                    {item.schoolCode && (
                      <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#292D32]/90 text-white font-mono text-[10px] font-bold">
                        {item.schoolCode}
                      </span>
                    )}
                  </div>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between text-xs">
                    <div>
                      <h3 className="text-sm font-black text-[#292D32] truncate">{item.schoolName}</h3>
                      <p className="text-[11px] text-[#64748B] mt-0.5 truncate">
                        {item.meta?.fileName || 'campus-photo'}
                        {item.meta?.width && item.meta?.height ? ` · ${item.meta.width}x${item.meta.height}px` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0]">
                      {!item.isActiveOnOverview ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleActivateForOverview(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#078653] hover:bg-[#066d43] text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Select for Overview
                        </button>
                      ) : (
                        <span className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-[#D1FAE5] text-[#078653] font-extrabold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Live on Overview
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditModal(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#ECFDF5] border border-[#E2E8F0] text-[#292D32] font-bold text-[11px] cursor-pointer"
                        title="Edit School Label or Replace Photo"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#078653]" /> Edit
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteEntry(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[11px] cursor-pointer"
                        title="Remove Image"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ElevatedCard>

      {/* Edit / Replace Modal (Super Admin Only) */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-[#292D32]/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-[#E2E8F0] space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-base font-black text-[#292D32]">Edit Overview Campus Image</h3>
                <p className="text-[11px] text-[#64748B]">Replace photo or update school assignment</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC] h-48 flex items-center justify-center">
                <img
                  src={editImageUrl || editingEntry.imageUrl}
                  alt="Edit preview"
                  className="w-full h-full object-cover"
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#292D32] hover:bg-[#1E2226] text-white font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Replace Photograph (PNG/JPG/WEBP)
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handlePickEditFile}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#292D32] mb-1">Enrolled School</label>
                  <select
                    value={editInstId}
                    onChange={(e) => {
                      setEditInstId(e.target.value);
                      const m = institutions.find((i) => i._id === e.target.value);
                      if (m) setEditSchoolName(m.name);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-[#078653] bg-white"
                  >
                    <option value="">General Showcase</option>
                    {institutions.map((inst) => (
                      <option key={inst._id} value={inst._id}>
                        {inst.name} ({inst.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#292D32] mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={editSchoolName}
                    onChange={(e) => setEditSchoolName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-[#078653]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-bold text-[#292D32] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editSetActive}
                  onChange={(e) => setEditSetActive(e.target.checked)}
                  className="rounded accent-[#078653]"
                />
                Show on Main Overview Page
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setEditingEntry(null)}>
                  Cancel
                </PillButton>
                <PillButton
                  type="submit"
                  variant="green"
                  size="sm"
                  icon={savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  disabled={savingEdit}
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
