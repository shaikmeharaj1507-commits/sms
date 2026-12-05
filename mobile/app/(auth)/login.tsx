import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, Link } from 'expo-router';
import { CheckSquare, KeyRound, Lock, Mail, ShieldCheck, Square } from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { PillButton } from '../../src/components/ui/PillButton';
import { Colors, Radii, Shadows } from '../../src/theme/tokens';

export default function LoginScreen() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [portalMode, setPortalMode] = useState<'STANDARD' | 'PARENT'>('STANDARD');
  const [rememberSession, setRememberSession] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login(
        email.trim(),
        password,
        portalMode === 'PARENT' ? 'PARENT' : undefined,
        rememberSession
      );
      showToast('Signed in successfully', 'success');
      router.replace('/(tabs)/dashboard');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      if (axiosErr.response?.data?.message) {
        setError(axiosErr.response.data.message);
      } else if (axiosErr.message && axiosErr.message.includes('Web Dashboard')) {
        setError(axiosErr.message);
      } else if (!axiosErr.response) {
        setError('Unable to reach the server. Please check your internet connection and try again.');
      } else {
        setError('Invalid credentials. Please check your email and password.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBlock}>
            <View style={styles.logoBox}>
              <Image source={require('../../assets/icon.png')} style={styles.logoImage} resizeMode="contain" />
            </View>
            <Text style={styles.brandTitle}>Edu Sync AI</Text>
            <Text style={styles.brandSub}>School & College Management System</Text>
          </View>

          <View style={[styles.card, Shadows.card]}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Sign In</Text>
                <Text style={styles.cardSub}>Access your live institutional portal</Text>
              </View>
              <View style={styles.secureBadge}>
                <KeyRound size={12} color={Colors.emeraldDeep} />
                <Text style={styles.secureBadgeText}>Secure Auth</Text>
              </View>
            </View>

            <View style={styles.segmentWrap}>
              <TouchableOpacity
                onPress={() => setPortalMode('STANDARD')}
                style={[styles.segmentBtn, portalMode === 'STANDARD' && styles.segmentActive]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    portalMode === 'STANDARD' && styles.segmentActiveText,
                  ]}
                >
                  Student & Staff
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setPortalMode('PARENT')}
                style={[styles.segmentBtn, portalMode === 'PARENT' && styles.segmentParentActive]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    portalMode === 'PARENT' && styles.segmentParentText,
                  ]}
                >
                  Parent Portal
                </Text>
              </TouchableOpacity>
            </View>

            {portalMode === 'PARENT' && (
              <View style={styles.parentHint}>
                <Text style={styles.parentHintText}>
                  Parents: Sign in with your child's student email & password to view attendance,
                  fees, commute/hostel status, and message teachers.
                </Text>
              </View>
            )}

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.formGap}>
              <Text style={styles.label}>Email Address</Text>
              <View style={styles.inputRow}>
                <Mail size={16} color={Colors.textMuted} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="name@institution.edu"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />
              </View>

              <Text style={styles.label}>Password</Text>
              <View style={styles.inputRow}>
                <Lock size={16} color={Colors.textMuted} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter password"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry
                  style={styles.input}
                />
              </View>

              <View style={styles.forgotRow}>
                <TouchableOpacity
                  onPress={() => setRememberSession((prev) => !prev)}
                  style={styles.rememberBtn}
                  activeOpacity={0.7}
                >
                  {rememberSession ? (
                    <CheckSquare size={16} color={Colors.emeraldBrand} />
                  ) : (
                    <Square size={16} color={Colors.textSecondary} />
                  )}
                  <Text style={styles.rememberText}>Remember session</Text>
                </TouchableOpacity>
                <Link href="/(auth)/forgot-password" style={styles.forgotLink}>
                  Forgot Password?
                </Link>
              </View>

              <PillButton
                label={loading ? 'Authenticating...' : 'Sign In to Portal'}
                onPress={handleLogin}
                loading={loading}
                size="lg"
                variant="green"
              />
            </View>

            <View style={styles.registerRow}>
              <Text style={styles.registerPrompt}>Don't have an account? </Text>
              <Link href="/(auth)/register" style={styles.registerLink}>
                Create Account
              </Link>
            </View>
          </View>

          <View style={styles.footerBadge}>
            <ShieldCheck size={15} color={Colors.emeraldBrand} />
            <Text style={styles.footerText}>Encrypted JWT Session • Live MongoDB Atlas</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgMain },
  flex: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40, justifyContent: 'center', flexGrow: 1 },
  brandBlock: { alignItems: 'center', marginBottom: 22 },
  logoBox: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: Colors.emeraldBrand,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoImage: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#FFFFFF' },
  brandTitle: { fontSize: 24, fontWeight: '900', color: Colors.textPrimary, letterSpacing: -0.4 },
  brandSub: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary, marginTop: 2 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 20,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  cardTitle: { fontSize: 17, fontWeight: '800', color: Colors.textPrimary },
  cardSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  secureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.emeraldSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  secureBadgeText: { fontSize: 10, fontWeight: '800', color: Colors.emeraldDeep },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.pill,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: Radii.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: Colors.surface },
  segmentParentActive: { backgroundColor: Colors.emeraldBrand },
  segmentText: { fontSize: 12, fontWeight: '800', color: Colors.textSecondary },
  segmentActiveText: { color: Colors.textPrimary },
  segmentParentText: { color: '#FFFFFF' },
  parentHint: {
    backgroundColor: Colors.emeraldTint,
    borderWidth: 1,
    borderColor: Colors.emeraldSoft,
    borderRadius: Radii.md,
    padding: 10,
    marginBottom: 12,
  },
  parentHintText: { fontSize: 12, color: Colors.emeraldDeep, lineHeight: 17 },
  errorBox: {
    backgroundColor: Colors.roseSoft,
    borderRadius: Radii.md,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { fontSize: 12, fontWeight: '700', color: Colors.roseBrand },
  formGap: { gap: 10 },
  label: { fontSize: 12, fontWeight: '700', color: Colors.textPrimary, marginTop: 2 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.pill,
    paddingHorizontal: 14,
    backgroundColor: Colors.surface,
  },
  input: { flex: 1, fontSize: 14, color: Colors.textPrimary, paddingVertical: 8 },
  forgotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  rememberBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rememberText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  forgotLink: { fontSize: 12, fontWeight: '800', color: Colors.blueBrand },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  registerPrompt: { fontSize: 13, color: Colors.textSecondary },
  registerLink: { fontSize: 13, fontWeight: '800', color: Colors.emeraldBrand },
  footerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
  },
  footerText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
});
