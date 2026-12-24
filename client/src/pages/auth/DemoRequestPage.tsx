import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Building2, CheckCircle2, Clock3, ShieldCheck } from 'lucide-react';
import API from '../../services/api';
import { PillButton } from '../../components/ui/PillButton';

type PolicySection = { id: string; title: string; text: string; critical: boolean };
type DemoPolicy = { policyVersion: string; effectiveDate: string; sections: PolicySection[] };

export const DemoRequestPage: React.FC = () => {
  const [form, setForm] = useState({ institutionName: '', institutionCode: '', type: 'SCHOOL', gradeRange: '1-10', address: '', phone: '', website: '', affiliation: '', name: '', adminEmail: '', password: '' });
  const [step, setStep] = useState<'details' | 'review'>('details');
  const [policy, setPolicy] = useState<DemoPolicy | null>(null);
  const [policyLoading, setPolicyLoading] = useState(true);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [demoTermsAccepted, setDemoTermsAccepted] = useState(false);
  const [representativeConfirmed, setRepresentativeConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{ name: string; code: string } | null>(null);
  const change = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    API.get('/institutions/demo-terms')
      .then((response) => setPolicy(response.data))
      .catch(() => setError('The current demo privacy notice could not be loaded. Please try again later.'))
      .finally(() => setPolicyLoading(false));
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (step === 'details') {
      if (!policy) { setError('The current privacy notice must load before you can continue.'); return; }
      setStep('review');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!policy || !privacyAccepted || !demoTermsAccepted || !representativeConfirmed) {
      setError('Read and accept the privacy notice and demo terms, and confirm your authority to submit this application.');
      return;
    }
    setLoading(true);
    try {
      const response = await API.post('/institutions/demo-requests', {
        ...form,
        institutionCode: form.institutionCode.trim().toUpperCase(),
        policyVersion: policy.policyVersion,
        privacyAccepted,
        demoTermsAccepted,
        representativeConfirmed,
      });
      setSubmitted({ name: response.data.application.institutionName, code: response.data.application.institutionCode });
    } catch (requestError: any) {
      if (requestError.response?.data?.code === 'DEMO_POLICY_ACCEPTANCE_REQUIRED') {
        setPolicy(null);
        setPrivacyAccepted(false);
        setDemoTermsAccepted(false);
        setRepresentativeConfirmed(false);
        setStep('details');
        API.get('/institutions/demo-terms').then((response) => setPolicy(response.data)).catch(() => {});
        setError('The privacy notice changed. Review the current version before submitting again.');
        return;
      }
      const fieldErrors = requestError.response?.data?.errors as Array<{ field?: string; message?: string }> | undefined;
      if (fieldErrors?.length) {
        setError(`Please correct: ${fieldErrors.map(({ field, message }) => `${field || 'Application'}: ${message || 'invalid value'}`).join('; ')}`);
      } else {
        setError(requestError.response?.data?.message || 'Could not submit your demo request. Check your connection and try again.');
      }
    } finally { setLoading(false); }
  };

  const input = (key: keyof typeof form, label: string, required = false, type = 'text') => (
    <label className="block text-xs font-bold text-slate-700">{label}{required ? ' *' : ''}
      <input required={required} type={type} minLength={key === 'password' ? 8 : undefined} value={form[key]} onChange={(event) => change(key, event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
    </label>
  );

  const confirmation = (checked: boolean, setChecked: (next: boolean) => void, text: string) => (
    <label className="mb-3 flex items-start gap-2 last:mb-0"><input required type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} className="mt-0.5 accent-rose-600" /><span>{text}</span></label>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFC] via-[#FFFFFF] to-[#D1FAE5]/45 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-slate-600"><ArrowLeft className="h-4 w-4" /> Back to home</Link>
        <div className="rounded-3xl border border-white bg-white/95 p-6 shadow-2xl shadow-emerald-900/10 sm:p-9">
          <div className="mb-6 flex items-center gap-3"><div className="rounded-2xl bg-emerald-100 p-3 text-emerald-700"><Building2 /></div><div><h1 className="text-2xl font-black text-slate-900">Request a 30-day demo</h1><p className="mt-1 text-sm text-slate-500">Your trial begins only after Super Admin approval.</p></div></div>
          {submitted ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900"><CheckCircle2 className="mb-2 h-6 w-6" /><h2 className="font-black">Request submitted for {submitted.name}</h2><p className="mt-1">Institution code: <strong>{submitted.code}</strong>. The platform team will review it. You can sign in after approval.</p><Link to="/login" className="mt-4 inline-block font-bold underline">Go to sign in</Link></div> : <>
            <div className="mb-5 grid gap-3 rounded-2xl bg-slate-50 p-4 text-xs text-slate-600 sm:grid-cols-2"><p className="flex gap-2"><Clock3 className="h-4 w-4 shrink-0 text-emerald-600" /> 30 days start when the institution is approved.</p><p className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /> All product feature suites are included.</p></div>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              {step === 'details' ? <>
                <div className="sm:col-span-2">{input('institutionName', 'Institution name', true)}</div>
                {input('institutionCode', 'Institution code', true)}
                <label className="block text-xs font-bold text-slate-700">Institution type<select value={form.type} onChange={(event) => change('type', event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm"><option value="SCHOOL">School</option><option value="COLLEGE">College</option></select></label>
                <label className="block text-xs font-bold text-slate-700">Grade range<select value={form.gradeRange} onChange={(event) => change('gradeRange', event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm"><option value="1-10">Grades 1-10</option><option value="1-5">Grades 1-5</option><option value="5-10">Grades 5-10</option></select></label>
                {input('address', 'Address')}{input('phone', 'Phone number')}{input('website', 'Website')}{input('affiliation', 'Affiliation')}
                <div className="sm:col-span-2 border-t border-slate-100 pt-4"><h2 className="font-black text-slate-900">Primary administrator</h2><p className="mt-1 text-xs text-slate-500">This account will be enabled only after institution approval.</p></div>
                {input('name', 'Administrator full name', true)}{input('adminEmail', 'Administrator email', true, 'email')}{input('password', 'Password (minimum 8 characters)', true, 'password')}
                {policyLoading && <p className="sm:col-span-2 text-xs text-slate-500">Loading the current privacy notice…</p>}
                <div className="sm:col-span-2"><PillButton type="submit" size="lg" disabled={policyLoading || !policy}>Continue to review terms</PillButton></div>
              </> : <>
                <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4"><h2 className="text-lg font-black text-slate-900">Review application &amp; privacy notice</h2><p className="mt-1 text-xs text-slate-600">Policy version {policy?.policyVersion} · Effective {policy?.effectiveDate}. Review each section before submitting.</p></div>
                <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-700"><p><strong>Institution:</strong> {form.institutionName} ({form.institutionCode.toUpperCase()}) · {form.type}</p><p className="mt-1"><strong>Primary administrator:</strong> {form.name} · {form.adminEmail}</p></div>
                <div className="sm:col-span-2 grid gap-3">{policy?.sections.map((section) => <section key={section.id} className={`rounded-2xl border p-4 ${section.critical ? 'border-rose-300 bg-rose-50' : 'border-slate-200 bg-white'}`}><h3 className={`text-sm font-black ${section.critical ? 'text-rose-800' : 'text-slate-900'}`}>{section.critical ? 'IMPORTANT · ' : ''}{section.title}</h3><p className={`mt-1.5 text-xs leading-5 ${section.critical ? 'font-semibold text-rose-800' : 'text-slate-600'}`}>{section.text}</p></section>)}</div>
                <div className="sm:col-span-2 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs font-bold text-rose-900"><p className="mb-3 uppercase tracking-wide">Required confirmations</p>{confirmation(privacyAccepted, setPrivacyAccepted, 'I have read and accept the privacy notice and data-handling disclosures above.')}{confirmation(demoTermsAccepted, setDemoTermsAccepted, 'I understand and accept the demo duration, 5-day grace period, access lock, plan verification, and data-retention terms.')}{confirmation(representativeConfirmed, setRepresentativeConfirmed, 'I am authorized to apply for this institution and confirm that the submitted details are accurate.')}</div>
                {error && <p className="sm:col-span-2 rounded-xl bg-rose-100 p-3 text-xs font-bold text-rose-800">{error}</p>}
                <div className="sm:col-span-2 flex flex-wrap gap-3"><PillButton type="button" variant="outline" onClick={() => { setStep('details'); setPrivacyAccepted(false); setDemoTermsAccepted(false); setRepresentativeConfirmed(false); }}>Back to edit</PillButton><PillButton type="submit" size="lg" disabled={loading || !policy}>{loading ? 'Submitting request…' : 'Accept & submit demo request'}</PillButton></div>
              </>}
              {step === 'details' && error && <p className="sm:col-span-2 rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{error}</p>}
            </form>
          </>}
        </div>
      </div>
    </div>
  );
};
