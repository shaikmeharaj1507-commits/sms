import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';

export interface SuperAdminPdfMetric {
  label: string;
  value: string;
  accent?: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate';
}

export interface SuperAdminPdfOptions {
  filename: string;
  statementType?: string;
  title: string;
  subtitle: string;
  scopeName?: string;
  scopeDetails?: string[];
  statementNumber?: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  metrics?: SuperAdminPdfMetric[];
  totalsRow?: Array<string | number>;
  notes?: string;
  orientation?: 'portrait' | 'landscape';
  rightAlignCols?: number[];
  mode?: 'download' | 'print';
}

let cachedLogoPromise: Promise<string | null> | null = null;

/**
 * Fetch and cache the project PNG logo (`/logo.png`) once for Super Admin statements.
 */
const loadProjectLogoDataUrl = (): Promise<string | null> => {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null);
  }
  if (!cachedLogoPromise) {
    cachedLogoPromise = fetch('/logo.png')
      .then((res) => {
        if (!res.ok) return null;
        return res.blob();
      })
      .then(
        (blob) =>
          new Promise<string | null>((resolve) => {
            if (!blob) return resolve(null);
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          })
      )
      .catch(() => null);
  }
  return cachedLogoPromise;
};

const safeFileTimestamp = () => new Date().toISOString().slice(0, 10);

const buildStatementId = (prefix = 'ESA') => {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const seq = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + String(d.getSeconds()).padStart(2, '0');
  return `${prefix}-${ymd}-${seq}`;
};

const sanitizeCell = (cell: string | number | null | undefined): string => {
  if (cell === null || cell === undefined) return '-';
  return String(cell);
};

export const exportRowsToCsv = (
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
  totalsRow?: Array<string | number>
) => {
  const escape = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const bodyRows = totalsRow ? [...rows, totalsRow] : rows;
  const csv = [headers.map(escape).join(','), ...bodyRows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}_${safeFileTimestamp()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportRowsToExcel = (
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
) => {
  const sheetData = [headers, ...rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : c)))];
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31) || 'Report');
  XLSX.writeFile(workbook, `${filename}_${safeFileTimestamp()}.xlsx`);
};

/**
 * Super Admin Exclusive: Executive SaaS Excel workbook with header banner and auto-fitted columns.
 */
export const exportSuperAdminExcel = (
  filename: string,
  sheetName: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
  totalsRow?: Array<string | number>
) => {
  const colCount = Math.max(headers.length, 4);
  const generatedAt = new Date().toLocaleString('en-IN');
  const statementId = buildStatementId('SA');

  const metaRows: Array<Array<string | number>> = [
    [`EDU SYNC AI — SUPER ADMIN EXECUTIVE STATEMENT (${statementId})`],
    [`Report: ${title}  |  ${subtitle}`],
    [`Generated: ${generatedAt}  |  Total Records: ${rows.length}  |  Access: Super Admin Read-Only Audit`],
    [],
    headers,
    ...rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : c))),
  ];

  if (totalsRow && totalsRow.length > 0) {
    metaRows.push(totalsRow.map((c) => (c === null || c === undefined ? '' : c)));
  }

  const worksheet = XLSX.utils.aoa_to_sheet(metaRows);
  worksheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: colCount - 1 } },
  ];

  const colWidths = headers.map((h, idx) => {
    let maxLen = h.length;
    for (const r of rows) {
      const val = r[idx];
      const len = val !== null && val !== undefined ? String(val).length : 0;
      if (len > maxLen) maxLen = len;
    }
    if (totalsRow && totalsRow[idx] !== undefined) {
      maxLen = Math.max(maxLen, String(totalsRow[idx]).length);
    }
    return { wch: Math.min(Math.max(maxLen + 4, 14), 38) };
  });
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31) || 'Statement');
  XLSX.writeFile(workbook, `${filename}_${safeFileTimestamp()}.xlsx`);
};

/**
 * Legacy simple table PDF export (retained for backward compatibility on non-SuperAdmin pages).
 */
export const exportRowsToPdf = (
  filename: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
) => {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  doc.setFillColor(22, 101, 52);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(title, margin, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${subtitle} • Generated ${new Date().toLocaleString('en-IN')}`, margin, 18);

  const usableWidth = pageWidth - margin * 2;
  const colWidth = usableWidth / Math.max(headers.length, 1);
  let y = 32;

  const drawHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, usableWidth, 8, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    headers.forEach((h, i) => {
      doc.text(String(h).slice(0, 22), margin + i * colWidth + 1.5, y + 5.5);
    });
    y += 9;
  };

  drawHeader();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  rows.forEach((row, rIdx) => {
    if (y > pageHeight - 16) {
      doc.addPage();
      y = 14;
      drawHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
    }
    if (rIdx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 4, usableWidth, 7, 'F');
    }
    doc.setTextColor(30, 41, 59);
    row.forEach((cell, i) => {
      const text = cell === null || cell === undefined ? '-' : String(cell);
      doc.text(text.slice(0, 24), margin + i * colWidth + 1.5, y + 1);
    });
    y += 7;
  });

  doc.save(`${filename}_${safeFileTimestamp()}.pdf`);
};

const ACCENT_PALETTE: Record<NonNullable<SuperAdminPdfMetric['accent']>, [number, number, number]> = {
  emerald: [16, 185, 129],
  blue: [37, 99, 235],
  amber: [217, 119, 6],
  rose: [225, 29, 72],
  slate: [51, 65, 85],
};

/**
 * Super Admin Exclusive: Modern SaaS Invoice & Financial Audit Statement PDF template
 * with embedded project logo (`/logo.png`), Invoice/Statement metadata card, KPI metric cards,
 * striped table with totals row, and multi-page verification footer.
 */
export const exportSuperAdminStatementPdf = async ({
  filename,
  statementType = 'PLATFORM AUDIT STATEMENT',
  title,
  subtitle,
  scopeName = 'All Registered Institutions',
  scopeDetails = [],
  statementNumber,
  headers,
  rows,
  metrics = [],
  totalsRow,
  notes = 'This document is a system-generated read-only statement from the Edu Sync AI Super Admin Control Plane. All currency figures are denominated in INR unless specified.',
  orientation,
  rightAlignCols = [],
  mode = 'download',
}: SuperAdminPdfOptions) => {
  const logoDataUrl = await loadProjectLogoDataUrl();
  const resolvedOrientation = orientation || (headers.length >= 7 ? 'landscape' : 'portrait');
  const doc = new jsPDF({ orientation: resolvedOrientation, unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const usableWidth = pageWidth - margin * 2;
  const stmtId = statementNumber || buildStatementId('ESA');
  const issuedStamp = new Date().toLocaleString('en-IN');

  // Top executive slate & emerald brand strip
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 3.2, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 3.2, pageWidth, 1.1, 'F');

  // Left Brand Identity with Project Logo
  const headerTop = 9;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, headerTop, 16, 16, 3, 3, 'FD');

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', margin + 1.8, headerTop + 1.8, 12.4, 12.4);
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('ES', margin + 5.2, headerTop + 10);
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('ES', margin + 5.2, headerTop + 10);
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('EDU SYNC AI', margin + 20, headerTop + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(16, 185, 129);
  doc.text('MULTI-TENANT SCHOOL GOVERNANCE SUITE', margin + 20, headerTop + 10.6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text('Super Admin Control Plane  •  billing@edusync.ai  •  edusync.ai', margin + 20, headerTop + 14.8);

  // Right Invoice / Statement Metadata Card
  const metaW = 78;
  const metaX = pageWidth - margin - metaW;
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(metaX, headerTop - 1, metaW, 20, 2.5, 2.5, 'F');

  doc.setTextColor(52, 211, 153);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(statementType.toUpperCase().slice(0, 36), metaX + 4, headerTop + 4);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Statement #: ${stmtId}`, metaX + 4, headerTop + 9.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(203, 213, 225);
  doc.text(`Issued: ${issuedStamp}`, metaX + 4, headerTop + 13.5);
  doc.text(`Records: ${rows.length}   •   Access: Super Admin Audit`, metaX + 4, headerTop + 17.2);

  // Title Banner & Two-Column Issued-By / Scope Strip
  let y = 33;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, margin, y + 4.8);
  y += 8.5;

  const boxH = Math.max(19, 13 + scopeDetails.length * 3.8);
  const colGap = 4;
  const halfW = (usableWidth - colGap) / 2;

  // Left: Issued By Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, halfW, boxH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('ISSUED BY (PLATFORM AUTHORITY)', margin + 3.5, y + 4.8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Edu Sync AI Technologies — Super Admin Desk', margin + 3.5, y + 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  doc.text('Consolidated SaaS Audit & School Settlement Ledger', margin + 3.5, y + 13.5);
  doc.text('Control Mode: Strict Read-Only Platform Oversight', margin + 3.5, y + 17.2);

  // Right: Statement Scope Box
  const rightBoxX = margin + halfW + colGap;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(rightBoxX, y, halfW, boxH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('STATEMENT TARGET / FILTER SCOPE', rightBoxX + 3.5, y + 4.8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(scopeName.slice(0, 54), rightBoxX + 3.5, y + 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  const detailsToShow =
    scopeDetails.length > 0
      ? scopeDetails.slice(0, 2)
      : [`Export Format: Verified Vector PDF Statement`, `Total Line Items: ${rows.length} Entry Row(s)`];
  detailsToShow.forEach((line, idx) => {
    doc.text(line.slice(0, 62), rightBoxX + 3.5, y + 13.5 + idx * 3.7);
  });

  y += boxH + 4;

  // Optional Executive KPI Metric Strip
  if (metrics.length > 0) {
    const visibleMetrics = metrics.slice(0, 4);
    const mGap = 3;
    const mWidth = (usableWidth - mGap * (visibleMetrics.length - 1)) / visibleMetrics.length;
    const mHeight = 14.5;

    visibleMetrics.forEach((m, idx) => {
      const mx = margin + idx * (mWidth + mGap);
      const [ar, ag, ab] = ACCENT_PALETTE[m.accent || 'slate'];

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(mx, y, mWidth, mHeight, 2, 2, 'FD');

      doc.setFillColor(ar, ag, ab);
      doc.roundedRect(mx, y, mWidth, 1.5, 1, 1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(m.label.toUpperCase().slice(0, 26), mx + 3, y + 5.8);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(String(m.value).slice(0, 22), mx + 3, y + 11.4);
    });

    y += mHeight + 4.5;
  }

  // Compute proportional column widths from headers + sample rows
  const weights = headers.map((h, colIdx) => {
    let maxChars = Math.max(h.length, 6);
    for (let r = 0; r < Math.min(rows.length, 50); r += 1) {
      const len = sanitizeCell(rows[r]?.[colIdx]).length;
      if (len > maxChars) maxChars = len;
    }
    return Math.min(Math.max(maxChars, 7), 28);
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;
  const colWidths = weights.map((w) => (w / totalWeight) * usableWidth);
  const colXs: number[] = [];
  let accX = margin;
  colWidths.forEach((cw) => {
    colXs.push(accX);
    accX += cw;
  });

  const isRightAligned = (idx: number, headerText: string) =>
    rightAlignCols.includes(idx) || /(INR|Amount|Margin|Paid|Due|Expenses|Profit|Collected|Strength)/i.test(headerText);

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(margin, topY, usableWidth, 8.5, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);

    headers.forEach((h, i) => {
      const cw = colWidths[i];
      const maxChars = Math.max(4, Math.floor((cw - 3) / 1.55));
      const label = h.toUpperCase().slice(0, maxChars);
      if (isRightAligned(i, h)) {
        doc.text(label, colXs[i] + cw - 2, topY + 5.6, { align: 'right' });
      } else {
        doc.text(label, colXs[i] + 2, topY + 5.6);
      }
    });
    return topY + 9.5;
  };

  const bottomLimit = pageHeight - 22;
  y = drawTableHeader(y);

  if (rows.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, y, usableWidth, 12, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No line items matched the selected institution or search filter.', margin + usableWidth / 2, y + 7.5, {
      align: 'center',
    });
    y += 15;
  } else {
    rows.forEach((row, rIdx) => {
      if (y + 7.5 > bottomLimit) {
        doc.addPage();
        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, pageWidth, 2.2, 'F');
        doc.setFillColor(16, 185, 129);
        doc.rect(0, 2.2, pageWidth, 0.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`${title} (Continued)  —  Statement # ${stmtId}`, margin, 9);
        y = drawTableHeader(13);
      }

      if (rIdx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 0.5, usableWidth, 7, 'F');
      }

      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y + 6.5, margin + usableWidth, y + 6.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(30, 41, 59);

      headers.forEach((h, i) => {
        const cw = colWidths[i];
        const maxChars = Math.max(5, Math.floor((cw - 3) / 1.5));
        const raw = sanitizeCell(row[i]);
        const clipped = raw.length > maxChars ? `${raw.slice(0, maxChars - 1)}…` : raw;
        if (isRightAligned(i, h)) {
          doc.text(clipped, colXs[i] + cw - 2, y + 4.2, { align: 'right' });
        } else {
          doc.text(clipped, colXs[i] + 2, y + 4.2);
        }
      });

      y += 7;
    });
  }

  // Optional Totals Summary Row right below line-items table
  if (totalsRow && totalsRow.length > 0) {
    if (y + 11 > bottomLimit) {
      doc.addPage();
      y = 14;
    }
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
    doc.roundedRect(margin, y + 1, usableWidth, 8.5, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(6, 78, 59);

    headers.forEach((h, i) => {
      const cw = colWidths[i];
      const text = sanitizeCell(totalsRow[i] ?? '');
      if (!text || text === '-') return;
      if (isRightAligned(i, h)) {
        doc.text(text, colXs[i] + cw - 2, y + 6.5, { align: 'right' });
      } else {
        doc.text(text, colXs[i] + 2, y + 6.5);
      }
    });
    y += 12;
  }

  // Notes & Verification Block
  if (y + 18 <= pageHeight - 14) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y + 2, usableWidth, 13, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text('AUDIT & STATEMENT NOTES', margin + 3.5, y + 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(71, 85, 105);
    const wrappedNotes = doc.splitTextToSize(notes, usableWidth - 52);
    doc.text(wrappedNotes.slice(0, 2), margin + 3.5, y + 10.6);

    // Verified seal badge inside footer card
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(52, 211, 153);
    doc.roundedRect(pageWidth - margin - 43, y + 4.5, 39.5, 8, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(6, 95, 70);
    doc.text('VERIFIED AUDIT COPY', pageWidth - margin - 23.25, y + 9.6, { align: 'center' });
  }

  // Stamp Page X of Y on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(`Edu Sync AI Platform • Statement # ${stmtId} • Super Admin Confidential`, margin, pageHeight - 5.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 5.5, { align: 'right' });
  }

  if (mode === 'print') {
    doc.autoPrint();
    const blobUrl = doc.output('bloburl');
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
  } else {
    doc.save(`${filename}_${safeFileTimestamp()}.pdf`);
  }
};
