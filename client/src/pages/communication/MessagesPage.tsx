import React, { useState, useEffect, useRef } from 'react';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import {
  Send,
  Search,
  MessageSquare,
  User,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Mail,
  GraduationCap
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API, { getAccessToken } from '../../services/api';

interface MessageItem {
  _id: string;
  studentEmail: string;
  studentName: string;
  gradeClass?: string;
  section?: string;
  teacherEmail: string;
  teacherName: string;
  subject?: string;
  parentEmail?: string;
  parentName?: string;
  senderRole: 'TEACHER' | 'PARENT' | 'PRINCIPAL' | 'INSTITUTION_ADMIN';
  senderName: string;
  senderEmail: string;
  message: string;
  category?: string;
  isRead: boolean;
  createdAt: string;
}

interface ThreadItem {
  id: string;
  studentEmail: string;
  studentName: string;
  rollNo?: string;
  gradeClass?: string;
  section?: string;
  parentName?: string;
  parentEmail?: string;
  parentVerified?: boolean;
  teacherName?: string;
  teacherEmail?: string;
  subject?: string;
  designation?: string;
  lastMessage?: string;
  lastTimestamp?: string;
  unread?: number;
}

interface VerifiedStudentRecord {
  _id: string;
  studentId?: string;
  rollNo: string;
  name: string;
  email: string;
  gradeClass?: string;
  section?: string;
  parentName?: string;
  parentEmail?: string;
  parentApproved?: boolean;
}

export const MessagesPage: React.FC = () => {
  const { user } = useAuth();
  const isStaff = user?.role === 'TEACHER' || user?.role === 'INSTITUTION_ADMIN' || user?.role === 'SUPER_ADMIN';
  const isParent = user?.role === 'PARENT';

  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [selectedStudentEmail, setSelectedStudentEmail] = useState<string>('');
  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState<string>('');
  const [selectedTeacherName, setSelectedTeacherName] = useState<string>('');

  // Roll-number lookup & email verification states (for staff -> parent messaging)
  const [rollSearchInput, setRollSearchInput] = useState('');
  const [lookingUpRoll, setLookingUpRoll] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [selectedStudentDetail, setSelectedStudentDetail] = useState<VerifiedStudentRecord | null>(null);
  const [verifyStudentEmailInput, setVerifyStudentEmailInput] = useState('');
  const [verifyParentEmailInput, setVerifyParentEmailInput] = useState('');
  const [emailVerifiedOk, setEmailVerifiedOk] = useState(false);

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const activeStudentRef = useRef<string>('');
  const activeTeacherRef = useRef<string>('');

  activeStudentRef.current = selectedStudentEmail;
  activeTeacherRef.current = selectedTeacherEmail;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const applySelectedStudent = (stu: VerifiedStudentRecord) => {
    setSelectedStudentDetail(stu);
    setSelectedStudentEmail(stu.email || '');
    setVerifyStudentEmailInput(stu.email || '');
    setVerifyParentEmailInput(stu.parentEmail || '');
    setEmailVerifiedOk(false);
    setSendError('');
    setLookupError('');
  };

  // 1. Fetch communication threads from MongoDB
  useEffect(() => {
    if (!isStaff && !isParent) {
      setLoadingThreads(false);
      return;
    }

    const fetchThreads = async () => {
      setLoadingThreads(true);
      try {
        const res = await API.get('/communication/threads');
        const isPending = Boolean(res.data?.awaitingApproval);
        setAwaitingApproval(isPending);

        const list: ThreadItem[] = res.data?.threads || [];
        setThreads(list);

        if (list.length > 0) {
          if (isParent) {
            const initialThread = list[0];
            setSelectedTeacherEmail(initialThread.teacherEmail || '');
            setSelectedTeacherName(initialThread.teacherName || '');
            setSelectedStudentEmail(initialThread.studentEmail || '');
          } else {
            const first = list[0];
            applySelectedStudent({
              _id: String(first.id || ''),
              rollNo: first.rollNo || '',
              name: first.studentName || '',
              email: first.studentEmail || '',
              gradeClass: first.gradeClass || '',
              section: first.section || '',
              parentName: first.parentName || '',
              parentEmail: first.parentEmail || '',
            });
          }
        }
      } catch (err) {
        console.error('Error fetching communication threads:', err);
      } finally {
        setLoadingThreads(false);
      }
    };

    fetchThreads();
  }, [user?._id, isParent, isStaff]);

  const fetchMessagesForActive = async (silent = false) => {
    const stuEmail = activeStudentRef.current;
    if (!stuEmail) return;
    if (!silent) setLoadingMessages(true);
    try {
      const params: any = { studentEmail: stuEmail };
      if (isParent && activeTeacherRef.current) {
        params.teacherEmail = activeTeacherRef.current;
      }
      const res = await API.get('/communication/messages', { params });
      setMessages(res.data?.messages || []);
    } catch (err) {
      if (!silent) console.error('Error fetching messages:', err);
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  };

  useEffect(() => {
    if (!selectedStudentEmail) return;
    fetchMessagesForActive(false);
  }, [selectedStudentEmail, selectedTeacherEmail, isParent]);

  // Real-time SSE live stream + 3s silent sync fallback
  useEffect(() => {
    if (!isStaff && !isParent) return;
    const baseUrl = String(API.defaults.baseURL || '/api/v1').replace(/\/$/, '');
    let es: EventSource | null = null;
    let activeToken: string | null = null;

    const connectStream = () => {
      const token = getAccessToken();
      if (!token) {
        if (es) {
          es.close();
          es = null;
          activeToken = null;
        }
        return;
      }
      if (es && activeToken === token) return;
      if (es) {
        es.close();
        es = null;
      }
      activeToken = token;
      try {
        es = new EventSource(`${baseUrl}/communication/stream?token=${encodeURIComponent(token)}`);
        es.addEventListener('message', (event: MessageEvent) => {
          try {
            const incoming: MessageItem = JSON.parse(event.data);
            const curStu = activeStudentRef.current.toLowerCase();
            const curTch = activeTeacherRef.current.toLowerCase();
            const incStu = String(incoming.studentEmail || '').toLowerCase();
            const incTch = String(incoming.teacherEmail || '').toLowerCase();

            const matchesActiveThread =
              curStu &&
              incStu === curStu &&
              (!isParent || !curTch || incTch === curTch);

            if (matchesActiveThread) {
              setMessages((prev) =>
                prev.some((m) => m._id === incoming._id) ? prev : [...prev, incoming]
              );
            }

            setThreads((prev) =>
              prev.map((t) => {
                const match = isParent
                  ? String(t.teacherEmail || '').toLowerCase() === incTch
                  : String(t.studentEmail || '').toLowerCase() === incStu;
                return match
                  ? { ...t, lastMessage: incoming.message, lastTimestamp: incoming.createdAt }
                  : t;
              })
            );
          } catch {}
        });
      } catch {}
    };

    connectStream();
    window.addEventListener('eduos_auth_token_ready', connectStream);

    const pollTimer = setInterval(() => {
      if (activeStudentRef.current) {
        fetchMessagesForActive(true);
      }
    }, 3000);

    return () => {
      window.removeEventListener('eduos_auth_token_ready', connectStream);
      if (es) es.close();
      clearInterval(pollTimer);
    };
  }, [isParent, isStaff, user?._id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleLookupByRoll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = rollSearchInput.trim();
    if (!q) return;
    setLookingUpRoll(true);
    setLookupError('');
    try {
      const res = await API.get('/communication/verify-student', { params: { rollNo: q } });
      if (res.data?.student) {
        applySelectedStudent(res.data.student);
      }
    } catch (err: any) {
      setLookupError(err.response?.data?.message || `No student found with roll number "${q}".`);
    } finally {
      setLookingUpRoll(false);
    }
  };

  const handleVerifyEmails = () => {
    setSendError('');
    if (!selectedStudentDetail) {
      setSendError('Please search a student by roll number first.');
      return;
    }
    const dbStuEmail = String(selectedStudentDetail.email || '').toLowerCase().trim();
    const dbParEmail = String(selectedStudentDetail.parentEmail || '').toLowerCase().trim();
    const enteredStu = verifyStudentEmailInput.toLowerCase().trim();
    const enteredPar = verifyParentEmailInput.toLowerCase().trim();

    if (!dbStuEmail || enteredStu !== dbStuEmail) {
      setEmailVerifiedOk(false);
      setSendError('Entered Student Email does not match the student record in the database.');
      return;
    }
    if (!dbParEmail) {
      setEmailVerifiedOk(false);
      setSendError('This student has no registered Parent Login Email. Update the student profile first.');
      return;
    }
    if (enteredPar !== dbParEmail) {
      setEmailVerifiedOk(false);
      setSendError('Entered Parent Email does not match the student’s registered Parent Email.');
      return;
    }
    setEmailVerifiedOk(true);
  };

  const handleSelectThread = (thread: ThreadItem) => {
    if (isParent) {
      setSelectedTeacherEmail(thread.teacherEmail || '');
      setSelectedTeacherName(thread.teacherName || '');
    } else {
      applySelectedStudent({
        _id: String(thread.id || ''),
        rollNo: thread.rollNo || '',
        name: thread.studentName || '',
        email: thread.studentEmail || '',
        gradeClass: thread.gradeClass || '',
        section: thread.section || '',
        parentName: thread.parentName || '',
        parentEmail: thread.parentEmail || '',
      });
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || sending) return;

    if (isStaff && !emailVerifiedOk) {
      setSendError('Please verify both Student Email and Parent Email before sending a message.');
      return;
    }

    setSending(true);
    setSendError('');

    try {
      const stuEmail = selectedStudentEmail || (isParent ? (user?.studentEmail || user?.email) : '');
      const payload: any = {
        studentEmail: stuEmail,
        teacherEmail: selectedTeacherEmail,
        teacherName: selectedTeacherName,
        message: inputText.trim(),
      };
      if (isStaff) {
        payload.verifyStudentEmail = verifyStudentEmailInput.trim().toLowerCase();
        payload.verifyParentEmail = verifyParentEmailInput.trim().toLowerCase();
      }

      const res = await API.post('/communication/messages', payload);
      const newMsg = res.data?.data;

      if (newMsg) {
        setMessages((prev) => (prev.some((m) => m._id === newMsg._id) ? prev : [...prev, newMsg]));
        setInputText('');
        localStorage.setItem('eduos_messages_sync_ts', String(Date.now()));
        window.dispatchEvent(new Event('eduos_messages_updated'));

        setThreads((prev) =>
          prev.map((t) => {
            const match = isParent
              ? t.teacherEmail === selectedTeacherEmail
              : t.studentEmail === selectedStudentEmail;
            return match
              ? { ...t, lastMessage: newMsg.message, lastTimestamp: newMsg.createdAt }
              : t;
          })
        );
      }
    } catch (err: any) {
      setSendError(err.response?.data?.message || 'Failed to send message. Please retry.');
    } finally {
      setSending(false);
    }
  };

  const filteredThreads = threads.filter((t) => {
    const q = (searchTerm || rollSearchInput).toLowerCase().trim();
    if (!q) return true;
    if (isParent) {
      return (
        (t.teacherName || '').toLowerCase().includes(q) ||
        (t.subject || '').toLowerCase().includes(q)
      );
    }
    return (
      (t.studentName || '').toLowerCase().includes(q) ||
      (t.rollNo || '').toLowerCase().includes(q) ||
      (t.gradeClass || '').toLowerCase().includes(q) ||
      (t.parentName || '').toLowerCase().includes(q) ||
      (t.studentEmail || '').toLowerCase().includes(q)
    );
  });

  if (!isStaff && !isParent) {
    return (
      <ElevatedCard hoverable={false} className="p-8 text-center space-y-2 max-w-xl mx-auto mt-8">
        <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
        <h3 className="text-sm font-black text-slate-900">Direct Parent Messaging Unavailable for This Role</h3>
        <p className="text-xs text-slate-500">
          Student-parent communication is handled directly by class faculty, administrators, and verified parents.
        </p>
      </ElevatedCard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {isParent ? 'Parent-Teacher Communication' : 'Verified Student & Parent Messaging Desk'}
            </h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <MessageSquare className="w-3 h-3 text-emerald-600" /> Real-Time Verified Chat
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isParent
              ? 'Communicate directly in real time with faculty regarding your child'
              : 'Search any student by Roll Number, review details, verify Student & Parent emails, and send direct messages'}
          </p>
        </div>
      </div>

      {isParent && awaitingApproval && (
        <ElevatedCard hoverable={false} className="p-8 text-center space-y-2 border border-amber-200 bg-amber-50/40">
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
          <h3 className="text-sm font-black text-slate-900">Parent Account Pending Admin Approval</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Direct messaging activates automatically once Administration approves and links your parent account to your child.
          </p>
        </ElevatedCard>
      )}

      {/* Roll No Search Bar for Staff */}
      {isStaff && (
        <ElevatedCard hoverable={false} className="p-4">
          <form onSubmit={handleLookupByRoll} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={rollSearchInput}
                onChange={(e) => setRollSearchInput(e.target.value)}
                placeholder="Search student by Roll Number (e.g. 1041) to load student & parent details..."
                className="w-full pl-10 pr-4 py-2.5 text-xs font-semibold rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <PillButton type="submit" variant="green" size="sm" disabled={lookingUpRoll} icon={<Search className="w-3.5 h-3.5" />}>
              {lookingUpRoll ? 'Searching...' : 'Search Roll No'}
            </PillButton>
          </form>
          {lookupError && (
            <p className="text-xs font-bold text-rose-600 mt-2 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" /> {lookupError}
            </p>
          )}
        </ElevatedCard>
      )}

      {/* Main Container */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[680px]">
        {/* Left Column: Students / Parent Faculty Threads */}
        <ElevatedCard hoverable={false} className="p-4 flex flex-col justify-between overflow-hidden">
          <div className="space-y-3 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800">
                {isParent ? 'Faculty Conversations' : 'Students Directory'}
              </span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                {filteredThreads.length} {isParent ? 'Contacts' : 'Students'}
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={isParent ? 'Filter faculty...' : 'Filter by roll no, name, class...'}
                className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1 overflow-y-auto flex-1 pr-1">
              {loadingThreads ? (
                <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Loading directory...</span>
                </div>
              ) : filteredThreads.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  <User className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold">No matching records found.</p>
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const isSelected = isParent
                    ? selectedTeacherEmail === thread.teacherEmail
                    : selectedStudentEmail === thread.studentEmail;

                  const displayName = isParent
                    ? (thread.teacherName || 'Faculty')
                    : (thread.studentName || 'Student');

                  const initials = displayName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();

                  return (
                    <button
                      key={thread.id || (isParent ? thread.teacherEmail : thread.studentEmail)}
                      onClick={() => handleSelectThread(thread)}
                      className={`w-full text-left p-3 rounded-2xl transition-all flex items-start gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-r from-emerald-50 to-blue-50 border border-emerald-300 shadow-xs'
                          : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-full font-bold flex items-center justify-center text-xs shrink-0 ${
                          isParent
                            ? 'bg-gradient-to-tr from-blue-600 to-indigo-600 text-white'
                            : 'bg-gradient-to-tr from-emerald-600 to-blue-600 text-white'
                        }`}
                      >
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-black text-slate-900 truncate">{displayName}</p>
                          {thread.unread ? (
                            <span className="text-[10px] font-bold bg-emerald-600 text-white px-1.5 py-0.2 rounded-full">
                              {thread.unread}
                            </span>
                          ) : null}
                        </div>

                        {isParent ? (
                          <p className="text-[10px] font-semibold text-blue-700 mt-0.5 truncate">
                            {thread.designation || 'Faculty'} • {thread.teacherEmail}
                          </p>
                        ) : (
                          <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                            Roll: {thread.rollNo || '-'} • {thread.gradeClass || 'Class'} {thread.section ? `(${thread.section})` : ''}
                          </p>
                        )}

                        <p className="text-[11px] text-slate-400 truncate mt-1">
                          {thread.lastMessage || 'No messages exchanged yet'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </ElevatedCard>

        {/* Right Column: Student Details + Email Verification + Real-Time Messages */}
        <ElevatedCard hoverable={false} className="md:col-span-2 p-0 flex flex-col justify-between overflow-hidden">
          {/* Header */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/70 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs">
                  {isParent ? <GraduationCap className="w-5 h-5" /> : <User className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-xs font-black text-slate-900">
                    {isParent
                      ? `Chat with ${selectedTeacherName || 'Faculty Member'}`
                      : selectedStudentDetail
                      ? `${selectedStudentDetail.name} (Roll: ${selectedStudentDetail.rollNo || '-'})`
                      : 'Select or Search Student by Roll No'}
                  </h3>
                  <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
                    {isParent
                      ? `Faculty Email: ${selectedTeacherEmail}`
                      : selectedStudentDetail
                      ? `${selectedStudentDetail.gradeClass || 'Class'} ${selectedStudentDetail.section ? `• Section ${selectedStudentDetail.section}` : ''} • Guardian: ${selectedStudentDetail.parentName || 'Registered Parent'}`
                      : 'Search a student roll number above to load verified details'}
                  </p>
                </div>
              </div>

              {isStaff && emailVerifiedOk ? (
                <Badge variant="green" size="sm">Emails Verified</Badge>
              ) : isStaff ? (
                <Badge variant="amber" size="sm">Verification Required</Badge>
              ) : (
                <Badge variant="green" size="sm">Active Channel</Badge>
              )}
            </div>

            {/* Staff Email Verification Strip */}
            {isStaff && selectedStudentDetail && (
              <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Verify Particular Student & Parent Email Before Messaging
                  </span>
                  {selectedStudentDetail.parentEmail ? (
                    <span className="text-[10px] font-semibold text-emerald-700">
                      Registered Parent Email Found
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-rose-600">
                      Parent Email Missing on Student Record
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="email"
                      value={verifyStudentEmailInput}
                      onChange={(e) => {
                        setVerifyStudentEmailInput(e.target.value);
                        setEmailVerifiedOk(false);
                      }}
                      placeholder="Student Email"
                      className="w-full pl-8 pr-3 py-1.5 text-[11px] font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="email"
                      value={verifyParentEmailInput}
                      onChange={(e) => {
                        setVerifyParentEmailInput(e.target.value);
                        setEmailVerifiedOk(false);
                      }}
                      placeholder="Parent Email"
                      className="w-full pl-8 pr-3 py-1.5 text-[11px] font-medium rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <PillButton
                    type="button"
                    variant={emailVerifiedOk ? 'green' : 'outline'}
                    size="sm"
                    icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={handleVerifyEmails}
                  >
                    {emailVerifiedOk ? 'Verified' : 'Verify Emails'}
                  </PillButton>
                </div>
              </div>
            )}
          </div>

          {/* Messages Body */}
          <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-slate-50/30">
            {loadingMessages ? (
              <div className="py-20 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                <span>Loading messages...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-20 text-center space-y-2 text-slate-400">
                <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-600">No messages exchanged yet.</p>
                <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                  {isParent
                    ? `Send a message below to ${selectedTeacherName || 'faculty'}.`
                    : 'Verify the student and parent email above, then type a message below to send directly to the parent.'}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.senderEmail.toLowerCase() === (user?.email || '').toLowerCase();
                const isMsgFromTeacher = msg.senderRole === 'TEACHER' || msg.senderRole === 'INSTITUTION_ADMIN';

                const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const dateStr = new Date(msg.createdAt).toLocaleDateString([], {
                  month: 'short',
                  day: 'numeric',
                });

                return (
                  <div key={msg._id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-1.5 mb-1 px-1 text-[10px] font-bold">
                      <span className="text-slate-800">{msg.senderName}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[9px] uppercase font-black ${
                          isMsgFromTeacher ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {isMsgFromTeacher ? 'Staff' : 'Parent'}
                      </span>
                    </div>

                    <div
                      className={`max-w-[78%] p-3.5 rounded-2xl text-xs ${
                        isMe
                          ? 'bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-br-xs shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'
                      }`}
                    >
                      <p className="font-medium leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                    </div>

                    <span className="text-[10px] text-slate-400 font-semibold mt-1 px-1">
                      {dateStr} at {timeStr}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Input Bar (No Teacher/Subject/Academic Category selectors) */}
          <div className="p-3.5 border-t border-slate-100 bg-white space-y-2">
            {sendError && (
              <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{sendError}</span>
              </div>
            )}

            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isStaff && !selectedStudentDetail}
                placeholder={
                  isParent
                    ? `Write a message to ${selectedTeacherName || 'faculty'}...`
                    : selectedStudentDetail
                    ? emailVerifiedOk
                      ? `Write direct message to ${selectedStudentDetail.parentName || 'Parent'} (${selectedStudentDetail.parentEmail})...`
                      : 'Verify student & parent emails above to unlock messaging...'
                    : 'Search a student by Roll No first...'
                }
                className="flex-1 px-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500 disabled:bg-slate-50"
              />
              <PillButton
                type="submit"
                variant="green"
                size="sm"
                disabled={sending || !inputText.trim() || (isStaff && !emailVerifiedOk)}
                icon={<Send className="w-3.5 h-3.5" />}
              >
                {sending ? 'Sending...' : 'Send Message'}
              </PillButton>
            </form>
          </div>
        </ElevatedCard>
      </div>
    </div>
  );
};
