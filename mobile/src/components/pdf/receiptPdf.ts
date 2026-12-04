import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatINR } from '../../utils/formatters';

export interface MobileReceiptPayload {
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

function esc(value?: string | number | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeLogoHtml(logo?: string): string {
  if (!logo || !logo.startsWith('data:image/')) return '';
  return `<img src="${logo}" alt="Institution Logo" style="width:64px;height:64px;object-fit:contain;border-radius:10px;border:1px solid #e2e8f0;padding:4px;background:#fff;margin-bottom:8px;" />`;
}

export async function generateAndShareReceiptPdf(data: MobileReceiptPayload): Promise<void> {
  const subtitleParts = [
    data.institutionAffiliation,
    data.institutionCode ? `Code: ${data.institutionCode}` : '',
    'OFFICIAL INSTITUTIONAL FEE RECEIPT',
  ].filter(Boolean);
  const contactParts = [
    data.institutionAddress,
    data.institutionPhone ? `Ph: ${data.institutionPhone}` : '',
    data.institutionEmail,
  ].filter(Boolean);
  const footerNote =
    data.receiptFooterNote ||
    'Digitally generated institutional fee receipt • Verified Ledger Record';

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: -apple-system, Helvetica, Arial, sans-serif; margin: 0; padding: 28px; color: #0f172a; }
          .bar { height: 8px; background: #10b981; border-radius: 4px; margin-bottom: 18px; }
          .center { text-align: center; }
          h1 { margin: 0; font-size: 20px; letter-spacing: 0.4px; }
          .sub { color: #475569; font-size: 11px; margin-top: 4px; font-weight: 700; }
          .contact { color: #64748b; font-size: 10px; margin-top: 3px; }
          .banner { background: #f1f5f9; border-radius: 8px; padding: 12px 16px; margin: 18px 0; display: flex; justify-content: space-between; align-items: center; }
          .status { background: #d1fae5; color: #065f46; font-weight: 800; font-size: 11px; padding: 5px 10px; border-radius: 999px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; }
          td.label { color: #64748b; font-weight: 700; width: 42%; }
          td.val { font-weight: 700; color: #0f172a; }
          .amountBox { margin-top: 18px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; }
          .amt { font-size: 20px; font-weight: 900; color: #065f46; }
          .signRow { margin-top: 28px; display: flex; justify-content: space-between; font-size: 10px; color: #475569; font-weight: 700; }
          .footer { margin-top: 18px; font-size: 10px; color: #64748b; text-align: center; }
        </style>
      </head>
      <body>
        <div class="bar"></div>
        <div class="center">
          ${safeLogoHtml(data.institutionLogo)}
          <h1>${esc(data.institutionName || 'Campus Institution')}</h1>
          <div class="sub">${esc(subtitleParts.join(' • '))}</div>
          ${contactParts.length > 0 ? `<div class="contact">${esc(contactParts.join(' | '))}</div>` : ''}
        </div>
        <div class="banner">
          <strong>Receipt #${esc(data.receiptNumber)}</strong>
          <span class="status">STATUS: PAID</span>
        </div>
        <table>
          <tr><td class="label">Invoice Reference</td><td class="val">${esc(data.invoiceId || 'N/A')}</td></tr>
          <tr><td class="label">Student Name</td><td class="val">${esc(data.studentName)}</td></tr>
          <tr><td class="label">Roll / Enrollment</td><td class="val">${esc(data.studentRoll || 'N/A')}</td></tr>
          <tr><td class="label">Class & Section</td><td class="val">${esc(data.gradeClass || 'N/A')}</td></tr>
          <tr><td class="label">Category</td><td class="val">${esc(data.category || 'Tuition & Campus Services')}</td></tr>
          <tr><td class="label">Payment Mode</td><td class="val">${esc(data.paymentMode)}</td></tr>
          <tr><td class="label">Transaction Ref</td><td class="val">${esc(data.transactionReference || 'Direct')}</td></tr>
          <tr><td class="label">Payment Date</td><td class="val">${esc(data.paymentDate)}</td></tr>
          <tr><td class="label">Collected By</td><td class="val">${esc(data.collectedBy || 'Accounts Desk')}</td></tr>
        </table>
        <div class="amountBox">
          <span><strong>Total Amount Paid</strong></span>
          <span class="amt">${esc(formatINR(data.amountPaid))}</span>
        </div>
        <div class="signRow">
          <span>${esc(data.signatureLabel || 'Authorized Signatory / Accounts Office')}</span>
          <span>Accounts Seal: VERIFIED</span>
        </div>
        <div class="footer">${esc(footerNote)}</div>
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Receipt ${data.receiptNumber}`,
      UTI: 'com.adobe.pdf',
    });
  } else {
    await Print.printAsync({ html });
  }
}

export async function generateAndShareCertificatePdf(doc: {
  title: string;
  studentName?: string;
  docType?: string;
  serialNo?: string;
  issuedDate?: string;
  institutionName?: string;
  institutionLogo?: string;
  institutionAddress?: string;
  institutionPhone?: string;
  institutionEmail?: string;
  institutionAffiliation?: string;
  remarks?: string;
}): Promise<void> {
  const contactParts = [doc.institutionAddress, doc.institutionPhone ? `Ph: ${doc.institutionPhone}` : '', doc.institutionEmail].filter(Boolean);
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Georgia, serif; padding: 36px; color: #0f172a; border: 6px double #166534; margin: 16px; }
          .center { text-align: center; }
          h1 { margin: 0; font-size: 22px; color: #166534; }
          .aff { font-family: Helvetica, sans-serif; font-size: 10px; color: #475569; margin-top: 3px; }
          h2 { font-size: 16px; color: #1d4ed8; margin-top: 12px; }
          .body { margin-top: 26px; font-size: 14px; line-height: 1.75; }
          .meta { margin-top: 28px; font-family: Helvetica, sans-serif; font-size: 11px; color: #475569; border-top: 1px solid #cbd5e1; padding-top: 12px; }
        </style>
      </head>
      <body>
        <div class="center">
          ${safeLogoHtml(doc.institutionLogo)}
          <h1>${esc(doc.institutionName || 'Campus Institution')}</h1>
          ${doc.institutionAffiliation ? `<div class="aff">${esc(doc.institutionAffiliation)}</div>` : ''}
          ${contactParts.length > 0 ? `<div class="aff">${esc(contactParts.join(' • '))}</div>` : ''}
          <h2>${esc(doc.title)}</h2>
        </div>
        <div class="body">
          This is to certify that institutional document <strong>${esc(doc.title)}</strong>
          (${esc(doc.docType || 'Official Credential')}) is issued from the verified academic vault
          ${doc.studentName ? `for <strong>${esc(doc.studentName)}</strong>` : ''}.
          ${doc.remarks ? `<p>${esc(doc.remarks)}</p>` : ''}
        </div>
        <div class="meta">
          <div>Document Reference: <strong>${esc(doc.serialNo || 'VERIFIED-VAULT')}</strong></div>
          <div>Issued Date: <strong>${esc(doc.issuedDate || new Date().toISOString().split('T')[0])}</strong></div>
        </div>
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: doc.title,
      UTI: 'com.adobe.pdf',
    });
  } else {
    await Print.printAsync({ html });
  }
}
