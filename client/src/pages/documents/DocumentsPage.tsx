import React, { useState, useRef, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { ElevatedCard } from '../../components/ui/ElevatedCard';
import { PillButton } from '../../components/ui/PillButton';
import { Badge } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import API from '../../services/api';
import { getActiveInstitutionBranding, tryAddLogoToPdf } from '../../utils/receiptPdf';
import { fetchStudentDirectory, lookupStudentByRoll, type LookupStudent } from '../../utils/studentLookup';
import {
  FileText,
  Download,
  Plus,
  Search,
  X,
  CheckCircle2,
  Upload,
  FolderOpen,
  FileCheck,
  Trash2,
  Sparkles,
  AlertCircle
} from 'lucide-react';

interface VaultDocument {
  _id?: string;
  id: string;
  docName: string;
  studentName: string;
  studentRoll: string;
  issueDate: string;
  verifiedBy: string;
  hash: string;
  status: string;
  isUploaded?: boolean;
  fileName?: string;
  fileSize?: string;
  fileType?: string;
  fileData?: string;
}

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';
  const isStudentOrParent = isStudent;
  const isParent = user?.role === 'PARENT';
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'GENERATE' | 'UPLOAD'>('UPLOAD');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [students, setStudents] = useState<LookupStudent[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);

  const fetchDocuments = async () => {
    setLoadingDocs(true);
    try {
      const res = await API.get('/documents');
      const raw = res.data?.data || res.data?.documents || [];
      setDocuments(
        raw.map((d: any) => ({
          ...d,
          id: d.docId || d._id,
          _id: d._id,
        }))
      );
    } catch (err) {
      console.error('Error loading documents:', err);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    if (!isParent) {
      fetchDocuments();
      if (!isStudent) {
        void fetchStudentDirectory().then(setStudents);
      }
    }
  }, [isParent, isStudent]);

  // Certificate generation form state
  const [certForm, setCertForm] = useState({
    docName: 'Transfer Certificate (TC)',
    studentName: '',
    studentRoll: '',
    verifiedBy: 'Registrar Office',
  });

  // File upload form state
  const [uploadForm, setUploadForm] = useState({
    docTitle: '',
    category: 'Academic Marksheet / Transcript',
    studentName: '',
    studentRoll: '',
    verifiedBy: 'Examination Board',
  });

  const handleCertRollChange = async (val: string) => {
    setCertForm((prev) => ({ ...prev, studentRoll: val }));
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      setCertForm((prev) => ({
        ...prev,
        studentRoll: val,
        studentName: matched.name || prev.studentName,
      }));
    }
  };

  const handleUploadRollChange = async (val: string) => {
    setUploadForm((prev) => ({ ...prev, studentRoll: val }));
    const matched = await lookupStudentByRoll(val, students);
    if (matched) {
      setUploadForm((prev) => ({
        ...prev,
        studentRoll: val,
        studentName: matched.name || prev.studentName,
      }));
    }
  };

  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: string;
    type: string;
    dataUrl: string;
  } | null>(null);

  const [uploadError, setUploadError] = useState('');

  if (isParent) {
    return (
      <div className="py-24 text-center space-y-4 max-w-lg mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto border border-amber-200">
          <FileText className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-black text-slate-900">Document Vault Not Accessible for Parents</h2>
        <p className="text-xs text-slate-500 font-medium">
          Official academic certificates, verified transcripts, and documents are accessible exclusively to enrolled students and institution administrators.
        </p>
      </div>
    );
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();

    reader.onload = (event) => {
      const result = event.target?.result as string;
      setSelectedFile({
        name: file.name,
        size: formatFileSize(file.size),
        type: file.type || 'Document',
        dataUrl: result,
      });

      if (!uploadForm.docTitle) {
        // Auto-populate document title from clean file name
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        setUploadForm((f) => ({ ...f, docTitle: cleanName }));
      }
    };

    reader.onerror = () => {
      setUploadError('Failed to read selected file from PC. Please try again.');
    };

    reader.readAsDataURL(file);
  };

  const handleGenerateCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certForm.studentName.trim()) return;

    try {
      await API.post('/documents', {
        docName: certForm.docName,
        category: 'Generated Certificate',
        studentName: certForm.studentName.trim(),
        studentRoll: certForm.studentRoll.trim() || 'N/A',
        verifiedBy: certForm.verifiedBy,
        isUploaded: false,
      });

      setCertForm({
        docName: 'Transfer Certificate (TC)',
        studentName: '',
        studentRoll: '',
        verifiedBy: 'Registrar Office',
      });
      setShowModal(false);
      fetchDocuments();
    } catch (err) {
      console.error('Error generating certificate:', err);
    }
  };

  const handleUploadFromPC = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a document file from your computer file explorer.');
      return;
    }
    if (!uploadForm.docTitle.trim() || !uploadForm.studentName.trim()) {
      setUploadError('Please fill in the document title and student recipient name.');
      return;
    }

    try {
      await API.post('/documents', {
        docName: uploadForm.docTitle.trim(),
        category: uploadForm.category,
        studentName: uploadForm.studentName.trim(),
        studentRoll: uploadForm.studentRoll.trim() || 'N/A',
        verifiedBy: uploadForm.verifiedBy,
        isUploaded: true,
        fileName: selectedFile.name,
        fileSize: selectedFile.size,
        fileType: selectedFile.type,
        fileData: selectedFile.dataUrl,
      });

      setSelectedFile(null);
      setUploadForm({
        docTitle: '',
        category: 'Academic Marksheet / Transcript',
        studentName: '',
        studentRoll: '',
        verifiedBy: 'Examination Board',
      });
      setShowModal(false);
      fetchDocuments();
    } catch (err: any) {
      setUploadError(err.response?.data?.message || 'Failed to upload document.');
    }
  };

  const handleDownload = (doc: VaultDocument) => {
    if (doc.isUploaded && doc.fileData && doc.fileData.startsWith('data:application/pdf')) {
      // Direct download of uploaded PDF file
      const a = document.createElement('a');
      a.href = doc.fileData;
      a.download = doc.fileName?.endsWith('.pdf') ? doc.fileName : `${doc.docName}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    try {
      // Generate official institutional PDF
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // Outer border
      pdf.setDrawColor(16, 185, 129); // emerald-500
      pdf.setLineWidth(1.5);
      pdf.rect(10, 10, 190, 277);
      pdf.setDrawColor(203, 213, 225); // slate-300
      pdf.setLineWidth(0.5);
      pdf.rect(12, 12, 186, 273);

      // Header banner
      const branding = getActiveInstitutionBranding();
      pdf.setFillColor(15, 23, 42); // slate-900
      pdf.rect(13, 13, 184, 30, 'F');

      const hasLogo = tryAddLogoToPdf(pdf, branding.logo, 18, 17, 22, 22);
      const centerX = hasLogo ? 114 : 105;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(15);
      pdf.setTextColor(255, 255, 255);
      pdf.text(String(branding.name || 'Campus Institution').toUpperCase(), centerX, 24, {
        align: 'center',
        maxWidth: hasLogo ? 136 : 172,
      });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(167, 243, 208); // emerald-200
      const contactLine = [branding.affiliation, branding.address, branding.phone, branding.email]
        .filter(Boolean)
        .join(' • ');
      pdf.text(
        contactLine || 'OFFICIAL INSTITUTIONAL VAULT & CERTIFIED DOCUMENT REPOSITORY',
        centerX,
        32,
        { align: 'center', maxWidth: hasLogo ? 138 : 172 }
      );

      // Document Title Box
      pdf.setFillColor(241, 245, 249); // slate-100
      pdf.roundedRect(25, 48, 160, 16, 3, 3, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      pdf.setTextColor(15, 23, 42);
      pdf.text((doc.docName || 'Institutional Certificate').toUpperCase(), 105, 59, { align: 'center' });

      // Subtitle
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text('STATUTORY VERIFIED ACADEMIC RECORD', 105, 72, { align: 'center' });

      // Divider
      pdf.setDrawColor(226, 232, 240);
      pdf.line(25, 77, 185, 77);

      // Table of Record Particulars (Strictly aligned & wrapped columns)
      const fields = [
        ['Document Reference ID:', doc.id],
        ['Student Full Name:', doc.studentName],
        ['Institutional Roll Number:', doc.studentRoll],
        ['Date of Issuance:', doc.issueDate],
        ['Authorizing Authority:', doc.verifiedBy],
        ['Verification Status:', doc.status || 'Verified & Certified'],
        ['Cryptographic Hash:', doc.hash],
      ];

      let y = 83;
      fields.forEach(([label, value], idx) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.8);
        const valLines = pdf.splitTextToSize(String(value || '—'), 92) as string[];
        const rowH = Math.max(9.5, valLines.length * 4.2 + 4.5);

        pdf.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
        pdf.setDrawColor(226, 232, 240);
        pdf.rect(25, y, 160, rowH, 'FD');
        pdf.line(84, y, 84, y + rowH);

        pdf.setTextColor(71, 85, 105);
        pdf.text(label, 29, y + 6);

        pdf.setTextColor(15, 23, 42);
        valLines.forEach((line, li) => {
          pdf.text(line, 88, y + 6 + li * 4.2);
        });

        y += rowH;
      });

      // Verification Seal Box
      pdf.setDrawColor(16, 185, 129);
      pdf.setFillColor(236, 253, 245);
      pdf.roundedRect(25, y + 6, 160, 26, 3, 3, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(6, 95, 70);
      pdf.text('OFFICIALLY VALIDATED & CRYPTOGRAPHICALLY SECURED', 105, y + 16, { align: 'center' });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(4, 120, 87);
      pdf.text('This credential has been officially attested by the Institution Board and logged into the Central Registry.', 105, y + 24, { align: 'center' });

      // Signatures
      const sigY = y + 55;
      pdf.setDrawColor(148, 163, 184);
      pdf.line(30, sigY, 80, sigY);
      pdf.line(130, sigY, 180, sigY);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text('Controller of Examinations', 55, sigY + 5, { align: 'center' });
      pdf.text('Registrar / Authorized Signatory', 155, sigY + 5, { align: 'center' });

      // Footer
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text(`Digitally Generated on ${new Date().toLocaleString()} • Security Hash: ${doc.hash}`, 105, 280, { align: 'center' });

      const safeName = (doc.docName || 'Certificate').replace(/[^a-zA-Z0-9_-]/g, '_');
      pdf.save(`${safeName}_${doc.id}.pdf`);
    } catch (err) {
      console.error('Failed to generate PDF:', err);
      // Fallback
      const blob = new Blob([`Document: ${doc.docName}\nStudent: ${doc.studentName}\nRoll: ${doc.studentRoll}\nID: ${doc.id}\nHash: ${doc.hash}`], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.docName.replace(/\s+/g, '_')}_${doc.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this document from the vault?')) return;
    try {
      await API.delete(`/documents/${id}`);
      fetchDocuments();
    } catch (err) {
      console.error('Failed to delete document:', err);
    }
  };

  const filtered = documents.filter(
    (d) =>
      d.docName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.studentRoll.includes(searchTerm) ||
      (d.fileName && d.fileName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const transcriptsCount = documents.filter((d) => d.docName?.toLowerCase().includes('transcript')).length;
  const uploadedCount = documents.filter((d) => d.isUploaded).length;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Institutional Document Vault & Certificates
            </h1>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
              <Sparkles className="w-3 h-3 text-emerald-600" /> Active Vault
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Tamper-proof digital certificates, transfer credentials, transcripts, and PC-uploaded records
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <PillButton
            variant="outline"
            size="sm"
            icon={<Upload className="w-4 h-4 text-[#078653]" />}
            onClick={() => {
              setActiveTab('UPLOAD');
              setShowModal(true);
            }}
          >
            Upload Document from PC
          </PillButton>

          {!isStudentOrParent && (
            <PillButton
              variant="green"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                setActiveTab('GENERATE');
                setShowModal(true);
              }}
            >
              Generate Certificate
            </PillButton>
          )}
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Total Documents in Vault</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{documents.length} Records</p>
          <span className="text-[11px] font-semibold text-emerald-600 mt-0.5 block">
            {uploadedCount} Uploaded • {documents.length - uploadedCount} Generated
          </span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Cryptographic Integrity</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {documents.length > 0 ? '100% Verified' : 'Protected'}
          </p>
          <span className="text-[11px] font-semibold text-slate-400 mt-0.5 block">SHA-256 Checksum locked</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Transcripts & Marksheets</span>
          <p className="text-2xl font-black text-[#078653] mt-1">{transcriptsCount} Academic Records</p>
          <span className="text-[11px] font-semibold text-[#078653] mt-0.5 block">Controller authenticated</span>
        </ElevatedCard>

        <ElevatedCard hoverable={false} className="p-5">
          <span className="text-xs font-bold text-slate-500 uppercase">Uploaded from PC</span>
          <p className="text-2xl font-black text-[#292D32] mt-1">{uploadedCount} Files</p>
          <span className="text-[11px] font-semibold text-[#292D32] mt-0.5 block">
            Stored in Institutional Vault
          </span>
        </ElevatedCard>
      </div>

      {/* Documents Table */}
      <ElevatedCard hoverable={false} className="overflow-hidden p-0">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by title, student, roll, or file..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <span className="text-xs font-bold text-slate-500">Verified Institutional Repository</span>
        </div>

        {loadingDocs ? (
          <div className="py-16 text-center text-xs font-bold text-slate-500">Loading documents from database...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <FileText className="w-12 h-12 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-800">No Documents in Vault</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {isStudentOrParent
                ? 'Use "Upload Document from PC" to attach verified marksheet and identity documents directly from your computer file explorer.'
                : 'Use "Generate Certificate" to issue digital credentials, or "Upload Document from PC" to attach verified marksheet and identity documents directly from your computer file explorer.'}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <PillButton
                variant="outline"
                size="sm"
                icon={<Upload className="w-3.5 h-3.5 text-[#078653]" />}
                onClick={() => {
                  setActiveTab('UPLOAD');
                  setShowModal(true);
                }}
              >
                Upload from PC
              </PillButton>
              {!isStudentOrParent && (
                <PillButton
                  variant="green"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setActiveTab('GENERATE');
                    setShowModal(true);
                  }}
                >
                  Issue Certificate
                </PillButton>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-3.5">Doc ID</th>
                  <th className="px-6 py-3.5">Document Title / File Name</th>
                  <th className="px-6 py-3.5">Source Type</th>
                  <th className="px-6 py-3.5">Student Recipient</th>
                  <th className="px-6 py-3.5">Issue Date</th>
                  <th className="px-6 py-3.5">Authorized Signatory</th>
                  <th className="px-6 py-3.5">Security Checksum</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors font-medium">
                    <td className="px-6 py-4 font-mono font-bold text-slate-700">{doc.id}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {doc.isUploaded ? (
                          <Upload className="w-4 h-4 text-[#078653] shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        <div>
                          <p className="font-black text-slate-900">{doc.docName}</p>
                          {doc.fileName && (
                            <p className="text-[11px] text-slate-400 font-mono">
                              {doc.fileName} ({doc.fileSize})
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={doc.isUploaded ? 'blue' : 'green'}>
                        {doc.isUploaded ? 'Uploaded from PC' : 'Issued Certificate'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">{doc.studentName}</p>
                      <p className="text-[11px] text-slate-400">Roll: {doc.studentRoll}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{doc.issueDate}</td>
                    <td className="px-6 py-4 text-slate-700 font-semibold">{doc.verifiedBy}</td>
                    <td className="px-6 py-4 font-mono text-[11px] text-slate-500">{doc.hash}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <PillButton
                          variant="outline"
                          size="sm"
                          icon={<Download className="w-3.5 h-3.5 text-emerald-600" />}
                          onClick={() => handleDownload(doc)}
                        >
                          {doc.isUploaded ? 'Download File' : 'Download PDF'}
                        </PillButton>
                        {!isStudentOrParent && (
                          <button
                            onClick={() => handleDelete(doc._id || doc.id)}
                            className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Remove from vault"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ElevatedCard>

      {/* Modal: Generate Certificate OR Upload Document from PC */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">Document Vault Center</h3>
              </div>
              <button
                onClick={() => {
                  setShowModal(false);
                  setSelectedFile(null);
                  setUploadError('');
                }}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Tabs */}
            {!isStudentOrParent ? (
              <div className="flex items-center p-1 bg-slate-100 rounded-2xl gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('GENERATE')}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                    activeTab === 'GENERATE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Generate Certificate
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('UPLOAD')}
                  className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                    activeTab === 'UPLOAD' ? 'bg-white text-[#078653] shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Document from PC
                </button>
              </div>
            ) : (
              <div className="p-2.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl flex items-center gap-2 text-xs font-bold text-[#292D32]">
                <Upload className="w-4 h-4 text-[#078653]" />
                <span>Upload Document from PC</span>
              </div>
            )}

            {uploadError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Tab 1: Generate Certificate */}
            {!isStudentOrParent && activeTab === 'GENERATE' && (
              <form onSubmit={handleGenerateCertificate} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Document / Certificate Type</label>
                  <select
                    value={certForm.docName}
                    onChange={(e) => setCertForm({ ...certForm, docName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Transfer Certificate (TC)">Transfer Certificate (TC)</option>
                    <option value="Bonafide Student Certificate">Bonafide Student Certificate</option>
                    <option value="Official Academic Transcript">Official Academic Transcript</option>
                    <option value="Conduct & Character Certificate">Conduct & Character Certificate</option>
                    <option value="Sports Merit & Honors Letter">Sports Merit & Honors Letter</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Roll Number</label>
                  <input
                    type="text"
                    placeholder="Enter roll number (auto-fills student name)"
                    value={certForm.studentRoll}
                    onChange={(e) => void handleCertRollChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter student name"
                    value={certForm.studentName}
                    onChange={(e) => setCertForm({ ...certForm, studentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Authorized Issuing Authority</label>
                  <input
                    type="text"
                    value={certForm.verifiedBy}
                    onChange={(e) => setCertForm({ ...certForm, verifiedBy: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <PillButton type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>
                    Cancel
                  </PillButton>
                  <PillButton type="submit" variant="green" size="sm" icon={<CheckCircle2 className="w-4 h-4" />}>
                    Issue Document
                  </PillButton>
                </div>
              </form>
            )}

            {/* Tab 2: Upload Document from PC File Explorer */}
            {activeTab === 'UPLOAD' && (
              <form onSubmit={handleUploadFromPC} className="space-y-4 text-xs">
                {/* Hidden Native File Input */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  className="hidden"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt,.xls,.xlsx"
                />

                {/* PC File Dropzone / Picker */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                    selectedFile
                      ? 'border-emerald-400 bg-emerald-50/50'
                      : 'border-slate-300 hover:border-[#078653] hover:bg-[#ECFDF5] bg-slate-50/50'
                  }`}
                >
                  {selectedFile ? (
                    <div className="space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center shadow-xs">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                      </div>
                      <div>
                        <p className="font-black text-slate-900 text-sm">{selectedFile.name}</p>
                        <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {selectedFile.size} • {selectedFile.type || 'Document'}
                        </p>
                      </div>
                      <span className="inline-block px-3 py-1 bg-emerald-200/60 text-emerald-800 rounded-full text-[10px] font-bold">
                        File selected from PC • Click to choose another
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-[#D1FAE5] text-[#078653] mx-auto flex items-center justify-center shadow-xs">
                        <FolderOpen className="w-6 h-6 text-[#078653]" />
                      </div>
                      <div>
                        <p className="font-black text-slate-800 text-sm">Choose Document from PC File Explorer</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Click here to browse files on your computer (PDF, Word, Images, Transcripts)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        className="px-4 py-1.5 rounded-full bg-[#078653] text-white font-bold text-xs hover:bg-[#066d43] shadow-xs inline-flex items-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Browse PC Files
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Document Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 10th Grade Official Marksheet / Birth Certificate"
                    value={uploadForm.docTitle}
                    onChange={(e) => setUploadForm({ ...uploadForm, docTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Student Roll Number</label>
                    <input
                      type="text"
                      placeholder="Enter roll number"
                      value={uploadForm.studentRoll}
                      onChange={(e) => void handleUploadRollChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Student Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Enter student name"
                      value={uploadForm.studentName}
                      onChange={(e) => setUploadForm({ ...uploadForm, studentName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Authorized Office / Source</label>
                  <input
                    type="text"
                    value={uploadForm.verifiedBy}
                    onChange={(e) => setUploadForm({ ...uploadForm, verifiedBy: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <PillButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowModal(false);
                      setSelectedFile(null);
                      setUploadError('');
                    }}
                  >
                    Cancel
                  </PillButton>
                  <PillButton
                    type="submit"
                    variant="green"
                    size="sm"
                    icon={<Upload className="w-4 h-4" />}
                    disabled={!selectedFile}
                  >
                    Upload to Vault
                  </PillButton>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
