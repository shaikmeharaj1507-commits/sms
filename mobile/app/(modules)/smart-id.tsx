import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { FormField, ScreenShell } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Badge } from '../../src/components/ui/StatCard';
import { Colors, Radii } from '../../src/theme/tokens';

export default function SmartIdMobileScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const role = user?.role || 'STUDENT';
  const canScan = ['PRINCIPAL', 'SECURITY', 'NURSE', 'TEACHER', 'LIBRARIAN'].includes(role);

  const [codeInput, setCodeInput] = useState('');
  const [scanResult, setScanResult] = useState<any>(null);

  const cardQ = useQuery({
    queryKey: ['mobile-smart-id'],
    queryFn: async () => (await API.get('/smart-id/my-card')).data,
  });

  const handleVerify = async () => {
    if (!codeInput.trim()) return;
    try {
      const res = await API.post('/smart-id/verify', { qrOrCode: codeInput.trim(), scanContext: 'MOBILE_DESK' });
      setScanResult(res.data);
      showToast(res.data?.message || 'Verified ACTIVE ID', 'success');
    } catch (err: any) {
      setScanResult(err.response?.data || { verified: false, message: 'Verification failed' });
      showToast(err.response?.data?.message || 'Verification denied', 'error');
    }
  };

  const d = cardQ.data || {};
  const card = d.credential;
  const branding = d.institutionBranding || {};

  return (
    <ScreenShell
      title="Digital Smart ID"
      subtitle="Signed HMAC campus identity pass"
      refreshing={cardQ.isRefetching}
      onRefresh={() => cardQ.refetch()}
    >
      <View style={styles.stack}>
        {d.awaitingApproval ? (
          <ElevatedCard title="Approval Pending">
            <Text style={styles.note}>Parent approval is pending before student Smart ID unlocks.</Text>
          </ElevatedCard>
        ) : card ? (
          <View style={styles.idCard}>
            <View style={styles.topRow}>
              <Text style={styles.school}>{branding.name || 'Campus Institution'}</Text>
              <Badge label={card.status} tone={card.status === 'ACTIVE' ? 'green' : 'rose'} />
            </View>
            <Text style={styles.name}>{card.holderName}</Text>
            <Text style={styles.meta}>{card.holderRole} • {card.gradeOrDesignation}</Text>
            <Text style={styles.code}>Code: {card.cardCode} (v{card.tokenSecretVersion})</Text>
            {card.bloodGroup ? <Text style={styles.meta}>Blood Group: {card.bloodGroup}</Text> : null}
            {card.emergencyPhone ? <Text style={styles.meta}>Emergency: {card.emergencyPhone}</Text> : null}
            <View style={styles.tokenBox}>
              <Text style={styles.tokenLabel}>SIGNED QR TOKEN (HMAC-SHA256)</Text>
              <Text style={styles.tokenValue} selectable>{d.qrPayload}</Text>
            </View>
          </View>
        ) : (
          <ElevatedCard title="Smart ID">
            <Text style={styles.empty}>Loading your live campus credential...</Text>
          </ElevatedCard>
        )}

        {canScan && (
          <ElevatedCard title="Verify / Scan Campus Smart ID" subtitle="Instant Gate, Clinic & Library verification">
            <View style={styles.gap}>
              <FormField label="Signed Token or Card Code" value={codeInput} onChangeText={setCodeInput} placeholder="EDU:ID-... or ID-..." />
              <PillButton label="Verify Smart ID" onPress={handleVerify} />
              {scanResult && (
                <View style={[styles.resultBox, { borderColor: scanResult.verified ? Colors.emeraldBrand : Colors.roseBrand }]}>
                  <Text style={styles.resultTitle}>{scanResult.message}</Text>
                  {scanResult.liveContext?.approvedLeave && (
                    <Text style={styles.sub}>Approved Leave: {scanResult.liveContext.approvedLeave.leaveId}</Text>
                  )}
                  {scanResult.liveContext?.activeOutpass && (
                    <Text style={styles.sub}>Outpass: {scanResult.liveContext.activeOutpass.status}</Text>
                  )}
                  {scanResult.liveContext?.healthSummary && (
                    <Text style={styles.sub}>Allergies: {scanResult.liveContext.healthSummary.allergies || 'None'}</Text>
                  )}
                </View>
              )}
            </View>
          </ElevatedCard>
        )}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  gap: { gap: 10 },
  idCard: {
    borderRadius: Radii.lg,
    backgroundColor: '#064E3B',
    padding: 18,
    gap: 6,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  school: { fontSize: 13, fontWeight: '800', color: '#A7F3D0' },
  name: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', marginTop: 6 },
  meta: { fontSize: 12, fontWeight: '600', color: '#D1FAE5' },
  code: { fontSize: 12, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  tokenBox: { marginTop: 10, padding: 10, borderRadius: Radii.md, backgroundColor: 'rgba(0,0,0,0.28)' },
  tokenLabel: { fontSize: 9, fontWeight: '800', color: '#6EE7B7', letterSpacing: 1 },
  tokenValue: { fontSize: 11, color: '#FFFFFF', marginTop: 3 },
  resultBox: { padding: 12, borderRadius: Radii.md, borderWidth: 1.5, backgroundColor: Colors.surfaceMuted, gap: 4 },
  resultTitle: { fontSize: 13, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary },
  note: { fontSize: 13, color: Colors.amberBrand, fontWeight: '700' },
  empty: { fontSize: 13, color: Colors.textMuted, textAlign: 'center', paddingVertical: 14 },
});
