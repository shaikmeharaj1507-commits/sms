import type { jsPDF } from 'jspdf';

export interface PdfTableColumn {
  header: string;
  width?: number;
  ratio?: number;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
}

export interface PdfTableOptions {
  startY: number;
  marginX?: number;
  tableWidth?: number;
  columns: PdfTableColumn[];
  rows: Array<Array<string | number | null | undefined>>;
  headerFillColor?: [number, number, number];
  headerTextColor?: [number, number, number];
  zebraFillColor?: [number, number, number];
  borderColor?: [number, number, number];
  fontSize?: number;
  headerFontSize?: number;
  cellPaddingX?: number;
  cellPaddingY?: number;
  lineHeight?: number;
  bottomMargin?: number;
  emptyMessage?: string;
  showVerticalBorders?: boolean;
  onNewPage?: (pdf: jsPDF, pageNumber: number) => number;
}

export const sanitizePdfText = (val: string | number | null | undefined): string => {
  if (val === null || val === undefined || val === '') return '—';
  return String(val)
    .replace(/₹/g, 'Rs. ')
    .replace(/•/g, '-')
    .replace(/→/g, '->')
    .replace(/\u2013|\u2014/g, '-')
    .trim() || '—';
};

/**
 * Draws a strictly column-aligned, word-wrapped vector table inside jsPDF.
 * Guarantees headings and cell values share exact allocated column widths and X positions.
 */
export function drawPdfTable(pdf: jsPDF, options: PdfTableOptions): number {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = options.marginX ?? 14;
  const tableWidth = options.tableWidth ?? pageWidth - marginX * 2;
  const columns = options.columns;
  const rows = options.rows;
  const headerFill = options.headerFillColor ?? [6, 78, 59];
  const headerText = options.headerTextColor ?? [255, 255, 255];
  const zebraFill = options.zebraFillColor ?? [248, 250, 252];
  const borderColor = options.borderColor ?? [226, 232, 240];
  const fontSize = options.fontSize ?? 8.5;
  const headerFontSize = options.headerFontSize ?? 8.2;
  const padX = options.cellPaddingX ?? 2.8;
  const padY = options.cellPaddingY ?? 2.6;
  const lineHeight = options.lineHeight ?? fontSize * 0.44;
  const bottomLimit = pageHeight - (options.bottomMargin ?? 18);
  const showVerticalBorders = options.showVerticalBorders ?? true;

  // Resolve exact column widths summing cleanly to tableWidth
  const explicitTotal = columns.reduce((acc, c) => acc + (c.width || 0), 0);
  let colWidths: number[];

  if (explicitTotal > 0 && columns.every((c) => typeof c.width === 'number')) {
    const scale = tableWidth / explicitTotal;
    colWidths = columns.map((c) => (c.width as number) * scale);
  } else {
    const remainingWidth = Math.max(20, tableWidth - explicitTotal);
    const flexCols = columns.filter((c) => typeof c.width !== 'number');
    const flexWeights = flexCols.map((col) => {
      if (col.ratio) return col.ratio;
      const colIndex = columns.indexOf(col);
      let maxLen = Math.max(col.header.length, 6);
      for (let r = 0; r < Math.min(rows.length, 40); r += 1) {
        const cellLen = sanitizePdfText(rows[r]?.[colIndex]).length;
        if (cellLen > maxLen) maxLen = cellLen;
      }
      return Math.min(Math.max(maxLen, 8), 32);
    });
    const totalFlexWeight = flexWeights.reduce((a, b) => a + b, 0) || 1;
    let flexCursor = 0;
    colWidths = columns.map((c) => {
      if (typeof c.width === 'number') return c.width;
      const w = (flexWeights[flexCursor] / totalFlexWeight) * remainingWidth;
      flexCursor += 1;
      return w;
    });
  }

  const colXs: number[] = [];
  let cursorX = marginX;
  colWidths.forEach((w) => {
    colXs.push(cursorX);
    cursorX += w;
  });

  const drawTextAligned = (
    lines: string[],
    colIdx: number,
    topY: number,
    align: 'left' | 'center' | 'right'
  ) => {
    const x0 = colXs[colIdx];
    const cw = colWidths[colIdx];
    const textX =
      align === 'right'
        ? x0 + cw - padX
        : align === 'center'
        ? x0 + cw / 2
        : x0 + padX;
    lines.forEach((line, li) => {
      pdf.text(line, textX, topY + padY + lineHeight * (li + 0.78), { align });
    });
  };

  const drawHeaderRow = (topY: number): number => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(headerFontSize);

    const headerLines = columns.map((col, idx) =>
      pdf.splitTextToSize(col.header.toUpperCase(), Math.max(8, colWidths[idx] - padX * 2)) as string[]
    );
    const maxHeaderLines = Math.max(1, ...headerLines.map((l) => l.length));
    const headerHeight = maxHeaderLines * (headerFontSize * 0.44) + padY * 2;

    pdf.setFillColor(...headerFill);
    pdf.rect(marginX, topY, tableWidth, headerHeight, 'F');
    pdf.setDrawColor(...headerFill);
    pdf.rect(marginX, topY, tableWidth, headerHeight, 'S');

    pdf.setTextColor(...headerText);
    columns.forEach((col, idx) => {
      drawTextAligned(headerLines[idx], idx, topY, col.align || 'left');
    });

    return topY + headerHeight;
  };

  let y = drawHeaderRow(options.startY);

  if (rows.length === 0) {
    const emptyH = 12;
    pdf.setFillColor(...zebraFill);
    pdf.setDrawColor(...borderColor);
    pdf.rect(marginX, y, tableWidth, emptyH, 'FD');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(fontSize);
    pdf.setTextColor(100, 116, 139);
    pdf.text(options.emptyMessage || 'No records available.', marginX + tableWidth / 2, y + 7.5, {
      align: 'center',
    });
    return y + emptyH;
  }

  rows.forEach((row, rIdx) => {
    pdf.setFontSize(fontSize);
    const wrappedCells = columns.map((col, cIdx) => {
      pdf.setFont('helvetica', col.bold ? 'bold' : 'normal');
      const maxCellWidth = Math.max(8, colWidths[cIdx] - padX * 2);
      const val = sanitizePdfText(row[cIdx]);
      return pdf.splitTextToSize(val, maxCellWidth) as string[];
    });

    const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
    const rowHeight = maxLines * lineHeight + padY * 2;

    if (y + rowHeight > bottomLimit) {
      pdf.addPage();
      const pageNum = pdf.getNumberOfPages();
      const nextStart = options.onNewPage ? options.onNewPage(pdf, pageNum) : 16;
      y = drawHeaderRow(nextStart);
    }

    if (rIdx % 2 === 1) {
      pdf.setFillColor(...zebraFill);
      pdf.rect(marginX, y, tableWidth, rowHeight, 'F');
    } else {
      pdf.setFillColor(255, 255, 255);
      pdf.rect(marginX, y, tableWidth, rowHeight, 'F');
    }

    pdf.setDrawColor(...borderColor);
    pdf.setLineWidth(0.25);
    pdf.rect(marginX, y, tableWidth, rowHeight, 'S');

    if (showVerticalBorders) {
      for (let i = 1; i < colXs.length; i += 1) {
        pdf.line(colXs[i], y, colXs[i], y + rowHeight);
      }
    }

    pdf.setTextColor(30, 41, 59);
    columns.forEach((col, cIdx) => {
      pdf.setFont('helvetica', col.bold ? 'bold' : 'normal');
      drawTextAligned(wrappedCells[cIdx], cIdx, y, col.align || 'left');
    });

    y += rowHeight;
  });

  return y;
}

export function stampPdfFooters(pdf: jsPDF, leftText: string, marginX = 14) {
  const pageCount = pdf.getNumberOfPages();
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i += 1) {
    pdf.setPage(i);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, pageHeight - 11, pageWidth - marginX, pageHeight - 11);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(sanitizePdfText(leftText), marginX, pageHeight - 6, {
      maxWidth: pageWidth - marginX * 2 - 30,
    });
    pdf.setFont('helvetica', 'bold');
    pdf.text(`Page ${i} of ${pageCount}`, pageWidth - marginX, pageHeight - 6, { align: 'right' });
  }
}
