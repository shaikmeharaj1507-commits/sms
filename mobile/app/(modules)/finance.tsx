import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Download, IndianRupee, Receipt } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { generateAndShareReceiptPdf } from '../../src/components/pdf/receiptPdf';
import { Colors, Radii } from '../../src/theme/tokens';
import { formatDate, formatINR, getStatusTone } from '../../src/utils/formatters';
import type { FeeInvoiceRecord, FeePaymentRecord } from '../../src/types';

export default function FinanceModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ tab?: string }>();

  const isStaff = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'ACCOUNTANT'].includes(
    user?.role || ''
  );

  const [tab, setTab] = useState<'invoices' | 'receipts' | 'collect' | 'dues' | 'structures'>(
    (params.tab as 'invoices' | 'receipts' | 'collect' | 'dues' | 'structures') || 'invoices'
  );

  const [collectForm, setCollectForm] = useState({
    studentName: '',
    studentRoll: '',
    gradeClass: 'Grade 10',
    amountPaid: '',
    paymentMode: 'UPI',
    transactionReference: '',
  });

  const myInvoicesQ = useQuery({
    queryKey: ['my-invoices'],
    enabled: !isStaff,
    queryFn: async () => {
      const res = await API.get('/finance/my-invoices');
      return {
        invoices: (res.data?.invoices || res.data?.data?.invoices || []) as FeeInvoiceRecord[],
        payments: (res.data?.payments || res.data?.data?.payments || []) as FeePaymentRecord[],
      };
    },
  });

  const staffInvoicesQ = useQuery({
    queryKey: ['staff-invoices'],
    enabled: isStaff && (tab === 'invoices' || tab === 'dues'),
    queryFn: async () => {
      const res = await API.get(tab === 'dues' ? '/finance/dues' : '/finance/student-fees');
      return (res.data?.data || []) as FeeInvoiceRecord[];
    },
  });

  const receiptsQ = useQuery({
    queryKey: ['finance-receipts'],
    enabled: isStaff && tab === 'receipts',
    queryFn: async () => {
      const res = await API.get('/finance/receipts');
      return (res.data?.data || []) as FeePaymentRecord[];
    },
  });

  const structuresQ = useQuery({
    queryKey: ['finance-structures'],
    enabled: tab === 'structures',
    queryFn: async () => {
      const res = await API.get('/finance/fee-structures');
      return (res.data?.data || []) as Array<{
        _id: string;
        name: string;
        gradeClass: string;
        totalAmount: number;
        frequency?: string;
      }>;
    },
  });

  const collectM = useMutation({
    mutationFn: () =>
      API.post('/finance/collect', {
        ...collectForm,
        amountPaid: Number(collectForm.amountPaid),
      }),
    onSuccess: (res) => {
      setCollectForm({
        studentName: '',
        studentRoll: '',
        gradeClass: 'Grade 10',
        amountPaid: '',
        paymentMode: 'UPI',
        transactionReference: '',
      });
      queryClient.invalidateQueries({ queryKey: ['finance-receipts'] });
      queryClient.invalidateQueries({ queryKey: ['staff-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['accountant-dashboard'] });
      showToast(res.data?.message || 'Payment collected!', 'success');
      setTab('receipts');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to collect payment.';
      showToast(msg, 'error');
    },
  });

  const handleDownloadReceipt = async (p: FeePaymentRecord) => {
    try {
      await generateAndShareReceiptPdf({
        receiptNumber: p.receiptNumber || 'REC-EDUOS',
        invoiceId: p.invoiceNumber,
        studentName: p.studentName || user?.name || 'Student',
        studentRoll: p.studentRoll,
        gradeClass: p.gradeClass,
        paymentDate: formatDate(p.paymentDate || p.createdAt),
        amountPaid: p.amountPaid,
        paymentMode: p.paymentMode,
        transactionReference: p.transactionReference,
        collectedBy: p.collectedBy,
      });
    } catch {
      showToast('Unable to generate PDF receipt on this device.', 'error');
    }
  };

  const invoicesList = isStaff ? staffInvoicesQ.data || [] : myInvoicesQ.data?.invoices || [];
  const receiptsList = isStaff ? receiptsQ.data || [] : myInvoicesQ.data?.payments || [];

  const availableTabs = isStaff
    ? (['invoices', 'collect', 'receipts', 'dues', 'structures'] as const)
    : (['invoices', 'receipts'] as const);

  return (
    <ScreenShell
      title="Fees & Finance"
      subtitle="Live Invoices & PDF Receipts"
      showBack
      refreshing={myInvoicesQ.isRefetching || staffInvoicesQ.isRefetching || receiptsQ.isRefetching}
      onRefresh={() => {
        myInvoicesQ.refetch();
        staffInvoicesQ.refetch();
        receiptsQ.refetch();
      }}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        {availableTabs.map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tabChip, tab === t && styles.tabChipActive]}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {(tab === 'invoices' || tab === 'dues') &&
        (invoicesList.length === 0 ? (
          <EmptyState
            icon={<IndianRupee size={22} color={Colors.textMuted} />}
            title={tab === 'dues' ? 'No Pending Dues' : 'No Fee Invoices'}
            description="Fee invoices assigned in the accounts ledger will appear here."
          />
        ) : (
          invoicesList.map((inv) => (
            <ElevatedCard key={inv._id}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{inv.studentName || inv.feeStructureName || 'Fee Invoice'}</Text>
                  <Text style={styles.sub}>
                    {inv.invoiceNumber || 'INV'} • {inv.gradeClass || 'Class'}
                    {inv.studentRoll ? ` • Roll ${inv.studentRoll}` : ''}
                  </Text>
                  <Text style={styles.sub}>
                    Total: {formatINR(inv.totalAmount)} • Paid: {formatINR(inv.paidAmount)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Badge label={inv.status} tone={getStatusTone(inv.status)} />
                  <Text style={styles.dueAmt}>Due: {formatINR(inv.dueAmount)}</Text>
                </View>
              </View>
            </ElevatedCard>
          ))
        ))}

      {tab === 'receipts' &&
        (receiptsList.length === 0 ? (
          <EmptyState
            icon={<Receipt size={22} color={Colors.textMuted} />}
            title="No Payment Receipts"
            description="Completed fee payment receipts appear here with PDF export."
          />
        ) : (
          receiptsList.map((p) => (
            <ElevatedCard key={p._id}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{p.receiptNumber || 'Receipt'}</Text>
                  <Text style={styles.sub}>
                    {p.studentName || 'Student'} • {p.paymentMode} • {formatDate(p.paymentDate || p.createdAt)}
                  </Text>
                </View>
                <Text style={styles.paidAmt}>{formatINR(p.amountPaid)}</Text>
              </View>
              <View style={{ marginTop: 10 }}>
                <PillButton
                  label="Download / Share PDF"
                  size="sm"
                  variant="blue"
                  icon={<Download size={14} color="#FFFFFF" />}
                  onPress={() => handleDownloadReceipt(p)}
                />
              </View>
            </ElevatedCard>
          ))
        ))}

      {tab === 'collect' && isStaff && (
        <ElevatedCard title="Cashier Fee Collection" subtitle="Generates receipt & updates ledger">
          <View style={{ gap: 10 }}>
            <FormField
              label="Student Name"
              required
              value={collectForm.studentName}
              onChangeText={(v) => setCollectForm({ ...collectForm, studentName: v })}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Roll No"
                  value={collectForm.studentRoll}
                  onChangeText={(v) => setCollectForm({ ...collectForm, studentRoll: v })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Class"
                  value={collectForm.gradeClass}
                  onChangeText={(v) => setCollectForm({ ...collectForm, gradeClass: v })}
                />
              </View>
            </View>
            <FormField
              label="Amount (INR)"
              required
              value={collectForm.amountPaid}
              onChangeText={(v) => setCollectForm({ ...collectForm, amountPaid: v })}
              keyboardType="numeric"
              placeholder="e.g. 5000"
            />
            <View style={styles.modeRow}>
              {(['UPI', 'CASH', 'CARD', 'BANK_TRANSFER'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setCollectForm({ ...collectForm, paymentMode: m })}
                  style={[styles.modeChip, collectForm.paymentMode === m && styles.modeChipActive]}
                >
                  <Text
                    style={[
                      styles.modeText,
                      collectForm.paymentMode === m && styles.modeTextActive,
                    ]}
                  >
                    {m}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <FormField
              label="Transaction Reference"
              value={collectForm.transactionReference}
              onChangeText={(v) => setCollectForm({ ...collectForm, transactionReference: v })}
              placeholder="UPI Ref / Cheque / Cash Desk"
            />
            <PillButton
              label="Collect Payment & Issue Receipt"
              variant="green"
              size="lg"
              icon={<CreditCard size={16} color="#FFFFFF" />}
              loading={collectM.isPending}
              onPress={() => {
                if (!collectForm.studentName.trim() || Number(collectForm.amountPaid) <= 0) {
                  showToast('Student name and valid amount are required.', 'error');
                  return;
                }
                collectM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {tab === 'structures' &&
        ((structuresQ.data || []).length === 0 ? (
          <EmptyState
            icon={<IndianRupee size={22} color={Colors.textMuted} />}
            title="No Fee Structures"
            description="Fee structures created by administration will appear here."
          />
        ) : (
          (structuresQ.data || []).map((st) => (
            <ElevatedCard key={st._id}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{st.name}</Text>
                  <Text style={styles.sub}>
                    {st.gradeClass} • {st.frequency || 'Annual'}
                  </Text>
                </View>
                <Text style={styles.paidAmt}>{formatINR(st.totalAmount)}</Text>
              </View>
            </ElevatedCard>
          ))
        ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  tabRow: { gap: 8, paddingVertical: 2 },
  tabChip: {
    paddingHorizontal: 15,
    minHeight: 38,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  tabChipActive: { backgroundColor: Colors.emeraldBrand, borderColor: Colors.emeraldBrand },
  tabText: { fontSize: 12, fontWeight: '800', color: Colors.textSecondary },
  tabTextActive: { color: '#FFFFFF' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  dueAmt: { fontSize: 13, fontWeight: '900', color: Colors.roseBrand },
  paidAmt: { fontSize: 15, fontWeight: '900', color: Colors.emeraldDeep },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
  },
  modeChipActive: { backgroundColor: Colors.blueSoft, borderColor: Colors.blueBrand },
  modeText: { fontSize: 11, fontWeight: '800', color: Colors.textSecondary },
  modeTextActive: { color: Colors.blueDeep },
});
