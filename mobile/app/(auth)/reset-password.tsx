import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import API from '../../src/services/api';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const { showToast } = useToast();

  const [token, setToken] = useState(params.token || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (!token.trim() || !newPassword) {
      showToast('Reset token and new password are required.', 'error');
      return;
    }
    if (newPassword.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await API.post('/auth/reset-password', {
        token: token.trim(),
        newPassword,
      });
      showToast(res.data?.message || 'Password updated!', 'success');
      router.replace('/(auth)/login');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to reset password.';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenShell title="Reset Password" subtitle="Set a new password" showBack>
      <ElevatedCard title="Complete Reset">
        <View style={{ gap: 12 }}>
          <FormField
            label="Reset Token"
            required
            value={token}
            onChangeText={setToken}
            placeholder="Paste reset token"
            autoCapitalize="none"
          />
          <FormField
            label="New Password"
            required
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimum 6 characters"
            secureTextEntry
          />
          <FormField
            label="Confirm New Password"
            required
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter password"
            secureTextEntry
          />
          <PillButton
            label={loading ? 'Updating...' : 'Update Password'}
            onPress={handleReset}
            loading={loading}
            variant="green"
          />
        </View>
      </ElevatedCard>
    </ScreenShell>
  );
}
