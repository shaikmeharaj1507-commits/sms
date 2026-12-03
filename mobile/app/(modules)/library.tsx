import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus, RotateCcw, Trash2 } from 'lucide-react-native';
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
import { formatDate, formatINR, getStatusTone } from '../../src/utils/formatters';

interface BookDoc {
  _id: string;
  title: string;
  author: string;
  isbn?: string;
  category?: string;
  totalCopies: number;
  available?: number;
  availableCopies?: number;
  shelfLocation?: string;
}

export default function LibraryModuleScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ tab?: string }>();

  const isStaff = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'LIBRARIAN'].includes(
    user?.role || ''
  );

  const [tab, setTab] = useState<'catalog' | 'circulation' | 'fines'>(
    (params.tab as 'catalog' | 'circulation' | 'fines') || 'catalog'
  );
  const [search, setSearch] = useState('');
  const [showAddBook, setShowAddBook] = useState(false);

  const [bookForm, setBookForm] = useState({
    title: '',
    author: '',
    category: 'Academic',
    isbn: '',
    totalCopies: '3',
    shelfLocation: 'Rack A-1',
  });

  const [issueForm, setIssueForm] = useState({
    bookId: '',
    studentName: '',
    studentEmail: '',
  });

  const booksQ = useQuery({
    queryKey: ['library-books', search],
    queryFn: async () => {
      const res = await API.get('/library/books', { params: { search: search.trim() } });
      return (res.data?.books || []) as BookDoc[];
    },
  });

  const issuesQ = useQuery({
    queryKey: ['library-issues'],
    enabled: isStaff && tab !== 'catalog',
    queryFn: async () => {
      const res = await API.get('/library/issues');
      return (res.data?.issues || []) as Array<{
        _id: string;
        bookTitle?: string;
        bookId?: { title?: string };
        studentName?: string;
        studentEmail?: string;
        dueDate?: string;
        status: string;
        fineAmount?: number;
      }>;
    },
  });

  const finesQ = useQuery({
    queryKey: ['library-fines'],
    enabled: isStaff && tab === 'fines',
    queryFn: async () => {
      const res = await API.get('/library/fines');
      return (res.data?.fines || res.data?.data || []) as Array<{
        _id: string;
        studentName?: string;
        bookTitle?: string;
        fineAmount?: number;
        status: string;
      }>;
    },
  });

  const addBookM = useMutation({
    mutationFn: () =>
      API.post('/library/books', {
        ...bookForm,
        totalCopies: Number(bookForm.totalCopies) || 1,
      }),
    onSuccess: () => {
      setShowAddBook(false);
      setBookForm({
        title: '',
        author: '',
        category: 'Academic',
        isbn: '',
        totalCopies: '3',
        shelfLocation: 'Rack A-1',
      });
      queryClient.invalidateQueries({ queryKey: ['library-books'] });
      showToast('Book added to catalog!', 'success');
    },
    onError: () => showToast('Failed to add book.', 'error'),
  });

  const deleteBookM = useMutation({
    mutationFn: (id: string) => API.delete(`/library/books/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library-books'] });
      showToast('Book removed from catalog.', 'info');
    },
  });

  const issueBookM = useMutation({
    mutationFn: () =>
      API.post('/library/issues', {
        bookId: issueForm.bookId || booksQ.data?.[0]?._id,
        studentName: issueForm.studentName.trim(),
        studentEmail: issueForm.studentEmail.trim(),
      }),
    onSuccess: () => {
      setIssueForm({ bookId: '', studentName: '', studentEmail: '' });
      queryClient.invalidateQueries({ queryKey: ['library-issues'] });
      queryClient.invalidateQueries({ queryKey: ['library-books'] });
      showToast('Book issued!', 'success');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to issue book.';
      showToast(msg, 'error');
    },
  });

  const returnBookM = useMutation({
    mutationFn: (id: string) => API.put(`/library/issues/${id}/return`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library-issues'] });
      queryClient.invalidateQueries({ queryKey: ['library-books'] });
      showToast('Book marked returned!', 'success');
    },
  });

  const collectFineM = useMutation({
    mutationFn: (id: string) => API.put(`/library/fines/${id}/collect`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library-fines'] });
      showToast('Fine collected!', 'success');
    },
  });

  return (
    <ScreenShell
      title="Library"
      subtitle="Catalog & Circulation Desk"
      showBack
      refreshing={booksQ.isRefetching || issuesQ.isRefetching}
      onRefresh={() => {
        booksQ.refetch();
        if (isStaff) issuesQ.refetch();
      }}
      rightAction={
        isStaff && tab === 'catalog' ? (
          <PillButton
            label={showAddBook ? 'Close' : 'Add Book'}
            size="sm"
            variant="green"
            icon={<Plus size={14} color="#FFFFFF" />}
            onPress={() => setShowAddBook(!showAddBook)}
          />
        ) : null
      }
    >
      {isStaff && (
        <View style={styles.seg}>
          {(['catalog', 'circulation', 'fines'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              onPress={() => setTab(t)}
              style={[styles.segBtn, tab === t && styles.segActive]}
            >
              <Text style={[styles.segText, tab === t && styles.segTextActive]}>
                {t.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {tab === 'catalog' && (
        <View style={{ gap: 12 }}>
          <SearchBar value={search} onChangeText={setSearch} placeholder="Search title, author, or ISBN..." />

          {showAddBook && isStaff && (
            <ElevatedCard title="Add Catalog Title">
              <View style={{ gap: 10 }}>
                <FormField
                  label="Book Title"
                  required
                  value={bookForm.title}
                  onChangeText={(v) => setBookForm({ ...bookForm, title: v })}
                />
                <FormField
                  label="Author"
                  required
                  value={bookForm.author}
                  onChangeText={(v) => setBookForm({ ...bookForm, author: v })}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Copies"
                      value={bookForm.totalCopies}
                      onChangeText={(v) => setBookForm({ ...bookForm, totalCopies: v })}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField
                      label="Shelf"
                      value={bookForm.shelfLocation}
                      onChangeText={(v) => setBookForm({ ...bookForm, shelfLocation: v })}
                    />
                  </View>
                </View>
                <FormField
                  label="ISBN"
                  value={bookForm.isbn}
                  onChangeText={(v) => setBookForm({ ...bookForm, isbn: v })}
                />
                <PillButton
                  label="Add to MongoDB Catalog"
                  variant="green"
                  loading={addBookM.isPending}
                  onPress={() => {
                    if (!bookForm.title.trim() || !bookForm.author.trim()) {
                      showToast('Title and author are required.', 'error');
                      return;
                    }
                    addBookM.mutate();
                  }}
                />
              </View>
            </ElevatedCard>
          )}

          {(booksQ.data || []).length === 0 ? (
            <EmptyState
              icon={<BookOpen size={22} color={Colors.textMuted} />}
              title="No Books in Catalog"
              description="Library books added to inventory will appear here."
            />
          ) : (
            (booksQ.data || []).map((b) => {
              const avail = b.available ?? b.availableCopies ?? b.totalCopies;
              return (
                <ElevatedCard key={b._id}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title}>{b.title}</Text>
                      <Text style={styles.sub}>
                        {b.author} • {b.shelfLocation || 'Main Shelf'}
                      </Text>
                      {b.isbn ? <Text style={styles.sub}>ISBN: {b.isbn}</Text> : null}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 8 }}>
                      <Badge
                        label={`${avail}/${b.totalCopies} Avail`}
                        tone={avail > 0 ? 'green' : 'rose'}
                      />
                      {isStaff && (
                        <TouchableOpacity
                          onPress={async () => {
                            const ok = await confirm({
                              title: 'Remove Book',
                              message: `Delete "${b.title}" from catalog?`,
                              confirmLabel: 'Delete',
                              destructive: true,
                            });
                            if (ok) deleteBookM.mutate(b._id);
                          }}
                        >
                          <Trash2 size={16} color={Colors.roseBrand} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </ElevatedCard>
              );
            })
          )}
        </View>
      )}

      {tab === 'circulation' && isStaff && (
        <View style={{ gap: 12 }}>
          <ElevatedCard title="Issue Book to Student">
            <View style={{ gap: 10 }}>
              {(booksQ.data || []).length > 0 && (
                <View style={styles.bookChips}>
                  {(booksQ.data || []).slice(0, 5).map((b) => {
                    const selected = (issueForm.bookId || booksQ.data?.[0]?._id) === b._id;
                    return (
                      <TouchableOpacity
                        key={b._id}
                        onPress={() => setIssueForm({ ...issueForm, bookId: b._id })}
                        style={[styles.chip, selected && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextActive]} numberOfLines={1}>
                          {b.title}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              <FormField
                label="Student Name"
                required
                value={issueForm.studentName}
                onChangeText={(v) => setIssueForm({ ...issueForm, studentName: v })}
              />
              <FormField
                label="Student Email"
                value={issueForm.studentEmail}
                onChangeText={(v) => setIssueForm({ ...issueForm, studentEmail: v })}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <PillButton
                label="Issue Book"
                variant="blue"
                loading={issueBookM.isPending}
                onPress={() => {
                  if (!issueForm.studentName.trim()) {
                    showToast('Student name is required.', 'error');
                    return;
                  }
                  issueBookM.mutate();
                }}
              />
            </View>
          </ElevatedCard>

          {(issuesQ.data || []).map((iss) => (
            <ElevatedCard key={iss._id}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>
                    {iss.bookTitle || (typeof iss.bookId === 'object' ? iss.bookId?.title : 'Issued Book')}
                  </Text>
                  <Text style={styles.sub}>
                    {iss.studentName || 'Student'} • Due {formatDate(iss.dueDate)}
                  </Text>
                </View>
                <Badge label={iss.status} tone={getStatusTone(iss.status)} />
              </View>
              {iss.status !== 'RETURNED' && (
                <View style={{ marginTop: 10 }}>
                  <PillButton
                    label="Mark Returned"
                    size="sm"
                    variant="green"
                    icon={<RotateCcw size={14} color="#FFFFFF" />}
                    onPress={() => returnBookM.mutate(iss._id)}
                  />
                </View>
              )}
            </ElevatedCard>
          ))}
        </View>
      )}

      {tab === 'fines' && isStaff && (
        <View style={{ gap: 10 }}>
          {(finesQ.data || []).length === 0 ? (
            <EmptyState
              icon={<BookOpen size={22} color={Colors.textMuted} />}
              title="No Circulation Fines"
              description="Overdue and damage fines appear here."
            />
          ) : (
            (finesQ.data || []).map((f) => (
              <ElevatedCard key={f._id}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{f.studentName || 'Borrower'}</Text>
                    <Text style={styles.sub}>
                      {f.bookTitle || 'Book'} • {formatINR(f.fineAmount)}
                    </Text>
                  </View>
                  <Badge label={f.status} tone={getStatusTone(f.status)} />
                </View>
                {f.status !== 'PAID' && f.status !== 'WAIVED' && (
                  <View style={{ marginTop: 10 }}>
                    <PillButton
                      label="Collect Fine"
                      size="sm"
                      variant="green"
                      onPress={() => collectFineM.mutate(f._id)}
                    />
                  </View>
                )}
              </ElevatedCard>
            ))
          )}
        </View>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  seg: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radii.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segBtn: { flex: 1, minHeight: 38, borderRadius: Radii.pill, justifyContent: 'center', alignItems: 'center' },
  segActive: { backgroundColor: Colors.surface },
  segText: { fontSize: 11, fontWeight: '800', color: Colors.textSecondary },
  segTextActive: { color: Colors.emeraldDeep },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.textPrimary },
  sub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  bookChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.blueSoft, borderColor: Colors.blueBrand },
  chipText: { fontSize: 12, fontWeight: '700', color: Colors.textSecondary, maxWidth: 180 },
  chipTextActive: { color: Colors.blueDeep },
});
