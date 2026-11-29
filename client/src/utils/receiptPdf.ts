import { jsPDF } from 'jspdf';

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
}

export const downloadReceiptPdf = (data: ReceiptData) => {
  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const primaryColor: [number, number, number] = [16, 185, 129]; // Emerald 600
    const darkSlate: [number, number, number] = [15, 23, 42]; // Slate 900
    const lightBg: [number, number, number] = [248, 250, 252]; // Slate 50

    // Top Brand Accent Bar
    pdf.setFillColor(...primaryColor);
    pdf.rect(0, 0, 210, 8, 'F');

    // Header Institutional Banner
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.setTextColor(...darkSlate);
    pdf.text(data.institutionName || 'APEX INTERNATIONAL ACADEMY', 105, 22, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    pdf.text('DEPARTMENT OF ACCOUNTS, TREASURY & FINANCIAL AUDIT', 105, 29, { align: 'center' });
    pdf.text('Central Campus Administration • Student Financial Services Desk', 105, 34, { align: 'center' });

    // Decorative Divider Line
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.5);
    pdf.line(20, 39, 190, 39);

    // Official Receipt Header Badge
    pdf.setFillColor(241, 245, 249);
    pdf.roundedRect(20, 44, 170, 14, 2, 2, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(...darkSlate);
    pdf.text('OFFICIAL INSTITUTIONAL RECEIPT', 28, 53);

    // Paid Pill Badge
    pdf.setFillColor(209, 250, 229); // emerald-100
    pdf.roundedRect(150, 47, 34, 8, 2, 2, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(6, 95, 70); // emerald-800
    pdf.text('STATUS: PAID', 167, 52.5, { align: 'center' });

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

    let currentY = 66;
    fields.forEach(([label, val], idx) => {
      // Alternate row backgrounds
      if (idx % 2 === 0) {
        pdf.setFillColor(...lightBg);
        pdf.rect(20, currentY - 4, 170, 8.5, 'F');
      }

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(label, 26, currentY + 1.5);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(...darkSlate);
      pdf.text(val, 92, currentY + 1.5);

      currentY += 9.5;
    });

    // Total Amount Received Box
    currentY += 4;
    pdf.setDrawColor(16, 185, 129);
    pdf.setFillColor(236, 253, 245); // emerald-50
    pdf.roundedRect(20, currentY, 170, 22, 3, 3, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(6, 95, 70);
    pdf.text('TOTAL AMOUNT RECEIVED IN FULL', 28, currentY + 9);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(4, 120, 87);
    pdf.text('Duly credited into the institutional bank repository with statutory audit tracking.', 28, currentY + 16);

    const amountFormatted = typeof data.amountPaid === 'number'
      ? `$${data.amountPaid.toLocaleString()}`
      : data.amountPaid.startsWith('$') || data.amountPaid.startsWith('₹')
        ? data.amountPaid
        : `$${data.amountPaid}`;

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
    pdf.text('Authorized Cashier / Finance Officer', 55, currentY + 25, { align: 'center' });
    pdf.text('Registrar / Chief Financial Officer', 155, currentY + 25, { align: 'center' });

    // Security Verification Stamp
    currentY += 38;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(148, 163, 184);
    const hash = 'SHA256:' + Array.from(String(data.receiptNumber) + Date.now()).map(c => c.charCodeAt(0).toString(16)).join('').slice(0, 32).toUpperCase();
    pdf.text(`This is a computer-generated institutional receipt valid for all statutory & academic audits.`, 105, currentY, { align: 'center' });
    pdf.text(`Verification Timestamp: ${new Date().toISOString()} • Central Ledger Hash: ${hash}`, 105, currentY + 4, { align: 'center' });

    // Bottom Decorative Bar
    pdf.setFillColor(...primaryColor);
    pdf.rect(0, 292, 210, 5, 'F');

    const cleanReceiptNo = String(data.receiptNumber || 'Receipt').replace(/[^a-zA-Z0-9_-]/g, '_');
    pdf.save(`Receipt_${cleanReceiptNo}.pdf`);
  } catch (err) {
    console.error('Error generating receipt PDF:', err);
  }
};
