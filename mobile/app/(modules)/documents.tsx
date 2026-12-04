import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileCheck, Plus, Trash2 } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState } from '../../src/components/ui/Common';
import { generateAndShareCertificatePdf } from '../../src/components/pdf/receiptPdf';
import { Colors } from '../../src/theme/tokens';

interface DocItem {
  _id: string;
  docId: string;
  docName: string;
  category?: string;
  studentName?: string;
  studentRoll?: string;
  issueDate?: string;
  verifiedBy?: string;
  status?: string;
}

export default function DocumentsModuleScreen() {
  const { user, institutionName, institutionBranding } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const canIssue = user?.role === 'PRINCIPAL';
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    docName: '',
    category: 'Bonafide Certificate',
    studentName: '',
    studentRoll: '',
    studentEmail: '',
  });

  const docsQ = useQuery({
    queryKey: ['vault-documents'],
    queryFn: async () => {
      const res = await API.get('/documents');
      return (res.data?.documents || res.data?.data || []) as DocItem[];
    },
  });

  const createM = useMutation({
    mutationFn: () => API.post('/documents', form),
    onSuccess: () => {
      setShowAdd(false);
      setForm({
        docName: '',
        category: 'Bonafide Certificate',
        studentName: '',
        studentRoll: '',
        studentEmail: '',
      });
      queryClient.invalidateQueries({ queryKey: ['vault-documents'] });
      showToast('Certificate issued to vault!', 'success');
    },
    onError: () => showToast('Failed to issue document.', 'error'),
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => API.delete(`/documents/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vault-documents'] });
      showToast('Document deleted.', 'info');
    },
  });

  return (
    <ScreenShell
      title="Document Vault"
      subtitle="Verified Academic Certificates"
      showBack
      refreshing={docsQ.isRefetching}
      onRefresh={() => docsQ.refetch()}
      rightAction={
        canIssue ? (
          <PillButton
            label={showAdd ? 'Close' : 'Issue Doc'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowAdd(!showAdd)}
          />
        ) : null
      }
    >
      {showAdd && canIssue && (
        <ElevatedCard title="Issue Institutional Certificate">
          <View style={{ gap: 10 }}>
            <FormField
              label="Document Title"
              required
              value={form.docName}
              onChangeText={(v) => setForm({ ...form, docName: v })}
              placeholder="e.g. Bonafide Certificate"
            />
            <FormField
              label="Student Name"
              required
              value={form.studentName}
              onChangeText={(v) => setForm({ ...form, studentName: v })}
            />
            <FormField
              label="Student Roll No"
              value={form.studentRoll}
              onChangeText={(v) => setForm({ ...form, studentRoll: v })}
            />
            <FormField
              label="Student Email"
              value={form.studentEmail}
              onChangeText={(v) => setForm({ ...form, studentEmail: v })}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <PillButton
              label="Issue & Verify"
              variant="green"
              loading={createM.isPending}
              onPress={() => {
                if (!form.docName.trim() || !form.studentName.trim()) {
                  showToast('Title and student name are required.', 'error');
                  return;
                }
                createM.mutate();
              }}
            />
          </View>
        </ElevatedCard>
      )}

      {(docsQ.data || []).length === 0 ? (
        <EmptyState
          icon={<FileCheck size={22} color={Colors.textMuted} />}
          title="No Documents in Vault"
          description="Verified academic certificates issued for your account appear here."
        />
      ) : (
        (docsQ.data || []).map((doc) => (
          <ElevatedCard key={doc._id}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{doc.docName}</Text>
                <Text style={styles.sub}>
                  {doc.docId} • {doc.studentName} • {doc.issueDate || 'Issued'}
                </Text>
                <Text style={styles.sub}>Verified by: {doc.verifiedBy || 'Registrar'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 8 }}>
                <Badge label={doc.status || 'VERIFIED'} tone="green" />
                {canIssue && (
                  <TouchableOpacity
                    onPress={async () => {
                      const ok = await confirm({
                        title: 'Delete Document',
                        message: `Remove "${doc.docName}" from vault?`,
                        confirmLabel: 'Delete',
                        destructive: true,
                      });
                      if (ok) deleteM.mutate(doc._id);
                    }}
                  >
                    <Trash2 size={16} color={Colors.roseBrand} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
            <View style={{ marginTop: 10 }}>
              <PillButton
                label="Download / Share PDF"
                size="sm"
                variant="blue"
                icon={<Download size={14} color="#FFFFFF" />}
                onPress={async () => {
                  try {
                    await generateAndShareCertificatePdf({
                      title: doc.docName,
                      studentName: doc.studentName,
                      docType: doc.category,
                      serialNo: doc.docId,
                      issuedDate: doc.issueDate,
                      institutionName: institutionBranding?.name || institutionName,
                      institutionLogo: institutionBranding?.logo,
                      institutionAddress: institutionBranding?.address,
                      institutionPhone: institutionBranding?.phone,
                      institutionEmail: institutionBranding?.email,
                      institutionAffiliation: institutionBranding?.affiliation,
                    });
                  } catch {
                    showToast('Failed to export PDF certificate.', 'error');
                  }
                }}
              />
            </View>
          </ElevatedCard>
        ))
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
});
