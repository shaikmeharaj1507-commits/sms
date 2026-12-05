import React, { useEffect, useState } from 'react';
import { BookOpenCheck, Edit3, Save, X } from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';

export const SopPage: React.FC = () => {
  const { user } = useAuth();
  const canEdit = user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL';
  const [sop, setSop] = useState({ title: 'School Standard Operating Procedures', content: '', updatedAt: '', updatedBy: '', institution: { name: '', logo: '', address: '' } });
  const [draft, setDraft] = useState({ title: '', content: '' });
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const response = await API.get('/sop');
      const data = response.data?.data;
      if (data) {
        const next = { ...data, updatedAt: data.updatedAt || '', updatedBy: data.updatedBy || '', institution: data.institution || { name: '', logo: '', address: '' } };
        setSop(next);
        setDraft({ title: next.title, content: next.content });
      }
    } catch (err: any) { setError(err.response?.data?.message || 'Could not load this institution\'s SOP.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      await API.put('/sop', draft);
      setEditing(false); setMessage('SOP saved for this school.'); await load();
    } catch (err: any) { setError(err.response?.data?.message || 'Unable to save the SOP.'); }
    finally { setSaving(false); }
  };

  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-2xl font-black text-slate-900">School SOP & Rules</h1><p className="mt-1 text-sm text-slate-500">Shared operational guidance for every role at {sop.institution.name || 'your institution'}.</p></div>
      {canEdit && !editing && <PillButton variant="green" size="sm" icon={<Edit3 className="h-4 w-4" />} onClick={() => { setDraft({ title: sop.title, content: sop.content }); setEditing(true); }}>Edit School SOP</PillButton>}
    </header>
    {message && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">{message}</div>}
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">{error}</div>}
    <ElevatedCard hoverable={false}>
      {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading institution rules…</p> : editing ? <form onSubmit={save} className="space-y-4">
        <label className="block text-sm font-bold text-slate-700">Title<input required maxLength={160} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-medium" /></label>
        <label className="block text-sm font-bold text-slate-700">Policies and role guidance<textarea required maxLength={50000} rows={20} value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} placeholder={'Enter school-wide procedures and rules.\n\nUse headings and numbered steps to keep guidance clear.'} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-3 font-medium leading-6" /><span className="mt-1 block text-xs font-normal text-slate-500">This content is saved only to {sop.institution.name || 'your institution'} and can be edited by its administrator or principal.</span></label>
        <div className="flex justify-end gap-2"><PillButton type="button" variant="outline" size="sm" icon={<X className="h-4 w-4" />} onClick={() => setEditing(false)}>Cancel</PillButton><PillButton type="submit" variant="green" size="sm" disabled={saving} icon={<Save className="h-4 w-4" />}>{saving ? 'Saving…' : 'Save SOP'}</PillButton></div>
      </form> : <div className="space-y-5">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-4">{sop.institution.logo ? <img src={sop.institution.logo} alt={`${sop.institution.name} logo`} className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1" /> : <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><BookOpenCheck /></div>}<div><p className="text-[11px] font-black uppercase tracking-wider text-emerald-700">{sop.institution.name}</p><h2 className="text-xl font-black text-slate-900">{sop.title}</h2>{sop.updatedAt && <p className="mt-1 text-xs text-slate-500">Updated {new Date(sop.updatedAt).toLocaleString()} {sop.updatedBy && `by ${sop.updatedBy}`}</p>}</div></div>
        {sop.content ? <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-700">{sop.content}</pre> : <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">{canEdit ? 'No school rules have been published yet. Use Edit School SOP to add the procedures your school wants every role to follow.' : 'The school has not published its SOP yet. Please check again later.'}</div>}
      </div>}
    </ElevatedCard>
  </div>;
};
