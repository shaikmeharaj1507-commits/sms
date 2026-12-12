import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import API from '../../src/services/api';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Colors, Radii } from '../../src/theme/tokens';

type PolicySection = { id: string; title: string; text: string; critical: boolean };
type DemoPolicy = { policyVersion: string; effectiveDate: string; sections: PolicySection[] };

export default function DemoRequestScreen() {
  const router = useRouter();
  const [form, setForm] = useState({ institutionName: '', institutionCode: '', type: 'SCHOOL', gradeRange: '1-10', name: '', adminEmail: '', phone: '', address: '', password: '' });
  const [policy, setPolicy] = useState<DemoPolicy | null>(null);
  const [step, setStep] = useState<'details' | 'review'>('details');
  const [policyLoading, setPolicyLoading] = useState(true);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [demoTermsAccepted, setDemoTermsAccepted] = useState(false);
  const [representativeConfirmed, setRepresentativeConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    API.get('/institutions/demo-terms')
      .then((response) => setPolicy(response.data))
      .catch(() => setError('The current privacy notice could not be loaded. Try again when you have a connection.'))
      .finally(() => setPolicyLoading(false));
  }, []);

  const field = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const continueToReview = () => {
    if (Object.values(form).some((value) => !value.trim())) { setError('Complete every required field before reviewing the terms.'); return; }
    if (form.password.length < 8) { setError('Use a password with at least 8 characters.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.adminEmail)) { setError('Enter a valid administrator email address.'); return; }
    if (!policy) { setError('The current privacy notice could not be loaded.'); return; }
    setError('');
    setStep('review');
  };
  const submit = async () => {
    if (!policy || !privacyAccepted || !demoTermsAccepted || !representativeConfirmed) {
      setError('Accept each required item before submitting the application.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await API.post('/institutions/demo-requests', {
        ...form,
        institutionCode: form.institutionCode.trim().toUpperCase(),
        policyVersion: policy.policyVersion,
        privacyAccepted,
        demoTermsAccepted,
        representativeConfirmed,
      });
      Alert.alert('Request submitted', response.data?.message || 'Your institution is waiting for Super Admin review.', [{ text: 'Continue', onPress: () => router.replace('/(auth)/login') }]);
    } catch (requestError: any) {
      if (requestError.response?.data?.code === 'DEMO_POLICY_ACCEPTANCE_REQUIRED') {
        setPolicy(null);
        setPrivacyAccepted(false);
        setDemoTermsAccepted(false);
        setRepresentativeConfirmed(false);
        setStep('details');
        API.get('/institutions/demo-terms').then((response) => setPolicy(response.data)).catch(() => {});
        setError('The privacy notice changed. Review the current version before submitting again.');
      } else {
        const fieldErrors = requestError.response?.data?.errors as Array<{ field?: string; message?: string }> | undefined;
        setError(fieldErrors?.length
          ? `Please correct: ${fieldErrors.map(({ field, message }) => `${field || 'Application'}: ${message || 'invalid value'}`).join('; ')}`
          : requestError.response?.data?.message || 'Check your connection and try again.');
      }
    } finally { setLoading(false); }
  };
  const backToDetails = () => {
    setPrivacyAccepted(false);
    setDemoTermsAccepted(false);
    setRepresentativeConfirmed(false);
    setStep('details');
  };
  const toggle = (checked: boolean, setChecked: (value: boolean) => void, label: string) => (
    <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => setChecked(!checked)} style={styles.checkRow}>
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}><Text style={styles.checkMark}>{checked ? '✓' : ''}</Text></View>
      <Text style={styles.checkText}>{label}</Text>
    </TouchableOpacity>
  );

  return <ScreenShell title="30-day institution demo" subtitle={step === 'details' ? 'Application details' : 'Review & privacy notice'} showBack>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {step === 'details' ? <ElevatedCard title="Request a demo" subtitle="Your trial starts only after Super Admin approval">
        <View style={styles.fields}>
          <FormField label="Institution name" required value={form.institutionName} onChangeText={(value) => field('institutionName', value)} placeholder="Institution name" />
          <FormField label="Institution code" required value={form.institutionCode} onChangeText={(value) => field('institutionCode', value)} placeholder="e.g. SCHOOL-01" autoCapitalize="characters" />
          <Text style={styles.label}>Institution type</Text>
          <View style={styles.choiceRow}>{(['SCHOOL', 'COLLEGE'] as const).map((type) => <TouchableOpacity key={type} onPress={() => field('type', type)} style={[styles.choice, form.type === type && styles.selected]}><Text style={styles.choiceText}>{type === 'SCHOOL' ? 'School' : 'College'}</Text></TouchableOpacity>)}</View>
          <Text style={styles.label}>Grade range</Text>
          <View style={styles.choiceRow}>{(['1-10', '1-5', '5-10'] as const).map((range) => <TouchableOpacity key={range} onPress={() => field('gradeRange', range)} style={[styles.choice, form.gradeRange === range && styles.selected]}><Text style={styles.choiceText}>{range}</Text></TouchableOpacity>)}</View>
          <FormField label="Administrator name" required value={form.name} onChangeText={(value) => field('name', value)} placeholder="Full name" />
          <FormField label="Administrator email" required value={form.adminEmail} onChangeText={(value) => field('adminEmail', value)} placeholder="name@school.edu" keyboardType="email-address" autoCapitalize="none" />
          <FormField label="Phone" required value={form.phone} onChangeText={(value) => field('phone', value)} placeholder="Phone number" keyboardType="phone-pad" />
          <FormField label="Institution address" required value={form.address} onChangeText={(value) => field('address', value)} placeholder="Address" />
          <FormField label="Password (8+ characters)" required value={form.password} onChangeText={(value) => field('password', value)} placeholder="Create a secure password" secureTextEntry />
          {policyLoading ? <Text style={styles.note}>Loading the current privacy notice…</Text> : null}
          <Text style={styles.note}>Before submitting, you will review the complete privacy notice and demo conditions.</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PillButton label="Continue to review" onPress={continueToReview} disabled={policyLoading || !policy} size="lg" variant="green" />
        </View>
      </ElevatedCard> : <ElevatedCard title="Review application & privacy notice" subtitle={`Policy ${policy?.policyVersion || ''} · Effective ${policy?.effectiveDate || ''}`}>
        <View style={styles.fields}>
          <View style={styles.summary}><Text style={styles.summaryText}>Institution: {form.institutionName} ({form.institutionCode.toUpperCase()}) · {form.type}</Text><Text style={styles.summaryText}>Administrator: {form.name} · {form.adminEmail}</Text></View>
          {policy?.sections.map((section) => <View key={section.id} style={[styles.policySection, section.critical && styles.criticalSection]}>
            <Text style={[styles.policyTitle, section.critical && styles.criticalText]}>{section.critical ? 'IMPORTANT · ' : ''}{section.title}</Text>
            <Text style={[styles.policyBody, section.critical && styles.criticalText]}>{section.text}</Text>
          </View>)}
          <View style={styles.consentBox}>
            <Text style={styles.consentHeading}>Required confirmations</Text>
            {toggle(privacyAccepted, setPrivacyAccepted, 'I have read and accept the privacy notice and data-handling disclosures above.')}
            {toggle(demoTermsAccepted, setDemoTermsAccepted, 'I understand the demo duration, 5-day grace period, access lock, plan verification, and data-retention terms.')}
            {toggle(representativeConfirmed, setRepresentativeConfirmed, 'I am authorized to apply for this institution and confirm the information is accurate.')}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PillButton label="Back to edit details" onPress={backToDetails} size="md" variant="outline" />
          <PillButton label={loading ? 'Submitting…' : 'Accept & submit demo request'} onPress={submit} loading={loading} size="lg" variant="green" />
        </View>
      </ElevatedCard>}
    </ScrollView>
  </ScreenShell>;
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  fields: { gap: 12 },
  note: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18 },
  error: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: Radii.xl, padding: 11, fontSize: 12, fontWeight: '800' },
  label: { color: Colors.textPrimary, fontSize: 12, fontWeight: '800', marginBottom: -7 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surfaceMuted },
  selected: { borderColor: Colors.emeraldBrand, backgroundColor: Colors.emeraldSoft },
  choiceText: { color: Colors.textPrimary, fontSize: 11, fontWeight: '800' },
  summary: { borderWidth: 1, borderColor: Colors.border, borderRadius: Radii.xl, padding: 12, gap: 6, backgroundColor: Colors.surfaceMuted },
  summaryText: { color: Colors.textPrimary, fontSize: 11, fontWeight: '700' },
  policySection: { borderWidth: 1, borderColor: Colors.border, borderRadius: Radii.xl, padding: 13, backgroundColor: Colors.surface },
  criticalSection: { borderColor: '#FDA4AF', backgroundColor: '#FFF1F2' },
  policyTitle: { color: Colors.textPrimary, fontSize: 12, fontWeight: '900', marginBottom: 6 },
  policyBody: { color: Colors.textSecondary, fontSize: 11, lineHeight: 17 },
  criticalText: { color: '#9F1239', fontWeight: '800' },
  consentBox: { borderWidth: 1, borderColor: '#FDA4AF', borderRadius: Radii.xl, padding: 13, backgroundColor: '#FFF1F2' },
  consentHeading: { color: '#9F1239', textTransform: 'uppercase', fontSize: 11, fontWeight: '900', marginBottom: 9 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingVertical: 7 },
  checkbox: { width: 19, height: 19, borderRadius: 5, borderWidth: 1, borderColor: '#BE123C', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  checkboxChecked: { backgroundColor: '#BE123C' },
  checkMark: { color: '#fff', fontSize: 13, fontWeight: '900', lineHeight: 16 },
  checkText: { flex: 1, color: '#881337', fontSize: 11, fontWeight: '700', lineHeight: 17 },
});
