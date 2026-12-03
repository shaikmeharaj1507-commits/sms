import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import API from '../../src/services/api';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Colors, Radii } from '../../src/theme/tokens';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState('');
  const [devResetToken, setDevResetToken] = useState('');

  const handleSubmit = async () => {
    if (!email.trim()) {
      showToast('Please enter your registered email address.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await API.post('/auth/forgot-password', { email: email.trim() });
      setSentMessage(res.data?.message || 'Reset instructions sent.');
      if (res.data?.resetToken) {
        setDevResetToken(res.data.resetToken);
      }
      showToast('Reset request processed.', 'success');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to process reset request.';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenShell title="Forgot Password" subtitle="Recover Account Access" showBack>
      <ElevatedCard title="Reset Password Link" subtitle="Enter your institutional email address">
        <View style={styles.gap}>
          <FormField
            label="Registered Email"
            required
            value={email}
            onChangeText={setEmail}
            placeholder="user@institution.edu"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {sentMessage ? (
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>{sentMessage}</Text>
              {devResetToken ? (
                <Text style={styles.tokenText}>Dev Reset Token: {devResetToken}</Text>
              ) : null}
            </View>
          ) : null}

          <PillButton
            label={loading ? 'Sending...' : 'Request Reset'}
            onPress={handleSubmit}
            loading={loading}
            variant="blue"
          />
          <PillButton
            label="I Already Have a Reset Token"
            onPress={() =>
              router.push({
                pathname: '/(auth)/reset-password',
                params: devResetToken ? { token: devResetToken } : {},
              })
            }
            variant="outline"
          />
        </View>
      </ElevatedCard>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  infoBox: {
    backgroundColor: Colors.emeraldTint,
    borderWidth: 1,
    borderColor: Colors.emeraldSoft,
    borderRadius: Radii.md,
    padding: 12,
    gap: 6,
  },
  infoText: { fontSize: 13, color: Colors.emeraldDeep, fontWeight: '600' },
  tokenText: { fontSize: 12, color: Colors.blueDeep, fontWeight: '800' },
});
