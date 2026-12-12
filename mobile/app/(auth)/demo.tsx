import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import API from '../../src/services/api';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Colors } from '../../src/theme/tokens';

export default function DemoRequestScreen() {
  const router = useRouter();
  const [form, setForm] = useState({ institutionName: '', institutionCode: '', type: 'SCHOOL', gradeRange: '1-10', name: '', adminEmail: '', phone: '', address: '', password: '' });
  const [loading, setLoading] = useState(false);
  const field = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async () => {
    if (Object.values(form).some((value) => !value.trim())) { Alert.alert('Missing details', 'Complete every required field before submitting.'); return; }
    if (form.password.length < 8) { Alert.alert('Password too short', 'Use at least 8 characters.'); return; }
    setLoading(true);
    try {
      const response = await API.post('/institutions/demo-requests', { ...form, institutionCode: form.institutionCode.trim().toUpperCase() });
      Alert.alert('Request submitted', response.data?.message || 'Your institution is waiting for Super Admin review.', [{ text: 'Continue', onPress: () => router.replace('/(auth)/login') }]);
    } catch (error: any) {
      Alert.alert('Could not submit', error.response?.data?.message || 'Check your connection and try again.');
    } finally { setLoading(false); }
  };
  return <ScreenShell title="30-day institution demo" subtitle="Request platform access" showBack>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <ElevatedCard title="Request a demo" subtitle="The 30-day trial starts only after Super Admin approval">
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
          <Text style={styles.note}>All currently available product feature suites are included. Institution roles can register after approval.</Text>
          <PillButton label={loading ? 'Submitting…' : 'Submit demo request'} onPress={submit} loading={loading} size="lg" variant="green" />
        </View>
      </ElevatedCard>
    </ScrollView>
  </ScreenShell>;
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  fields: { gap: 12 },
  note: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18 },
  label: { color: Colors.textPrimary, fontSize: 12, fontWeight: '800', marginBottom: -7 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surfaceMuted },
  selected: { borderColor: Colors.emeraldBrand, backgroundColor: Colors.emeraldSoft },
  choiceText: { color: Colors.textPrimary, fontSize: 11, fontWeight: '800' },
});
