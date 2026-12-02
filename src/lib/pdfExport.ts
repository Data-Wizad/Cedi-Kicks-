import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { StandingsReportData } from './standingsReport';

export function buildStandingsPdfDocument(report: StandingsReportData): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 36;

  // Branded top banner
  doc.setFillColor(6, 78, 59); // emerald-900
  doc.rect(0, 0, pageWidth, 64, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('CEDI KICKS', marginX, 28);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(209, 250, 229); // emerald-100
  doc.text(report.subtitle, marginX, 46);

  // Right-aligned metadata
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`${report.seasonLabel}  ·  ${report.splitLabel}`, pageWidth - marginX, 28, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(209, 250, 229);
  doc.text(`Generated ${report.generatedDateLabel}`, pageWidth - marginX, 46, {
    align: 'right',
  });

  // Section heading
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(report.title, marginX, 92);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(report.methodologyNote, marginX, 108);

  // Standings table
  autoTable(doc, {
    startY: 122,
    margin: { left: marginX, right: marginX },
    head: [['Pos', 'Club', 'City', 'MP', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts', 'PPG', 'Win%', 'CS', 'Form']],
    body: report.rows.map((r) => [
      r.position,
      r.teamName,
      r.city,
      r.mp,
      r.w,
      r.d,
      r.l,
      r.gf,
      r.ga,
      r.gdLabel,
      r.pts,
      r.ppg,
      r.winPct,
      r.cs,
      r.form,
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: { top: 6, right: 6, bottom: 6, left: 6 },
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold', cellWidth: 32 },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 122 },
      2: { halign: 'left', textColor: [100, 116, 139], cellWidth: 88 },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'right' },
      9: { halign: 'right', fontStyle: 'bold' },
      10: { halign: 'right', fontStyle: 'bold', textColor: [6, 95, 70] },
      11: { halign: 'right' },
      12: { halign: 'right' },
      13: { halign: 'right' },
      14: { halign: 'left', cellWidth: 72 },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 9) {
        const text = String(data.cell.raw ?? '');
        if (text.startsWith('+')) {
          data.cell.styles.textColor = [4, 120, 87];
        } else if (text.startsWith('-')) {
          data.cell.styles.textColor = [225, 29, 72];
        }
      }
    },
  });

  const lastTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  let currentY = (lastTable?.finalY ?? 280) + 24;

  // Analytical Category Leaders
  if (report.leaders.length > 0) {
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Analytical Category Leaders', marginX, currentY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Performance leaders separated from official league table standings.',
      marginX,
      currentY + 14
    );

    // Arrange 8 leaders in 2 clean columns of 4 rows each
    const half = Math.ceil(report.leaders.length / 2);
    const leaderRows = Array.from({ length: half }, (_, idx) => {
      const left = report.leaders[idx];
      const right = report.leaders[idx + half];
      return [
        left ? left.category : '',
        left ? left.teamName : '',
        left ? left.stat : '',
        right ? right.category : '',
        right ? right.teamName : '',
        right ? right.stat : '',
      ];
    });

    autoTable(doc, {
      startY: currentY + 24,
      margin: { left: marginX, right: marginX },
      head: [['Category', 'Club', 'Metric', 'Category', 'Club', 'Metric']],
      body: leaderRows,
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: { top: 5, right: 6, bottom: 5, left: 6 },
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [71, 85, 105] },
        1: { fontStyle: 'bold' },
        2: { textColor: [4, 120, 87] },
        3: { fontStyle: 'bold', textColor: [71, 85, 105] },
        4: { fontStyle: 'bold' },
        5: { textColor: [4, 120, 87] },
      },
    });
  }

  return doc;
}

export function createStandingsPdfBlob(report: StandingsReportData): Blob {
  const doc = buildStandingsPdfDocument(report);
  return doc.output('blob');
}

export function downloadStandingsPdf(report: StandingsReportData): void {
  const blob = createStandingsPdfBlob(report);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = report.filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
