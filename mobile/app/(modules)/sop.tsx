import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';
import { BookOpenCheck } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { ScreenShell } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { Colors } from '../../src/theme/tokens';

export default function SopModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canEdit = user?.role === 'INSTITUTION_ADMIN' || user?.role === 'PRINCIPAL';
  const [data, setData] = useState<any>(null);
  const [draft, setDraft] = useState({ title: '', content: '' });
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await API.get('/sop');
      const next = response.data?.data;
      setData(next || null);
      if (next) setDraft({ title: next.title || '', content: next.content || '' });
    } catch (error: any) { showToast(error.response?.data?.message || 'Unable to load the school SOP.', 'error'); }
    finally { setLoading(false); }
  }, [showToast]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!draft.title.trim() || !draft.content.trim()) { showToast('Add both a title and SOP content.', 'error'); return; }
    setSaving(true);
    try { await API.put('/sop', draft); setEditing(false); showToast('School SOP saved.', 'success'); await load(); }
    catch (error: any) { showToast(error.response?.data?.message || 'Unable to save SOP.', 'error'); }
    finally { setSaving(false); }
  };

  return <ScreenShell title="School SOP & Rules" subtitle={data?.institution?.name || 'Institution-wide guidance'}>
    {loading ? <ActivityIndicator color={Colors.emeraldBrand} /> : <ElevatedCard title={editing ? 'Edit School SOP' : data?.title || 'School Standard Operating Procedures'} subtitle={data?.updatedAt ? `Updated ${new Date(data.updatedAt).toLocaleDateString()}` : 'Guidance for every role at your institution'}>
      {editing ? <View style={{ gap: 12 }}>
        <TextInput value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} placeholder="SOP title" maxLength={160} style={{ borderWidth: 1, borderColor: Colors.border, borderRadius: 12, padding: 12, color: Colors.textPrimary, fontWeight: '700' }} />
        <TextInput value={draft.content} onChangeText={(content) => setDraft({ ...draft, content })} placeholder="School policies and procedures" multiline textAlignVertical="top" maxLength={50000} style={{ minHeight: 280, borderWidth: 1, borderColor: Colors.border, borderRadius: 12, padding: 12, color: Colors.textPrimary, lineHeight: 22 }} />
        <Text style={{ color: Colors.textMuted, fontSize: 11 }}>Edits apply only to {data?.institution?.name || 'your institution'}.</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}><PillButton label="Cancel" variant="outline" onPress={() => { setEditing(false); setDraft({ title: data?.title || '', content: data?.content || '' }); }} /><PillButton label="Save SOP" icon={<BookOpenCheck size={16} color="#fff" />} onPress={save} loading={saving} /></View>
      </View> : <View style={{ gap: 14 }}>
        {data?.institution?.logo ? <View style={{ alignItems: 'center' }}><Text style={{ color: Colors.emeraldBrand, fontWeight: '800' }}>{data.institution.name}</Text></View> : null}
        {data?.content ? <Text style={{ color: Colors.textPrimary, lineHeight: 23, fontSize: 14 }}>{data.content}</Text> : <Text style={{ color: Colors.textSecondary, lineHeight: 21 }}>Your school has not published operating procedures yet.</Text>}
        {canEdit && <PillButton label="Edit School SOP" variant="green" onPress={() => setEditing(true)} />}
      </View>}
    </ElevatedCard>}
  </ScreenShell>;
}
