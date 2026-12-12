import React, { useEffect, useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Colors, Radii } from '../theme/tokens';

export const DemoTrialNotice: React.FC = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [plans, setPlans] = useState<Array<{ code: string; name: string; monthlyPrice: number; yearlyPrice: number; currencySymbol?: string }>>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [showPlans, setShowPlans] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  useEffect(() => {
    if (!user || user.role === 'SUPER_ADMIN') { setStatus(''); return; }
    let mounted = true;
    API.get('/institutions/my-entitlements').then((response) => {
      if (!mounted || !response.data?.demo) return;
      setStatus(String(response.data.demo.status || ''));
      setRemaining(Number(response.data.demo.remainingMs) || 0);
    }).catch(() => {});
    return () => { mounted = false; };
  }, [user?._id, user?.role]);
  useEffect(() => {
    if (!status) return;
    const timer = setInterval(() => setRemaining((value) => Math.max(0, value - 60_000)), 60_000);
    return () => clearInterval(timer);
  }, [status]);
  if (!status) return null;
  const days = Math.ceil(remaining / 86_400_000);
  const openPlans = async () => {
    try {
      const response = await API.get('/plans/public');
      setPlans(response.data?.plans || []);
      if (!response.data?.plans?.length) { Alert.alert('Plans unavailable', 'No active subscription plans are available from the server.'); return; }
      setShowPlans(true);
    } catch { Alert.alert('Plans unavailable', 'Subscription plans could not be loaded.'); }
  };
  const sendRequest = async () => {
    const plan = plans[selectedIndex];
    if (!plan) return;
    try {
      const response = await API.post('/institutions/subscription-request', { planCode: plan.code, billingCycle: cycle });
      setRequestSent(true); setShowPlans(false);
      Alert.alert('Request sent', response.data?.message || 'Super Admin will review the subscription request.');
    } catch (error: any) { Alert.alert('Request failed', error.response?.data?.message || 'Could not send the subscription request.'); }
  };
  const plan = plans[selectedIndex];
  return <>
    <View style={[styles.banner, status === 'GRACE' && styles.grace]}>
      <Text style={styles.text}>{status === 'GRACE' ? `Demo grace period · ${days} day${days === 1 ? '' : 's'} left. Upgrade to keep access.` : `All-feature demo · ${days} day${days === 1 ? '' : 's'} remaining.`}</Text>
      {user?.role === 'INSTITUTION_ADMIN' ? <TouchableOpacity onPress={openPlans}><Text style={styles.action}>{requestSent ? 'Plan request sent' : 'Choose a plan'}</Text></TouchableOpacity> : null}
    </View>
    <Modal visible={showPlans} transparent animationType="fade" onRequestClose={() => setShowPlans(false)}>
      <View style={styles.backdrop}><View style={styles.dialog}>
        <Text style={styles.title}>Choose a subscription plan</Text>
        {plan ? <>
          <View style={styles.planRow}>
            <TouchableOpacity onPress={() => setSelectedIndex((selectedIndex + plans.length - 1) % plans.length)}><Text style={styles.action}>‹</Text></TouchableOpacity>
            <View style={styles.planDetail}><Text style={styles.title}>{plan.name}</Text><Text style={styles.text}>{plan.currencySymbol || '₹'}{cycle === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice} / {cycle.toLowerCase()}</Text></View>
            <TouchableOpacity onPress={() => setSelectedIndex((selectedIndex + 1) % plans.length)}><Text style={styles.action}>›</Text></TouchableOpacity>
          </View>
          <View style={styles.planRow}>
            {(['MONTHLY', 'YEARLY'] as const).map((option) => <TouchableOpacity key={option} style={[styles.cycleButton, cycle === option && styles.cycleActive]} onPress={() => setCycle(option)}><Text style={styles.text}>{option}</Text></TouchableOpacity>)}
          </View>
          <Text style={styles.disclaimer}>Request is sent to Super Admin. Portal access changes after payment verification; no payment is collected here.</Text>
          <TouchableOpacity style={styles.submit} onPress={sendRequest}><Text style={styles.submitText}>Send plan request</Text></TouchableOpacity>
        </> : null}
        <TouchableOpacity onPress={() => setShowPlans(false)} style={styles.cancel}><Text style={styles.text}>Cancel</Text></TouchableOpacity>
      </View></View>
    </Modal>
  </>;
};

const styles = StyleSheet.create({
  banner: { marginHorizontal: 12, marginTop: 4, marginBottom: 4, padding: 11, borderRadius: Radii.xl, backgroundColor: Colors.emeraldSoft, borderWidth: 1, borderColor: Colors.emeraldBrand },
  grace: { backgroundColor: '#FFF7E6', borderColor: '#F2C46D' },
  text: { color: Colors.textPrimary, fontSize: 11, fontWeight: '800' },
  action: { color: Colors.emeraldDeep, fontSize: 11, fontWeight: '900' },
  backdrop: { flex: 1, justifyContent: 'center', padding: 22, backgroundColor: 'rgba(15,23,42,0.42)' },
  dialog: { borderRadius: Radii.xl, padding: 18, backgroundColor: Colors.surface, gap: 14 },
  title: { color: Colors.textPrimary, fontSize: 16, fontWeight: '900' },
  planRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  planDetail: { alignItems: 'center', gap: 5 },
  cycleButton: { padding: 10, borderWidth: 1, borderColor: Colors.border, borderRadius: Radii.pill },
  cycleActive: { backgroundColor: Colors.emeraldSoft, borderColor: Colors.emeraldBrand },
  disclaimer: { color: Colors.textSecondary, fontSize: 11, lineHeight: 16 },
  submit: { alignItems: 'center', padding: 12, borderRadius: Radii.pill, backgroundColor: Colors.emeraldBrand },
  submitText: { color: '#fff', fontSize: 12, fontWeight: '900' },
  cancel: { alignItems: 'center', padding: 8 },
});
