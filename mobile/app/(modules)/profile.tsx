import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Save } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Badge } from '../../src/components/ui/StatCard';
import { Colors, Radii } from '../../src/theme/tokens';
import { formatRoleLabel } from '../../src/utils/formatters';

export default function ProfileScreen() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const isStudentOrParent = user?.role === 'STUDENT' || user?.role === 'PARENT';

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Student Residency Mode fields

  const studentQ = useQuery({
    queryKey: ['my-student-profile'],
    enabled: isStudentOrParent,
    queryFn: async () => {
      const res = await API.get('/students/me');
      return res.data?.student || null;
    },
  });


  const saveAccountM = useMutation({
    mutationFn: async () => {
      const payload: Record<string, string> = {
        name: name.trim(),
        phone: phone.trim(),
      };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const res = await API.put('/auth/profile', payload);
      if (user?.role === 'STUDENT') {
        await API.put('/students/me', { name: name.trim(), phone: phone.trim() });
      }
      return res.data;
    },
    onSuccess: async (data) => {
      if (data?.user) {
        await updateUser(data.user);
      }
      setCurrentPassword('');
      setNewPassword('');
      showToast('Account profile updated!', 'success');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to update account profile.';
      showToast(msg, 'error');
    },
  });

  return (
    <ScreenShell title="My Profile" subtitle={formatRoleLabel(user?.role)} showBack>
      <ElevatedCard>
        <View style={styles.headerRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(user?.name || 'U').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user?.name}</Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
          <Badge label={formatRoleLabel(user?.role)} tone="green" />
        </View>
      </ElevatedCard>

      <ElevatedCard title="Personal & Security" subtitle="Update contact or password">
        <View style={styles.gap}>
          <FormField label="Full Name" value={name} onChangeText={setName} />
          <FormField
            label="Phone Number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <FormField
            label="Current Password (only to change password)"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            placeholder="••••••••"
          />
          <FormField
            label="New Password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="Minimum 6 characters"
          />
          <PillButton
            label="Save Account Changes"
            variant="green"
            icon={<Save size={15} color="#FFFFFF" />}
            loading={saveAccountM.isPending}
            onPress={() => saveAccountM.mutate()}
          />
        </View>
      </ElevatedCard>

      {isStudentOrParent && (
        <ElevatedCard title="Official Enrollment" subtitle="Maintained by your institution">
          <View style={styles.gap}>
            {[
              ['Student ID', studentQ.data?.studentId],
              ['Grade / Section', studentQ.data?.gradeClass ? `${studentQ.data.gradeClass} / ${studentQ.data.section || 'Not assigned'}` : 'Not assigned'],
              ['Roll Number', studentQ.data?.rollNo],
              ['Residency', studentQ.data?.studentType],
              ['Bus Route', studentQ.data?.busRoute],
              ['Hostel', studentQ.data?.hostelBlock && studentQ.data?.hostelRoom ? `${studentQ.data.hostelBlock} / ${studentQ.data.hostelRoom}` : ''],
            ].map(([label, value]) => (
              <View key={label} style={styles.enrollmentRow}>
                <Text style={styles.enrollmentLabel}>{label}</Text>
                <Text style={styles.enrollmentValue}>{value || 'Not assigned'}</Text>
              </View>
            ))}
            <Text style={styles.email}>Contact the school office to correct an enrollment detail.</Text>
          </View>
        </ElevatedCard>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    backgroundColor: Colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '900', color: Colors.emeraldDeep },
  name: { fontSize: 16, fontWeight: '900', color: Colors.textPrimary },
  email: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  gap: { gap: 12 },
  enrollmentRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: Colors.borderSubtle },
  enrollmentLabel: { fontSize: 12, color: Colors.textSecondary },
  enrollmentValue: { flex: 1, textAlign: 'right', fontSize: 12, fontWeight: '800', color: Colors.textPrimary },
});
