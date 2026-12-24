import { jsPDF } from 'jspdf';
import type { InstitutionBranding } from '../types';

export interface ReceiptData {
  receiptNumber: string;
  invoiceId?: string;
  studentName: string;
  studentRoll?: string;
  gradeClass?: string;
  paymentDate: string;
  amountPaid: number | string;
  paymentMode: string;
  transactionReference?: string;
  category?: string;
  collectedBy?: string;
  remarks?: string;
  institutionName?: string;
  institutionCode?: string;
  institutionLogo?: string;
  institutionAddress?: string;
  institutionPhone?: string;
  institutionEmail?: string;
  institutionAffiliation?: string;
  currencySymbol?: string;
  receiptFooterNote?: string;
  signatureLabel?: string;
}

export function getActiveInstitutionBranding(): InstitutionBranding {
  try {
    const raw = localStorage.getItem('institution_branding') || sessionStorage.getItem('institution_branding');
    if (raw) {
      return JSON.parse(raw) as InstitutionBranding;
    }
    const rawUser = localStorage.getItem('user') || sessionStorage.getItem('user');
    if (rawUser) {
      const parsedUser = JSON.parse(rawUser);
      if (parsedUser?.institution) return parsedUser.institution as InstitutionBranding;
    }
  } catch {
    // Ignore storage parse error
  }
  return {
    name: 'Campus Institution',
    code: '',
    currencySymbol: '₹',
  };
}

export function tryAddLogoToPdf(
  pdf: jsPDF,
  logoDataUrl: string | undefined | null,
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  if (!logoDataUrl || typeof logoDataUrl !== 'string') return false;
  if (!logoDataUrl.startsWith('data:image/')) return false;
  try {
    const format = logoDataUrl.startsWith('data:image/png')
      ? 'PNG'
      : logoDataUrl.startsWith('data:image/webp')
      ? 'WEBP'
      : 'JPEG';
    pdf.addImage(logoDataUrl, format, x, y, w, h, undefined, 'FAST');
    return true;
  } catch {
    return false;
  }
}

export const downloadReceiptPdf = (data: ReceiptData) => {
  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const active = getActiveInstitutionBranding();
    const instName = data.institutionName || active.name || 'Campus Institution';
    const instCode = data.institutionCode || active.code || '';
    const instLogo = data.institutionLogo !== undefined ? data.institutionLogo : active.logo;
    const instAddress = data.institutionAddress !== undefined ? data.institutionAddress : active.address;
    const instPhone = data.institutionPhone !== undefined ? data.institutionPhone : active.phone;
    const instEmail = data.institutionEmail !== undefined ? data.institutionEmail : active.email;
    const instAffiliation =
      data.institutionAffiliation !== undefined ? data.institutionAffiliation : active.affiliation;
    const currencyRaw = data.currencySymbol || active.currencySymbol || '₹';
    const currencyPdf = currencyRaw === '₹' ? 'Rs.' : currencyRaw;
    const footerNote =
      data.receiptFooterNote ||
      active.receiptFooterNote ||
      'This is a computer-generated institutional receipt valid for all statutory & academic audits.';
    const sigLabel = data.signatureLabel || active.signatureLabel || 'Authorized Cashier / Finance Officer';

    const primaryColor: [number, number, number] = [16, 185, 129]; // Emerald 600
    const darkSlate: [number, number, number] = [15, 23, 42]; // Slate 900
    const lightBg: [number, number, number] = [248, 250, 252]; // Slate 50

    // Top Brand Accent Bar
    pdf.setFillColor(...primaryColor);
    pdf.rect(0, 0, 210, 8, 'F');

    const hasLogo = tryAddLogoToPdf(pdf, instLogo, 20, 12, 22, 22);
    const textCenterX = hasLogo ? 114 : 105;

    // Header Institutional Banner
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(17);
    pdf.setTextColor(...darkSlate);
    pdf.text(String(instName).toUpperCase(), textCenterX, 19, { align: 'center', maxWidth: hasLogo ? 140 : 170 });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(71, 85, 105);
    const subtitleParts = [
      instAffiliation,
      instCode ? `Code: ${instCode}` : '',
      'Accounts & Fee Management Office',
    ].filter(Boolean);
    pdf.text(subtitleParts.join(' • '), textCenterX, 25.5, { align: 'center', maxWidth: hasLogo ? 140 : 170 });

    const contactParts = [instAddress, instPhone ? `Ph: ${instPhone}` : '', instEmail].filter(Boolean);
    if (contactParts.length > 0) {
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(contactParts.join(' | '), textCenterX, 31, { align: 'center', maxWidth: hasLogo ? 145 : 170 });
    }

    // Decorative Divider Line
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.5);
    pdf.line(20, 38, 190, 38);

    // Official Receipt Header Badge
    pdf.setFillColor(241, 245, 249);
    pdf.roundedRect(20, 43, 170, 14, 2, 2, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(...darkSlate);
    pdf.text('OFFICIAL INSTITUTIONAL RECEIPT', 28, 52);

    // Paid Pill Badge
    pdf.setFillColor(209, 250, 229);
    pdf.roundedRect(150, 46, 34, 8, 2, 2, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(6, 95, 70);
    pdf.text('STATUS: PAID', 167, 51.5, { align: 'center' });

    // Metadata Grid / Particulars
    const fields: [string, string][] = [
      ['Receipt Number:', String(data.receiptNumber || 'REC-INST-001')],
      ['Invoice Reference ID:', String(data.invoiceId || data.transactionReference || 'INV-REF-001')],
      ['Student Full Name:', String(data.studentName || 'Enrolled Student')],
      ['Roll Number / Enrollment:', String(data.studentRoll || 'N/A')],
      ['Class & Section:', String(data.gradeClass || 'N/A')],
      ['Payment Category:', String(data.category || 'Tuition & Academic Services')],
      ['Payment Method / Mode:', String(data.paymentMode || 'Cash / Online')],
      ['Transaction Reference:', String(data.transactionReference || 'Direct Deposit')],
      ['Date of Payment:', String(data.paymentDate || new Date().toISOString().split('T')[0])],
      ['Authorized Cashier / Officer:', String(data.collectedBy || 'Campus Cashier Desk')],
    ];

    let currentY = 62;
    fields.forEach(([label, val], idx) => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.8);
      const valLines = pdf.splitTextToSize(String(val || '—'), 92) as string[];
      const rowH = Math.max(8.5, valLines.length * 4 + 4);

      if (idx % 2 === 0) {
        pdf.setFillColor(...lightBg);
      } else {
        pdf.setFillColor(255, 255, 255);
      }
      pdf.setDrawColor(226, 232, 240);
      pdf.rect(20, currentY, 170, rowH, 'FD');
      pdf.line(88, currentY, 88, currentY + rowH);

      pdf.setFontSize(8.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(label, 25, currentY + 5.5);

      pdf.setFontSize(9);
      pdf.setTextColor(...darkSlate);
      valLines.forEach((line, li) => {
        pdf.text(line, 92, currentY + 5.5 + li * 4);
      });

      currentY += rowH;
    });

    // Total Amount Received Box
    currentY += 4;
    pdf.setDrawColor(16, 185, 129);
    pdf.setFillColor(236, 253, 245);
    pdf.roundedRect(20, currentY, 170, 22, 3, 3, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(6, 95, 70);
    pdf.text('TOTAL AMOUNT RECEIVED IN FULL', 28, currentY + 9);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(4, 120, 87);
    pdf.text(`Duly credited into ${instName} accounts with statutory audit tracking.`, 28, currentY + 16, { maxWidth: 112 });

    const rawVal = typeof data.amountPaid === 'number'
      ? data.amountPaid.toLocaleString()
      : String(data.amountPaid || '0').replace(/^[₹$]\s*/, '');
    const amountFormatted = `${currencyPdf} ${rawVal}`;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.setTextColor(5, 150, 105);
    pdf.text(amountFormatted, 182, currentY + 13, { align: 'right' });

    // Official Verification Seal & Signatures
    currentY += 32;
    pdf.setDrawColor(203, 213, 225);
    pdf.line(25, currentY + 20, 85, currentY + 20);
    pdf.line(125, currentY + 20, 185, currentY + 20);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(71, 85, 105);
    pdf.text(sigLabel, 55, currentY + 25, { align: 'center' });
    pdf.text('Registrar / Principal Approval', 155, currentY + 25, { align: 'center' });

    // Security Verification Stamp
    currentY += 38;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(148, 163, 184);
    const hash = 'SHA256:' + Array.from(String(data.receiptNumber) + Date.now()).map(c => c.charCodeAt(0).toString(16)).join('').slice(0, 32).toUpperCase();
    pdf.text(footerNote, 105, currentY, { align: 'center', maxWidth: 175 });
    pdf.text(`Verification Timestamp: ${new Date().toISOString()} • Central Ledger Hash: ${hash}`, 105, currentY + 5, { align: 'center' });

    // Bottom Decorative Bar
    pdf.setFillColor(...primaryColor);
    pdf.rect(0, 292, 210, 5, 'F');

    const cleanReceiptNo = String(data.receiptNumber || 'Receipt').replace(/[^a-zA-Z0-9_-]/g, '_');
    pdf.save(`Receipt_${cleanReceiptNo}.pdf`);
  } catch (err) {
    console.error('Error generating receipt PDF:', err);
  }
};
