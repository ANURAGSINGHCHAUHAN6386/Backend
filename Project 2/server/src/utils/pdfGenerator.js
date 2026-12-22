const PDFDocument = require('pdfkit');
const { formatINR } = require('./helpers');

function streamSalarySlipPDF(res, payroll) {
  const emp = payroll.employee || {};
  const deptName = emp.department?.name || 'General';
  const fileName = `SalarySlip_${emp.employeeId || 'EMP'}_${payroll.year}_${String(payroll.month).padStart(2, '0')}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  doc.pipe(res);

  // Header band
  doc.rect(0, 0, doc.page.width, 108).fill('#0f172a');
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(22).text('PulseHR', 48, 30);
  doc
    .fillColor('#94a3b8')
    .font('Helvetica')
    .fontSize(10)
    .text('Human Resource Management System • Official Salary Slip', 48, 58);

  doc
    .fillColor('#e2e8f0')
    .font('Helvetica-Bold')
    .fontSize(13)
    .text(payroll.payPeriodLabel, doc.page.width - 230, 36, { width: 182, align: 'right' });
  doc
    .fillColor('#34d399')
    .font('Helvetica')
    .fontSize(10)
    .text(`Status: ${payroll.status.toUpperCase()}`, doc.page.width - 230, 56, {
      width: 182,
      align: 'right',
    });

  // Employee Details Box
  const infoTop = 132;
  doc.roundedRect(48, infoTop, doc.page.width - 96, 98, 6).fillAndStroke('#f8fafc', '#e2e8f0');

  const leftCol = 66;
  const rightCol = 320;
  doc.fillColor('#64748b').font('Helvetica').fontSize(9);

  doc.text('EMPLOYEE NAME', leftCol, infoTop + 14);
  doc.text('EMPLOYEE ID', leftCol, infoTop + 48);
  doc.text('DEPARTMENT', rightCol, infoTop + 14);
  doc.text('DESIGNATION', rightCol, infoTop + 48);

  doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(11);
  doc.text(emp.name || 'N/A', leftCol, infoTop + 26);
  doc.text(emp.employeeId || 'N/A', leftCol, infoTop + 60);
  doc.text(deptName, rightCol, infoTop + 26);
  doc.text(emp.designation || 'N/A', rightCol, infoTop + 60);

  doc.fillColor('#64748b').font('Helvetica').fontSize(9);
  doc.text(
    `Email: ${emp.email || '—'}   |   Present Days: ${payroll.presentDays ?? 0}   |   Leave Days: ${payroll.leaveDays ?? 0}`,
    leftCol,
    infoTop + 80
  );

  // Earnings vs Deductions Table
  const tableTop = 258;
  const halfWidth = (doc.page.width - 108) / 2;
  const earnX = 48;
  const dedX = 48 + halfWidth + 12;

  // Table Headers
  doc.rect(earnX, tableTop, halfWidth, 26).fill('#1e293b');
  doc.rect(dedX, tableTop, halfWidth, 26).fill('#1e293b');
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10);
  doc.text('EARNINGS', earnX + 12, tableTop + 8);
  doc.text('AMOUNT', earnX + halfWidth - 90, tableTop + 8, { width: 78, align: 'right' });
  doc.text('DEDUCTIONS', dedX + 12, tableTop + 8);
  doc.text('AMOUNT', dedX + halfWidth - 90, tableTop + 8, { width: 78, align: 'right' });

  const earningsRows = [
    ['Basic Salary', payroll.basicSalary],
    ['House Rent Allowance (HRA)', payroll.allowances?.hra || 0],
    ['Dearness Allowance (DA)', payroll.allowances?.da || 0],
    ['Other Allowances', payroll.allowances?.other || 0],
  ];

  const deductionRows = [
    ['Provident Fund (PF)', payroll.deductions?.pf || 0],
    ['Income Tax (TDS)', payroll.deductions?.tax || 0],
    ['Other Deductions', payroll.deductions?.other || 0],
    ['', null],
  ];

  let y = tableTop + 26;
  for (let i = 0; i < earningsRows.length; i += 1) {
    const bg = i % 2 === 0 ? '#ffffff' : '#f8fafc';
    doc.rect(earnX, y, halfWidth, 26).fillAndStroke(bg, '#e2e8f0');
    doc.rect(dedX, y, halfWidth, 26).fillAndStroke(bg, '#e2e8f0');

    doc.fillColor('#334155').font('Helvetica').fontSize(9.5);
    doc.text(earningsRows[i][0], earnX + 12, y + 8);
    doc.text(formatINR(earningsRows[i][1]), earnX + halfWidth - 110, y + 8, {
      width: 98,
      align: 'right',
    });

    if (deductionRows[i][0]) {
      doc.text(deductionRows[i][0], dedX + 12, y + 8);
      doc.text(formatINR(deductionRows[i][1]), dedX + halfWidth - 110, y + 8, {
        width: 98,
        align: 'right',
      });
    }
    y += 26;
  }

  // Totals row
  doc.rect(earnX, y, halfWidth, 30).fill('#eef2ff');
  doc.rect(dedX, y, halfWidth, 30).fill('#fef2f2');
  doc.fillColor('#312e81').font('Helvetica-Bold').fontSize(10);
  doc.text('Gross Earnings', earnX + 12, y + 10);
  doc.text(formatINR(payroll.grossPay), earnX + halfWidth - 110, y + 10, {
    width: 98,
    align: 'right',
  });
  doc.fillColor('#991b1b');
  doc.text('Total Deductions', dedX + 12, y + 10);
  doc.text(formatINR(payroll.totalDeductions), dedX + halfWidth - 110, y + 10, {
    width: 98,
    align: 'right',
  });

  // Net Pay Highlight Card
  const netTop = y + 54;
  doc.roundedRect(48, netTop, doc.page.width - 96, 68, 8).fill('#4f46e5');
  doc.fillColor('#c7d2fe').font('Helvetica').fontSize(10).text('NET PAYABLE SALARY', 68, netTop + 16);
  doc
    .fillColor('#ffffff')
    .font('Helvetica-Bold')
    .fontSize(24)
    .text(formatINR(payroll.netPay), 68, netTop + 32);

  if (payroll.paidAt) {
    doc
      .fillColor('#e0e7ff')
      .font('Helvetica')
      .fontSize(9.5)
      .text(`Paid on: ${new Date(payroll.paidAt).toDateString()}`, doc.page.width - 230, netTop + 38, {
        width: 160,
        align: 'right',
      });
  }

  if (payroll.notes) {
    doc.fillColor('#475569').font('Helvetica-Oblique').fontSize(9.5).text(`Notes: ${payroll.notes}`, 48, netTop + 88);
  }

  // Footer
  const footerY = doc.page.height - 86;
  doc.moveTo(48, footerY).lineTo(doc.page.width - 48, footerY).stroke('#e2e8f0');
  doc
    .fillColor('#94a3b8')
    .font('Helvetica')
    .fontSize(8.5)
    .text(
      'This is a computer-generated salary slip produced by PulseHR HRMS and does not require a physical signature.',
      48,
      footerY + 12,
      { align: 'center', width: doc.page.width - 96 }
    );
  doc.text(`Generated on ${new Date().toLocaleString('en-IN')}`, 48, footerY + 28, {
    align: 'center',
    width: doc.page.width - 96,
  });

  doc.end();
}

module.exports = { streamSalarySlipPDF };
