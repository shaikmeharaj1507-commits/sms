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
  BookOpen,
  GraduationCap
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';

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
  teacherName?: string;
  teacherEmail?: string;
  subject?: string;
  designation?: string;
  lastMessage?: string;
  lastTimestamp?: string;
  unread?: number;
}

const SUBJECT_OPTIONS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'English',
  'Computer Science',
  'Biology',
  'Social Studies',
  'General Academics',
  'Principal / Administration'
];

export const MessagesPage: React.FC = () => {
  const { user } = useAuth();
  const isTeacher = user?.role === 'TEACHER' || user?.role === 'PRINCIPAL' || user?.role === 'INSTITUTION_ADMIN';
  const isParent = user?.role === 'PARENT';

  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [facultyList, setFacultyList] = useState<any[]>([]);
  const [selectedStudentEmail, setSelectedStudentEmail] = useState<string>('');
  const [selectedTeacherEmail, setSelectedTeacherEmail] = useState<string>('');
  const [selectedTeacherName, setSelectedTeacherName] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('Mathematics');

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [inputText, setInputText] = useState('');
  const [category, setCategory] = useState('Academic Progress Report');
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

  // 1. Fetch available communication threads and faculty roster from MongoDB
  useEffect(() => {
    const fetchThreads = async () => {
      setLoadingThreads(true);
      try {
        const [threadRes, tchRes] = await Promise.allSettled([
          API.get('/communication/threads'),
          API.get('/teachers'),
        ]);
        const isPending =
          threadRes.status === 'fulfilled' && Boolean(threadRes.value.data?.awaitingApproval);
        setAwaitingApproval(isPending);

        const list: ThreadItem[] = threadRes.status === 'fulfilled' ? (threadRes.value.data?.threads || []) : [];
        const dbTeachers = tchRes.status === 'fulfilled' ? (tchRes.value.data?.teachers || []) : [];
        setThreads(list);
        setFacultyList(
          dbTeachers.map((t: any) => ({
            name: t.name,
            email: t.email,
            subject: t.department || 'General Academics',
            designation: t.designation || 'Faculty Member',
          }))
        );

        if (list.length > 0) {
          if (isParent) {
            const initialThread = list[0];
            setSelectedTeacherEmail(initialThread.teacherEmail || dbTeachers[0]?.email || '');
            setSelectedTeacherName(initialThread.teacherName || dbTeachers[0]?.name || '');
            setSelectedSubject(initialThread.subject || dbTeachers[0]?.department || 'General Academics');
            setSelectedStudentEmail(initialThread.studentEmail || '');
          } else {
            setSelectedStudentEmail(list[0].studentEmail);
          }
        }
      } catch (err) {
        console.error('Error fetching communication threads:', err);
      } finally {
        setLoadingThreads(false);
      }
    };

    fetchThreads();
  }, [user?._id, isParent]);

  // Helper: silent or initial message fetch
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

  // 2. Fetch messages whenever selectedStudentEmail or selectedTeacherEmail changes
  useEffect(() => {
    if (!selectedStudentEmail) return;
    fetchMessagesForActive(false);
  }, [selectedStudentEmail, selectedTeacherEmail, isParent]);

  // 3. Real-time SSE live stream + 3s silent sync fallback
  useEffect(() => {
    const token = localStorage.getItem('token');
    const baseUrl = String(API.defaults.baseURL || 'http://localhost:5000/api/v1').replace(/\/$/, '');
    let es: EventSource | null = null;

    if (token) {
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
    }

    const pollTimer = setInterval(() => {
      if (activeStudentRef.current) {
        fetchMessagesForActive(true);
      }
    }, 3000);

    return () => {
      if (es) es.close();
      clearInterval(pollTimer);
    };
  }, [isParent, user?._id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const activeThread = isParent
    ? threads.find((t) => t.teacherEmail === selectedTeacherEmail) || threads[0]
    : threads.find((t) => t.studentEmail === selectedStudentEmail) || threads[0];

  const handleSelectThread = (thread: ThreadItem) => {
    if (isParent) {
      setSelectedTeacherEmail(thread.teacherEmail || '');
      setSelectedTeacherName(thread.teacherName || '');
      setSelectedSubject(thread.subject || 'General Academics');
    } else {
      setSelectedStudentEmail(thread.studentEmail);
    }
  };

  const handleTeacherChange = (teacherEmail: string) => {
    const found = facultyList.find((f) => f.email === teacherEmail);
    if (found) {
      setSelectedTeacherEmail(found.email);
      setSelectedTeacherName(found.name);
      setSelectedSubject(found.subject);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || sending) return;

    setSending(true);
    setSendError('');

    try {
      const stuEmail = selectedStudentEmail || (isParent ? (user?.studentEmail || user?.email) : '');
      const payload = {
        studentEmail: stuEmail,
        teacherEmail: selectedTeacherEmail,
        teacherName: selectedTeacherName,
        subject: selectedSubject,
        message: inputText.trim(),
        category: isTeacher ? category : 'Parent Query',
      };

      const res = await API.post('/communication/messages', payload);
      const newMsg = res.data?.data;

      if (newMsg) {
        setMessages((prev) => (prev.some((m) => m._id === newMsg._id) ? prev : [...prev, newMsg]));
        setInputText('');
        localStorage.setItem('eduos_messages_sync_ts', String(Date.now()));
        window.dispatchEvent(new Event('eduos_messages_updated'));

        // Update last message in thread list
        setThreads((prev) =>
          prev.map((t) => {
            const match = isParent
              ? t.teacherEmail === selectedTeacherEmail
              : t.studentEmail === selectedStudentEmail;
            return match
              ? { ...t, lastMessage: newMsg.message, lastTimestamp: newMsg.createdAt, subject: selectedSubject }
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
    const q = searchTerm.toLowerCase();
    if (isParent) {
      return (
        (t.teacherName || '').toLowerCase().includes(q) ||
        (t.subject || '').toLowerCase().includes(q) ||
        (t.designation || '').toLowerCase().includes(q)
      );
    }
    return (
      (t.studentName || '').toLowerCase().includes(q) ||
      (t.rollNo || '').includes(q) ||
      (t.gradeClass || '').toLowerCase().includes(q) ||
      (t.parentName || '').toLowerCase().includes(q) ||
      (t.studentEmail || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Parent-Teacher Communication & Subject Chat Desk
            </h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <MessageSquare className="w-3 h-3 text-emerald-600" /> Real-Time Chat
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            {isParent
              ? 'Select any subject and class faculty member to chat directly regarding your child’s academic progress'
              : 'Direct reporting desk for faculty to communicate with parents regarding specific subjects and student progress'}
          </p>
        </div>
      </div>

      {isParent && awaitingApproval && (
        <ElevatedCard hoverable={false} className="p-8 text-center space-y-2 border border-amber-200 bg-amber-50/40">
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
          <h3 className="text-sm font-black text-slate-900">Parent Account Pending Admin Approval</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Direct teacher chat will activate automatically once Administration approves and links your parent account to your child.
          </p>
        </ElevatedCard>
      )}

      {/* Main Container */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[660px]">
        {/* Left Column: Threads / Faculty or Student List */}
        <ElevatedCard hoverable={false} className="p-4 flex flex-col justify-between overflow-hidden">
          <div className="space-y-3 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800">
                {isParent ? 'Select Subject & Teacher' : 'Enrolled Students & Wards'}
              </span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                {filteredThreads.length} {isParent ? 'Faculty' : 'Students'}
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={isParent ? 'Search teacher or subject...' : 'Search student, roll, class...'}
                className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1 overflow-y-auto flex-1 pr-1">
              {loadingThreads ? (
                <div className="py-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Loading conversations...</span>
                </div>
              ) : filteredThreads.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  <User className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold">No records found.</p>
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
                          <p className="text-xs font-black text-slate-900 truncate">
                            {displayName}
                          </p>
                          {thread.unread ? (
                            <span className="text-[10px] font-bold bg-emerald-600 text-white px-1.5 py-0.2 rounded-full">
                              {thread.unread}
                            </span>
                          ) : null}
                        </div>

                        {isParent ? (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-blue-100 text-blue-800">
                              {thread.subject || 'General'}
                            </span>
                            <span className="text-[10px] text-slate-500 truncate">
                              {thread.designation || 'Faculty'}
                            </span>
                          </div>
                        ) : (
                          <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                            {thread.gradeClass} {thread.section ? `- ${thread.section}` : ''} • Roll: {thread.rollNo || '1041'}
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

        {/* Right Column: Active Chat with Teacher and Subject */}
        <ElevatedCard hoverable={false} className="md:col-span-2 p-0 flex flex-col justify-between overflow-hidden">
          {/* Thread Header */}
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-xs">
                {isParent ? <GraduationCap className="w-5 h-5" /> : <User className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-black text-slate-900">
                    {isParent
                      ? `Chat with ${selectedTeacherName}`
                      : `${activeThread?.studentName || 'Student Ward'} (${activeThread?.gradeClass || 'Grade 10'})`}
                  </h3>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-600 text-white">
                    Subject: {selectedSubject}
                  </span>
                </div>
                <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
                  {isParent
                    ? `Faculty: ${selectedTeacherEmail} • Inquiries reach the subject teacher directly`
                    : `Guardian: ${activeThread?.parentName || 'Registered Parent'} • Student: ${selectedStudentEmail}`}
                </p>
              </div>
            </div>

            <Badge variant="green" size="sm">Active Channel</Badge>
          </div>

          {/* Messages Body */}
          <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-slate-50/30">
            {loadingMessages ? (
              <div className="py-20 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                <span>Loading messages with {selectedTeacherName}...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="py-20 text-center space-y-2 text-slate-400">
                <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-600">No messages in this subject channel yet.</p>
                <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                  {isParent
                    ? `Start a conversation with ${selectedTeacherName} regarding ${selectedSubject}. Use the message box below.`
                    : `Use the input box below to send an academic progress report or remark to the student's parents regarding ${selectedSubject}.`}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.senderEmail.toLowerCase() === (user?.email || '').toLowerCase();
                const isMsgFromTeacher = msg.senderRole === 'TEACHER' || msg.senderRole === 'PRINCIPAL';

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
                        {isMsgFromTeacher ? 'Teacher' : 'Parent'}
                      </span>
                      {msg.subject && (
                        <span className="text-blue-700 font-bold bg-blue-50 px-1.5 py-0.2 rounded-md border border-blue-200">
                          {msg.subject}
                        </span>
                      )}
                      {msg.category && (
                        <span className="text-slate-400 font-medium">• {msg.category}</span>
                      )}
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

          {/* Message Input Box with Teacher & Subject Controls */}
          <div className="p-3.5 border-t border-slate-100 bg-white space-y-2.5">
            {sendError && (
              <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{sendError}</span>
              </div>
            )}

            {/* Selection Bar for Subject and Teacher */}
            <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-semibold">
              <div className="flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="text-[10px] font-bold text-slate-600 uppercase">Faculty / Teacher:</span>
                {isParent ? (
                  <select
                    value={selectedTeacherEmail}
                    onChange={(e) => handleTeacherChange(e.target.value)}
                    className="px-2.5 py-1 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-blue-500"
                  >
                    {facultyList.length === 0 ? (
                      <option value="">No faculty available</option>
                    ) : (
                      facultyList.map((f) => (
                        <option key={f.email} value={f.email}>
                          {f.name} ({f.subject})
                        </option>
                      ))
                    )}
                  </select>
                ) : (
                  <span className="font-bold text-slate-800">{user?.name || 'Faculty Member'}</span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-[10px] font-bold text-slate-600 uppercase">Subject:</span>
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="px-2.5 py-1 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-emerald-500"
                >
                  {SUBJECT_OPTIONS.map((sub) => (
                    <option key={sub} value={sub}>{sub}</option>
                  ))}
                </select>
              </div>

              {isTeacher && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-600 uppercase">Report Category:</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="px-2 py-1 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Academic Progress Report">Academic Progress Report</option>
                    <option value="Attendance Advisory">Attendance Advisory</option>
                    <option value="Behavioral Remark">Behavioral Remark</option>
                    <option value="Homework / Coursework Note">Homework / Coursework Note</option>
                    <option value="General Institution Notice">General Institution Notice</option>
                  </select>
                </div>
              )}
            </div>

            {/* Input Form */}
            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  isParent
                    ? `Message ${selectedTeacherName} regarding ${selectedSubject}...`
                    : `Write academic report on ${selectedSubject} to student parents...`
                }
                className="flex-1 px-4 py-2.5 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
              />
              <PillButton
                type="submit"
                variant="green"
                size="sm"
                disabled={sending || !inputText.trim()}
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
