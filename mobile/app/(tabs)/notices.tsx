import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, MessageSquare, Plus, Send, Trash2 } from 'lucide-react-native';
import API from '../../src/services/api';
import { useAuth } from '../../src/context/AuthContext';
import { useToast } from '../../src/context/ToastContext';
import { useConfirm } from '../../src/context/ConfirmContext';
import { ScreenShell, FormField } from '../../src/components/ui/ScreenShell';
import { ElevatedCard } from '../../src/components/ui/ElevatedCard';
import { Badge } from '../../src/components/ui/StatCard';
import { PillButton } from '../../src/components/ui/PillButton';
import { EmptyState, SearchBar } from '../../src/components/ui/Common';
import { Colors, Radii } from '../../src/theme/tokens';
import { formatDate, getStatusTone } from '../../src/utils/formatters';
import type { NoticeRecord, TeacherRecord } from '../../src/types';

export default function NoticesTab() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'NOTICES' | 'MESSAGES' | 'SEARCH'>('NOTICES');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewNotice, setShowNewNotice] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticeAudience, setNoticeAudience] = useState('All Users');

  const [selectedTeacher, setSelectedTeacher] = useState<TeacherRecord | null>(null);
  const [messageText, setMessageText] = useState('');

  const canManageNotices = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'].includes(
    user?.role || ''
  );

  const noticesQ = useQuery({
    queryKey: ['notices'],
    queryFn: async () => {
      const res = await API.get('/notices');
      return (res.data?.notices || []) as NoticeRecord[];
    },
  });

  const teachersQ = useQuery({
    queryKey: ['teachers-for-chat'],
    enabled: tab === 'MESSAGES',
    queryFn: async () => {
      const res = await API.get('/teachers');
      return (res.data?.teachers || []) as TeacherRecord[];
    },
  });

  const messagesQ = useQuery({
    queryKey: ['comm-messages', user?.email, selectedTeacher?.email],
    enabled: tab === 'MESSAGES',
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (user?.role === 'PARENT' || user?.role === 'STUDENT') {
        params.studentEmail = user?.studentEmail || user?.email;
      }
      const res = await API.get('/communication/messages', { params });
      return (res.data?.messages || []) as Array<{
        _id: string;
        senderName?: string;
        senderRole?: string;
        teacherName?: string;
        subject?: string;
        message: string;
        createdAt?: string;
      }>;
    },
  });

  const globalSearchQ = useQuery({
    queryKey: ['global-search', searchQuery],
    enabled: tab === 'SEARCH' && searchQuery.trim().length >= 2,
    queryFn: async () => {
      const res = await API.get('/admin/search', { params: { q: searchQuery.trim() } });
      return res.data?.data as {
        students: Array<{ _id: string; name: string; studentId: string; gradeClass: string }>;
        teachers: Array<{ _id: string; name: string; department?: string; email: string }>;
        books: Array<{ _id: string; title: string; author: string }>;
        notices: Array<{ _id: string; title: string; category?: string }>;
      };
    },
  });

  const createNoticeM = useMutation({
    mutationFn: async () => {
      return API.post('/notices', {
        title: noticeTitle.trim(),
        content: noticeContent.trim(),
        audience: noticeAudience,
        priority: 'Normal',
        category: 'General',
      });
    },
    onSuccess: () => {
      setNoticeTitle('');
      setNoticeContent('');
      setShowNewNotice(false);
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      showToast('Circular published to MongoDB!', 'success');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to publish circular.';
      showToast(msg, 'error');
    },
  });

  const deleteNoticeM = useMutation({
    mutationFn: (id: string) => API.delete(`/notices/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      showToast('Notice removed.', 'info');
    },
  });

  const sendMsgM = useMutation({
    mutationFn: async () => {
      return API.post('/communication/messages', {
        studentEmail: user?.studentEmail || user?.email,
        teacherEmail: selectedTeacher?.email || teachersQ.data?.[0]?.email || '',
        teacherName: selectedTeacher?.name || teachersQ.data?.[0]?.name || 'Faculty',
        subject: selectedTeacher?.subject || 'General Consultation',
        message: messageText.trim(),
      });
    },
    onSuccess: () => {
      setMessageText('');
      queryClient.invalidateQueries({ queryKey: ['comm-messages'] });
      showToast('Message delivered!', 'success');
    },
    onError: () => showToast('Failed to send message.', 'error'),
  });

  const handleDeleteNotice = async (item: NoticeRecord) => {
    const ok = await confirm({
      title: 'Delete Circular',
      message: `Remove "${item.title}" from the notice board?`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) deleteNoticeM.mutate(item._id);
  };

  return (
    <ScreenShell
      title="Communication"
      subtitle="Circulars, Messages & Live Search"
      refreshing={noticesQ.isRefetching || messagesQ.isRefetching}
      onRefresh={() => {
        noticesQ.refetch();
        if (tab === 'MESSAGES') messagesQ.refetch();
      }}
      rightAction={
        canManageNotices && tab === 'NOTICES' ? (
          <PillButton
            label={showNewNotice ? 'Close' : 'Publish'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowNewNotice(!showNewNotice)}
          />
        ) : null
      }
    >
      <View style={styles.segmentWrap}>
        {(['NOTICES', 'MESSAGES', 'SEARCH'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[styles.segBtn, tab === t && styles.segActive]}
          >
            <Text style={[styles.segText, tab === t && styles.segTextActive]}>
              {t === 'NOTICES' ? 'Notice Board' : t === 'MESSAGES' ? 'Messages' : 'Live Search'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'NOTICES' && (
        <View style={{ gap: 12 }}>
          {showNewNotice && canManageNotices && (
            <ElevatedCard title="Publish Circular">
              <View style={{ gap: 10 }}>
                <FormField
                  label="Circular Title"
                  required
                  value={noticeTitle}
                  onChangeText={setNoticeTitle}
                  placeholder="e.g. Semester Exam Schedule"
                />
                <FormField
                  label="Target Audience"
                  value={noticeAudience}
                  onChangeText={setNoticeAudience}
                  placeholder="All Users / Students / Parents / Teachers"
                />
                <FormField
                  label="Announcement Content"
                  required
                  multiline
                  value={noticeContent}
                  onChangeText={setNoticeContent}
                  placeholder="Write official notice details..."
                />
                <PillButton
                  label="Publish to Notice Board"
                  variant="green"
                  loading={createNoticeM.isPending}
                  onPress={() => {
                    if (!noticeTitle.trim() || !noticeContent.trim()) {
                      showToast('Title and content are required.', 'error');
                      return;
                    }
                    createNoticeM.mutate();
                  }}
                />
              </View>
            </ElevatedCard>
          )}

          {(noticesQ.data || []).length === 0 ? (
            <EmptyState
              icon={<Bell size={22} color={Colors.textMuted} />}
              title="No Active Circulars"
              description="Official notices published by administration will appear here."
            />
          ) : (
            (noticesQ.data || []).map((n) => (
              <ElevatedCard key={n._id}>
                <View style={styles.noticeTop}>
                  <Badge label={n.category || 'Notice'} tone={getStatusTone(n.priority)} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Text style={styles.dateText}>{formatDate(n.date || n.createdAt)}</Text>
                    {canManageNotices && (
                      <TouchableOpacity onPress={() => handleDeleteNotice(n)} hitSlop={8}>
                        <Trash2 size={16} color={Colors.roseBrand} />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <Text style={styles.noticeTitle}>{n.title}</Text>
                <Text style={styles.noticeBody}>{n.content}</Text>
                {n.audience ? (
                  <Text style={styles.audience}>Audience: {n.audience}</Text>
                ) : null}
              </ElevatedCard>
            ))
          )}
        </View>
      )}

      {tab === 'MESSAGES' && (
        <View style={{ gap: 12 }}>
          <ElevatedCard title="Send Message" subtitle="Consultative Parent-Teacher Desk">
            <View style={{ gap: 10 }}>
              {(teachersQ.data || []).length > 0 && (
                <View style={styles.teacherChips}>
                  {(teachersQ.data || []).slice(0, 6).map((tch) => {
                    const active = (selectedTeacher?._id || teachersQ.data?.[0]?._id) === tch._id;
                    return (
                      <TouchableOpacity
                        key={tch._id}
                        onPress={() => setSelectedTeacher(tch)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {tch.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              <FormField
                label="Message"
                multiline
                value={messageText}
                onChangeText={setMessageText}
                placeholder="Write your question or update..."
              />
              <PillButton
                label="Send Message"
                variant="blue"
                icon={<Send size={15} color="#FFFFFF" />}
                loading={sendMsgM.isPending}
                onPress={() => {
                  if (!messageText.trim()) {
                    showToast('Please enter a message.', 'error');
                    return;
                  }
                  sendMsgM.mutate();
                }}
              />
            </View>
          </ElevatedCard>

          {(messagesQ.data || []).length === 0 ? (
            <EmptyState
              icon={<MessageSquare size={22} color={Colors.textMuted} />}
              title="No Messages Yet"
              description="Start a conversation with faculty using the form above."
            />
          ) : (
            (messagesQ.data || []).map((m) => (
              <ElevatedCard key={m._id}>
                <View style={styles.noticeTop}>
                  <Text style={styles.noticeTitle}>
                    {m.senderName || 'User'} {m.teacherName ? `→ ${m.teacherName}` : ''}
                  </Text>
                  <Text style={styles.dateText}>{formatDate(m.createdAt)}</Text>
                </View>
                <Text style={styles.noticeBody}>{m.message}</Text>
              </ElevatedCard>
            ))
          )}
        </View>
      )}

      {tab === 'SEARCH' && (
        <View style={{ gap: 12 }}>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search students, faculty, books, notices..."
          />

          {searchQuery.trim().length < 2 ? (
            <EmptyState
              icon={<Bell size={22} color={Colors.textMuted} />}
              title="Live MongoDB Search"
              description="Type at least 2 characters to search across campus records."
            />
          ) : globalSearchQ.isLoading ? (
            <Text style={styles.dateText}>Searching database...</Text>
          ) : (
            <View style={{ gap: 12 }}>
              {(globalSearchQ.data?.students || []).length > 0 && (
                <ElevatedCard title="Students">
                  {globalSearchQ.data!.students.map((s) => (
                    <Text key={s._id} style={styles.searchRow}>
                      • {s.name} ({s.studentId} • {s.gradeClass})
                    </Text>
                  ))}
                </ElevatedCard>
              )}
              {(globalSearchQ.data?.teachers || []).length > 0 && (
                <ElevatedCard title="Faculty">
                  {globalSearchQ.data!.teachers.map((t) => (
                    <Text key={t._id} style={styles.searchRow}>
                      • {t.name} ({t.department || t.email})
                    </Text>
                  ))}
                </ElevatedCard>
              )}
              {(globalSearchQ.data?.books || []).length > 0 && (
                <ElevatedCard title="Library Books">
                  {globalSearchQ.data!.books.map((b) => (
                    <Text key={b._id} style={styles.searchRow}>
                      • {b.title} — {b.author}
                    </Text>
                  ))}
                </ElevatedCard>
              )}
              {(globalSearchQ.data?.notices || []).length > 0 && (
                <ElevatedCard title="Notices">
                  {globalSearchQ.data!.notices.map((n) => (
                    <Text key={n._id} style={styles.searchRow}>
                      • {n.title}
                    </Text>
                  ))}
                </ElevatedCard>
              )}
            </View>
          )}
        </View>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: Radii.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segActive: { backgroundColor: Colors.surface },
  segText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  segTextActive: { color: Colors.emeraldDeep, fontWeight: '800' },
  noticeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  dateText: { fontSize: 11, fontWeight: '600', color: Colors.textSecondary },
  noticeTitle: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary, marginBottom: 4 },
  noticeBody: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  audience: { fontSize: 11, fontWeight: '700', color: Colors.blueBrand, marginTop: 8 },
  teacherChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.emeraldSoft, borderColor: Colors.emeraldBrand },
  chipText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary },
  chipTextActive: { color: Colors.emeraldDeep },
  searchRow: { fontSize: 13, color: Colors.textPrimary, paddingVertical: 4, fontWeight: '600' },
});
