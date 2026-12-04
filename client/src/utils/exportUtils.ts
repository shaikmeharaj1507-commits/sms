import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const escaped = [headers, ...rows].map((row) =>
    row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
  );
  const blob = new Blob([escaped.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const aoa = [headers, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31) || 'Report');
  const outName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, outName);
}

export function exportRowsToPdf(
  filename: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const isLandscape = headers.length > 5;
  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const usableWidth = pageWidth - margin * 2;
  const colWidth = usableWidth / Math.max(1, headers.length);

  const drawHeader = () => {
    pdf.setFillColor(22, 101, 52);
    pdf.rect(0, 0, pageWidth, 22, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(255, 255, 255);
    pdf.text(title.toUpperCase(), margin, 10);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.text(`${subtitle} • Generated ${new Date().toLocaleDateString('en-IN')}`, margin, 17);

    pdf.setFillColor(241, 245, 249);
    pdf.rect(margin, 26, usableWidth, 8, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(15, 23, 42);
    headers.forEach((h, i) => {
      pdf.text(String(h).slice(0, 20), margin + i * colWidth + 2, 31.5, { maxWidth: colWidth - 3 });
    });
  };

  drawHeader();
  let y = 38;

  rows.forEach((row, idx) => {
    if (y > pageHeight - 16) {
      pdf.addPage();
      drawHeader();
      y = 38;
    }
    if (idx % 2 === 0) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(margin, y - 4, usableWidth, 7.5, 'F');
    }
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(51, 65, 85);
    row.forEach((cell, i) => {
      pdf.text(String(cell ?? '').slice(0, 28), margin + i * colWidth + 2, y + 1, {
        maxWidth: colWidth - 3,
      });
    });
    y += 7.5;
  });

  const outName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(outName);
}
