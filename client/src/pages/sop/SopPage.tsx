import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, Edit3, FileDown, Plus, Save, ShieldCheck, Trash2, X } from 'lucide-react';
import { jsPDF } from 'jspdf';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { drawPdfTable, stampPdfFooters } from '../../utils/pdfTable';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';

interface SopRuleItem {
  _id?: string;
  title: string;
  category: string;
  description: string;
  updatedBy?: string;
  updatedAt?: string;
}

const RULE_CATEGORIES = [
  'General',
  'Academic',
  'Attendance',
  'Safety & Safeguarding',
  'Discipline & Conduct',
  'Faculty & Staff',
  'Hostel & Transport',
];

export const SopPage: React.FC = () => {
  const { user } = useAuth();
  const canEdit = user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL';
  const [sop, setSop] = useState<{
    title: string;
    content: string;
    rules: SopRuleItem[];
    updatedAt: string;
    updatedBy: string;
    institution: { name: string; logo: string; address: string };
  }>({
    title: 'School Standard Operating Procedures',
    content: '',
    rules: [],
    updatedAt: '',
    updatedBy: '',
    institution: { name: '', logo: '', address: '' },
  });
  const [draft, setDraft] = useState({ title: '', content: '' });
  const [editing, setEditing] = useState(false);

  // Create / Edit Individual Rule State
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleForm, setRuleForm] = useState({ title: '', category: 'General', description: '' });
  const [savingRule, setSavingRule] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const broadcastSopSync = () => {
    localStorage.setItem('eduos_sop_sync_ts', String(Date.now()));
    window.dispatchEvent(new Event('eduos_sop_updated'));
  };

  const load = useCallback(async () => {
    try {
      const response = await API.get('/sop');
      const data = response.data?.data;
      if (data) {
        const next = {
          title: data.title || 'School Standard Operating Procedures',
          content: data.content || '',
          rules: Array.isArray(data.rules) ? data.rules : [],
          updatedAt: data.updatedAt || '',
          updatedBy: data.updatedBy || '',
          institution: data.institution || { name: '', logo: '', address: '' },
        };
        setSop(next);
        setDraft({ title: next.title, content: next.content });
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Could not load this institution's SOP.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const onLocalSync = () => void load();
    window.addEventListener('eduos_sop_updated', onLocalSync);
    return () => window.removeEventListener('eduos_sop_updated', onLocalSync);
  }, [load]);

  useRealtimeSync(['sop_updated'], () => {
    void load();
  });

  // Parse numbered sections cleanly so every heading stands out darker than body content
  const parsedSections = useMemo(() => {
    if (!sop.content) return [];
    const blocks = sop.content.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
    return blocks.map((block, idx) => {
      const lines = block.split('\n');
      const firstLine = lines[0]?.trim() || `Policy ${idx + 1}`;
      const body = lines.slice(1).join('\n').trim();
      if (body) return { heading: firstLine, body };
      return { heading: `Section ${idx + 1}`, body: firstLine };
    });
  }, [sop.content]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await API.put('/sop', draft);
      setEditing(false);
      setMessage('School SOP saved & synced across all portals.');
      broadcastSopSync();
      await load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to save the SOP.');
    } finally {
      setSaving(false);
    }
  };

  const openCreateRuleModal = () => {
    setEditingRuleId(null);
    setRuleForm({ title: '', category: 'General', description: '' });
    setShowRuleModal(true);
  };

  const openEditRuleModal = (rule: SopRuleItem) => {
    setEditingRuleId(rule._id || null);
    setRuleForm({
      title: rule.title || '',
      category: rule.category || 'General',
      description: rule.description || '',
    });
    setShowRuleModal(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRule(true);
    setError('');
    setMessage('');
    try {
      if (editingRuleId) {
        const res = await API.put(`/sop/rules/${editingRuleId}`, ruleForm);
        setMessage(res.data?.message || 'Rule updated across all portals.');
      } else {
        const res = await API.post('/sop/rules', ruleForm);
        setMessage(res.data?.message || 'New rule created & published to all roles.');
      }
      setShowRuleModal(false);
      broadcastSopSync();
      await load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not save rule.');
    } finally {
      setSavingRule(false);
    }
  };

  const handleDeleteRule = async (rule: SopRuleItem) => {
    if (!rule._id || !window.confirm(`Delete rule "${rule.title}"?`)) return;
    setError('');
    setMessage('');
    try {
      await API.delete(`/sop/rules/${rule._id}`);
      setMessage(`Rule "${rule.title}" removed & synced.`);
      broadcastSopSync();
      await load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete rule.');
    }
  };

  const handleExportPdf = () => {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const branding = getActiveInstitutionBranding();
    const instName = String(sop.institution.name || branding.name || 'CAMPUS INSTITUTION').toUpperCase();

    const drawBanner = () => {
      pdf.setFillColor(6, 78, 59);
      pdf.rect(0, 0, 210, 25, 'F');
      pdf.setFillColor(7, 134, 83);
      pdf.rect(0, 25, 210, 1.5, 'F');
      const hasLogo = tryAddLogoToPdf(pdf, sop.institution.logo || branding.logo, 14, 3.5, 18, 18);
      const centerX = hasLogo ? 114 : 105;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12.5);
      pdf.setTextColor(255, 255, 255);
      pdf.text(`${instName} - SCHOOL SOP & RULES`, centerX, 11, {
        align: 'center',
        maxWidth: hasLogo ? 142 : 180,
      });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text(`${sop.title} | Printed: ${new Date().toLocaleDateString('en-IN')}`, centerX, 18.5, {
        align: 'center',
        maxWidth: hasLogo ? 142 : 180,
      });
      return 33;
    };

    let y = drawBanner();

    if (sop.rules.length > 0) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`Institution Rules (${sop.rules.length})`, 14, y);

      y = drawPdfTable(pdf, {
        startY: y + 3.5,
        marginX: 14,
        tableWidth: 182,
        columns: [
          { header: '#', width: 12, align: 'center' },
          { header: 'Category', width: 34, align: 'left', bold: true },
          { header: 'Rule Heading', width: 48, align: 'left', bold: true },
          { header: 'Rule Details', width: 88, align: 'left' },
        ],
        rows: sop.rules.map((r, idx) => [
          String(idx + 1),
          r.category || 'General',
          r.title,
          r.description,
        ]),
        headerFillColor: [15, 23, 42],
        zebraFillColor: [248, 250, 252],
        fontSize: 8.4,
        headerFontSize: 8,
        cellPaddingX: 2.5,
        cellPaddingY: 2.8,
        bottomMargin: 18,
        onNewPage: () => drawBanner(),
      });
      y += 9;
    }

    if (parsedSections.length > 0) {
      if (y > 235) {
        pdf.addPage();
        y = drawBanner();
      }
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text('Standard Operating Procedures (Core Sections)', 14, y);

      drawPdfTable(pdf, {
        startY: y + 3.5,
        marginX: 14,
        tableWidth: 182,
        columns: [
          { header: 'Section Heading', width: 58, align: 'left', bold: true },
          { header: 'Procedure & Guidance', width: 124, align: 'left' },
        ],
        rows: parsedSections.map((s) => [s.heading, s.body]),
        headerFillColor: [6, 78, 59],
        zebraFillColor: [248, 250, 252],
        fontSize: 8.4,
        headerFontSize: 8,
        cellPaddingX: 2.5,
        cellPaddingY: 2.8,
        bottomMargin: 18,
        onNewPage: () => drawBanner(),
      });
    }

    stampPdfFooters(pdf, `${sop.institution.name || 'Edu Sync AI'} - Official School SOP & Rules`, 14);
    pdf.save(`School_SOP_Rules_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <div className="w-full space-y-6 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-black text-[#0F172A] tracking-tight">School SOP &amp; Rules</h1>
          <p className="mt-1 text-sm font-semibold text-[#334155]">
            Live institution policies synced across every role at{' '}
            <span className="font-extrabold text-[#0F172A]">{sop.institution.name || 'your institution'}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            icon={<FileDown className="h-4 w-4" />}
            onClick={handleExportPdf}
          >
            Export PDF
          </PillButton>
          {canEdit && !editing && (
            <>
              <PillButton
                variant="outline"
                size="sm"
                icon={<Edit3 className="h-4 w-4" />}
                onClick={() => {
                  setDraft({ title: sop.title, content: sop.content });
                  setEditing(true);
                }}
              >
                Edit Core SOP
              </PillButton>
              <PillButton
                variant="green"
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={openCreateRuleModal}
              >
                Create Rule
              </PillButton>
            </>
          )}
        </div>
      </header>

      {message && (
        <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm font-bold text-emerald-900">
          {message}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-bold text-rose-900">
          {error}
        </div>
      )}

      {/* Custom Institution Rules Added by Admin */}
      {(sop.rules.length > 0 || canEdit) && (
        <ElevatedCard
          hoverable={false}
          className="border-slate-300"
          title="Institution Rules & Directives"
          subtitle="Published rules automatically reflect in real time across all staff, student, and parent portals"
        >
          {sop.rules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-2">
              <ShieldCheck className="w-8 h-8 text-[#078653] mx-auto" />
              <p className="text-sm font-bold text-[#0F172A]">No custom rules created yet.</p>
              <p className="text-xs font-medium text-[#334155]">
                Click &quot;Create Rule&quot; above to publish school-specific rules across all roles.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
              {sop.rules.map((rule, idx) => (
                <div
                  key={rule._id || idx}
                  className="p-4 rounded-2xl border border-slate-300 border-l-4 border-l-[#078653] bg-white shadow-xs flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <Badge variant="green" size="sm">
                          {rule.category || 'General'}
                        </Badge>
                        <h3 className="text-base font-black text-[#0F172A] leading-snug">
                          {idx + 1}. {rule.title}
                        </h3>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditRuleModal(rule)}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-[#078653] hover:bg-[#ECFDF5] transition-colors cursor-pointer"
                            title="Edit Rule"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRule(rule)}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Rule"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-sm font-medium text-[#334155] leading-relaxed whitespace-pre-wrap">
                      {rule.description}
                    </p>
                  </div>
                  {rule.updatedAt && (
                    <p className="text-[11px] font-semibold text-[#475569] border-t border-slate-200 pt-2">
                      Updated {new Date(rule.updatedAt).toLocaleDateString('en-IN')}
                      {rule.updatedBy ? ` • by ${rule.updatedBy}` : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </ElevatedCard>
      )}

      {/* Main School SOP Document */}
      <ElevatedCard hoverable={false} className="border-slate-300">
        {loading ? (
          <p className="py-8 text-center text-sm font-semibold text-[#334155]">Loading institution rules…</p>
        ) : editing ? (
          <form onSubmit={save} className="space-y-4">
            <label className="block text-sm font-black text-[#0F172A]">
              Title
              <input
                required
                maxLength={160}
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-bold text-[#0F172A] focus:outline-none focus:border-[#078653]"
              />
            </label>
            <label className="block text-sm font-black text-[#0F172A]">
              Policies and role guidance
              <textarea
                required
                maxLength={50000}
                rows={18}
                value={draft.content}
                onChange={(event) => setDraft({ ...draft, content: event.target.value })}
                placeholder={'Enter school-wide procedures and rules.\n\nUse headings and numbered steps to keep guidance clear.'}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-medium text-[#1E293B] leading-6 focus:outline-none focus:border-[#078653]"
              />
              <span className="mt-1 block text-xs font-semibold text-[#475569]">
                Separate sections with a blank line; the first line of each section displays as a bold dark heading.
              </span>
            </label>
            <div className="flex justify-end gap-2">
              <PillButton type="button" variant="outline" size="sm" icon={<X className="h-4 w-4" />} onClick={() => setEditing(false)}>
                Cancel
              </PillButton>
              <PillButton type="submit" variant="green" size="sm" disabled={saving} icon={<Save className="h-4 w-4" />}>
                {saving ? 'Saving…' : 'Save SOP'}
              </PillButton>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4 border-b border-slate-200 pb-4">
              {sop.institution.logo ? (
                <img
                  src={sop.institution.logo}
                  alt={`${sop.institution.name} logo`}
                  className="h-14 w-14 rounded-xl border border-slate-300 bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-100 text-[#078653]">
                  <BookOpenCheck className="w-6 h-6" />
                </div>
              )}
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-[#078653]">{sop.institution.name}</p>
                <h2 className="text-xl font-black text-[#0F172A]">{sop.title}</h2>
                {sop.updatedAt && (
                  <p className="mt-1 text-xs font-semibold text-[#475569]">
                    Updated {new Date(sop.updatedAt).toLocaleString()} {sop.updatedBy && `by ${sop.updatedBy}`}
                  </p>
                )}
              </div>
            </div>

            {parsedSections.length > 0 ? (
              <div className="space-y-3.5">
                {parsedSections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] space-y-1.5"
                  >
                    <h3 className="text-base font-black text-[#0F172A] tracking-tight">{sec.heading}</h3>
                    <p className="text-sm font-medium text-[#334155] leading-7 whitespace-pre-wrap">{sec.body}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm font-medium text-[#334155]">
                {canEdit
                  ? 'No school rules have been published yet. Use Create Rule or Edit Core SOP to publish procedures.'
                  : 'The school has not published its SOP yet. Please check again later.'}
              </div>
            )}
          </div>
        )}
      </ElevatedCard>

      {/* Create / Edit Rule Modal */}
      {showRuleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-lg shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-black text-[#0F172A]">
                {editingRuleId ? 'Edit School Rule' : 'Create New School Rule'}
              </h3>
              <button type="button" onClick={() => setShowRuleModal(false)} className="p-1 text-slate-500 hover:text-[#0F172A]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveRule} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-black text-[#0F172A] mb-1">Rule Category</label>
                <select
                  value={ruleForm.category}
                  onChange={(e) => setRuleForm({ ...ruleForm, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold text-[#0F172A] focus:outline-none focus:border-[#078653]"
                >
                  {RULE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-black text-[#0F172A] mb-1">Rule Heading *</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={ruleForm.title}
                  onChange={(e) => setRuleForm({ ...ruleForm, title: e.target.value })}
                  placeholder="e.g. Campus Uniform & Smart ID Compliance"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-[#0F172A] focus:outline-none focus:border-[#078653]"
                />
              </div>
              <div>
                <label className="block font-black text-[#0F172A] mb-1">Rule Content / Directive *</label>
                <textarea
                  required
                  rows={5}
                  maxLength={5000}
                  value={ruleForm.description}
                  onChange={(e) => setRuleForm({ ...ruleForm, description: e.target.value })}
                  placeholder="Write clear instructions that all roles must follow..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-medium text-[#334155] leading-6 focus:outline-none focus:border-[#078653]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <PillButton type="button" variant="outline" size="sm" onClick={() => setShowRuleModal(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" variant="green" size="sm" disabled={savingRule}>
                  {savingRule ? 'Publishing...' : editingRuleId ? 'Save Rule' : 'Publish Rule to All Roles'}
                </PillButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
