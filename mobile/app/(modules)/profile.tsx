import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bus, Home, Save, ShieldCheck } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Badge } from '../../src/components/ui/StatCard';
import { Colors, Radii } from '../../src/theme/tokens';
import { formatRoleLabel } from '../../src/utils/formatters';
import type { StudentType } from '../../src/types';

export default function ProfileScreen() {
  const { user, updateUser, setStudentTypeMode, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const isStudentOrParent = user?.role === 'STUDENT' || user?.role === 'PARENT';

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Student Residency Mode fields
  const [studentType, setStudentType] = useState<StudentType>('Day Scholar');
  const [busRoute, setBusRoute] = useState('');
  const [busStop, setBusStop] = useState('');
  const [hostelBlock, setHostelBlock] = useState('');
  const [hostelRoom, setHostelRoom] = useState('');
  const [address, setAddress] = useState('');

  const studentQ = useQuery({
    queryKey: ['my-student-profile'],
    enabled: isStudentOrParent,
    queryFn: async () => {
      const res = await API.get('/students/me');
      return res.data?.student || null;
    },
  });

  useEffect(() => {
    const s = studentQ.data;
    if (s) {
      setStudentType(s.studentType === 'Hostel' ? 'Hostel' : 'Day Scholar');
      setBusRoute(s.busRoute || '');
      setBusStop(s.busStop || '');
      setHostelBlock(s.hostelBlock || '');
      setHostelRoom(s.hostelRoom || '');
      setAddress(s.address || '');
    }
  }, [studentQ.data]);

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

  const saveResidencyM = useMutation({
    mutationFn: async () => {
      const res = await API.put('/students/me', {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        studentType,
        busRoute: studentType === 'Day Scholar' ? busRoute.trim() : '',
        busStop: studentType === 'Day Scholar' ? busStop.trim() : '',
        hostelBlock: studentType === 'Hostel' ? hostelBlock.trim() : '',
        hostelRoom: studentType === 'Hostel' ? hostelRoom.trim() : '',
      });
      return res.data;
    },
    onSuccess: async () => {
      await setStudentTypeMode(studentType);
      await refreshProfile();
      queryClient.invalidateQueries();
      showToast(`Enrollment mode saved as ${studentType}!`, 'success');
    },
    onError: () => showToast('Failed to update residency details.', 'error'),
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
        <ElevatedCard
          title="Residency & Commute Mode"
          subtitle="Switches mobile navigation between Bus and Hostel"
        >
          <View style={styles.gap}>
            <View style={styles.modeRow}>
              <TouchableOpacity
                onPress={() => setStudentType('Day Scholar')}
                style={[styles.modeBtn, studentType === 'Day Scholar' && styles.modeBtnActive]}
              >
                <Bus
                  size={16}
                  color={studentType === 'Day Scholar' ? Colors.emeraldDeep : Colors.textSecondary}
                />
                <Text
                  style={[
                    styles.modeText,
                    studentType === 'Day Scholar' && styles.modeTextActive,
                  ]}
                >
                  Day Scholar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setStudentType('Hostel')}
                style={[styles.modeBtn, studentType === 'Hostel' && styles.modeBtnBlue]}
              >
                <Home
                  size={16}
                  color={studentType === 'Hostel' ? Colors.blueDeep : Colors.textSecondary}
                />
                <Text
                  style={[styles.modeText, studentType === 'Hostel' && styles.modeTextBlue]}
                >
                  Hostel Resident
                </Text>
              </TouchableOpacity>
            </View>

            {studentType === 'Day Scholar' ? (
              <>
                <FormField
                  label="Bus Route Name"
                  value={busRoute}
                  onChangeText={setBusRoute}
                  placeholder="e.g. Route 4 — City Center"
                />
                <FormField
                  label="Boarding Stop"
                  value={busStop}
                  onChangeText={setBusStop}
                  placeholder="e.g. Central Square"
                />
              </>
            ) : (
              <>
                <FormField
                  label="Hostel Block"
                  value={hostelBlock}
                  onChangeText={setHostelBlock}
                  placeholder="e.g. Tagore Block A"
                />
                <FormField
                  label="Room Number"
                  value={hostelRoom}
                  onChangeText={setHostelRoom}
                  placeholder="e.g. Room 204"
                />
              </>
            )}

            <FormField
              label="Home Address"
              value={address}
              onChangeText={setAddress}
              placeholder="Street, City"
            />

            <PillButton
              label="Save Residency Mode"
              variant="blue"
              icon={<ShieldCheck size={15} color="#FFFFFF" />}
              loading={saveResidencyM.isPending}
              onPress={() => saveResidencyM.mutate()}
            />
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
  modeRow: { flexDirection: 'row', gap: 10 },
  modeBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  modeBtnActive: { backgroundColor: Colors.emeraldSoft, borderColor: Colors.emeraldBrand },
  modeBtnBlue: { backgroundColor: Colors.blueSoft, borderColor: Colors.blueBrand },
  modeText: { fontSize: 13, fontWeight: '800', color: Colors.textSecondary },
  modeTextActive: { color: Colors.emeraldDeep },
  modeTextBlue: { color: Colors.blueDeep },
});
