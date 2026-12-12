import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import type { UserRole } from '../../src/types';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Colors, Radii } from '../../src/theme/tokens';

const ROLE_OPTIONS: { role: UserRole; label: string }[] = [
  { role: 'STUDENT', label: 'Student' },
  { role: 'PARENT', label: 'Parent / Guardian' },
  { role: 'TEACHER', label: 'Teacher / Faculty' },
  { role: 'PRINCIPAL', label: 'Principal' },
  { role: 'ACCOUNTANT', label: 'Accountant' },
  { role: 'LIBRARIAN', label: 'Librarian' },
  { role: 'WARDEN', label: 'Hostel Warden' },
  { role: 'TRANSPORT_MANAGER', label: 'Transport & Fleet' },
  { role: 'EXAM_CONTROLLER', label: 'Exam Controller' },
  { role: 'RECEPTIONIST', label: 'Front Desk' },
  { role: 'NURSE', label: 'Campus Nurse' },
  { role: 'SECURITY', label: 'Gate Security' },
  { role: 'INSTITUTION_ADMIN', label: 'Institution Admin (Web)' },
  { role: 'SUPER_ADMIN', label: 'Super Admin (Web)' },
];

export default function RegisterScreen() {
  const { registerUser } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [name, setName] = useState('');
  const [institutionCode, setInstitutionCode] = useState('');
  const [verifiedSchoolName, setVerifiedSchoolName] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    API.get('/institutions/public')
      .then((res) => {
        const list = res.data?.institutions || [];
        if (list.length === 1) {
          setInstitutionCode(list[0].code);
          setVerifiedSchoolName(list[0].name);
        }
      })
      .catch(() => {});
  }, []);

  const handleCodeChange = async (raw: string) => {
    const clean = raw.toUpperCase();
    setInstitutionCode(clean);
    setVerifiedSchoolName(null);
    if (clean.trim().length >= 3) {
      try {
        const res = await API.get(`/institutions/verify-code/${encodeURIComponent(clean.trim())}`);
        if (res.data?.institution?.name) {
          setVerifiedSchoolName(res.data.institution.name);
        }
      } catch {
        setVerifiedSchoolName(null);
      }
    }
  };

  const handleRegister = async () => {
    if (!institutionCode.trim()) {
      showToast('Please enter your School / Institution Code.', 'error');
      return;
    }
    if (!name.trim() || !email.trim() || !password) {
      showToast('Name, email, and password are required.', 'error');
      return;
    }
    if (password.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }
    if (password !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    setLoading(true);
    try {
      const result = await registerUser({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        phone: phone.trim(),
        institutionCode: institutionCode.trim().toUpperCase(),
      });
      if (result.pendingApproval) {
        showToast(result.message || 'Your request was sent to your Institution Administrator for approval.', 'success');
        router.replace('/(auth)/login');
        return;
      }
      showToast(result.message || 'Account created successfully!', 'success');
      router.replace('/(tabs)/dashboard');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Registration failed. Please check your details.';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenShell title="Create Account" subtitle="Real-Time Cloud Registration" showBack>
      <View style={styles.brandBlock}><Image source={require('../../assets/icon.png')} style={styles.logo} resizeMode="contain" /><Text style={styles.brandTitle}>Edu Sync AI</Text><Text style={styles.brandSub}>School &amp; College Management System</Text></View>
      <PillButton label="Institution: request a 30-day demo" variant="outline" onPress={() => router.push({ pathname: '/(auth)/demo' } as never)} style={{ marginBottom: 12 }} />
      <ElevatedCard title="Account Details" subtitle="All accounts persist in MongoDB Atlas">
        <View style={styles.gap}>
          <FormField
            label="School / Institution Code"
            required
            value={institutionCode}
            onChangeText={handleCodeChange}
            placeholder="e.g. SCH-A"
            autoCapitalize="characters"
          />
          {verifiedSchoolName ? (
            <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.emeraldBrand, marginTop: -4 }}>
              Verified School: {verifiedSchoolName}
            </Text>
          ) : null}
          <FormField label="Full Name" required value={name} onChangeText={setName} placeholder="e.g. Aarav Sharma" />
          <FormField
            label="Email Address"
            required
            value={email}
            onChangeText={setEmail}
            placeholder="name@institution.edu"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <FormField
            label="Phone Number"
            value={phone}
            onChangeText={setPhone}
            placeholder="+91 98765 43210"
            keyboardType="phone-pad"
          />
          <FormField
            label="Password"
            required
            value={password}
            onChangeText={setPassword}
            placeholder="Minimum 6 characters"
            secureTextEntry
          />
          <FormField
            label="Confirm Password"
            required
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter password"
            secureTextEntry
          />

          <Text style={styles.roleHeading}>Select Account Role</Text>
          {role !== 'PARENT' && (
            <Text style={{ fontSize: 12, lineHeight: 18, color: Colors.textSecondary }}>
              Self-created accounts are sent to the selected institution for approval. Your Institution Administrator can also create your account directly.
            </Text>
          )}
          <View style={styles.roleGrid}>
            {ROLE_OPTIONS.map((opt) => {
              const selected = role === opt.role;
              return (
                <TouchableOpacity
                  key={opt.role}
                  onPress={() => setRole(opt.role)}
                  style={[styles.roleChip, selected && styles.roleChipActive]}
                >
                  <Text style={[styles.roleText, selected && styles.roleTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {(role === 'INSTITUTION_ADMIN' || role === 'SUPER_ADMIN') && (
            <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.blueDeep, marginTop: -2 }}>
              Note: Admin &amp; Super Admin onboarding and management consoles are operated on the Edu Sync AI Web Dashboard.
            </Text>
          )}

          <PillButton
            label={loading ? 'Creating Account...' : 'Register Account'}
            onPress={handleRegister}
            loading={loading}
            size="lg"
            variant="green"
            style={{ marginTop: 8 }}
          />
        </View>
      </ElevatedCard>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  brandBlock: { alignItems: 'center', marginBottom: 16 },
  logo: { width: 62, height: 62, borderRadius: 18, marginBottom: 8, backgroundColor: Colors.surface },
  brandTitle: { fontSize: 20, fontWeight: '900', color: Colors.textPrimary },
  brandSub: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary, marginTop: 2 },
  gap: { gap: 12 },
  roleHeading: { fontSize: 12, fontWeight: '700', color: Colors.textPrimary, marginTop: 4 },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleChip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  roleChipActive: {
    backgroundColor: Colors.emeraldSoft,
    borderColor: Colors.emeraldBrand,
  },
  roleText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  roleTextActive: { color: Colors.emeraldDeep },
});
