import jsPDF from 'jspdf';
import JsBarcode from 'jsbarcode';

interface RemittanceAdviceData {
  account_holder: string;
  account_signatory: string;
  account_type: string;
  account_number: string;
  currency: string;
  date: string;
  credit_amount: string;
  amount: string;
  balance: string;
  ledger_info: string;
  authorized_officer: string;
  officer_title: string;
  officer_pin: string;
}

async function generateBarcode(text: string): Promise<string> {
  try {
    const canvas = document.createElement('canvas');
    JsBarcode(canvas, text, {
      format: 'CODE128',
      width: 1,
      height: 100,
      displayValue: false,
      margin: 0
    });
    return canvas.toDataURL('image/png');
  } catch (err) {
    console.error('Barcode generation error:', err);
    return '';
  }
}

async function loadImage(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } else {
        reject(new Error('Failed to get canvas context'));
      }
    };
    img.onerror = reject;
    img.src = url;
  });
}

export async function generateRemittanceAdvicePDF(data: RemittanceAdviceData): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;

  const logoData = await loadImage('/download copy.jpeg').catch(() => '');
  const stampsData = await loadImage('/deutsche-bank-stamps.png').catch(() => '');

  const barcodeText = `DB${data.account_number.slice(-10)}`;
  const barcodeData = await generateBarcode(barcodeText);

  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  if (barcodeData) {
    doc.addImage(barcodeData, 'PNG', 2, 20, 8, pageHeight - 40);
  }

  let yPos = 15;

  if (logoData) {
    doc.addImage(logoData, 'PNG', margin, yPos, 25, 25);
  }

  doc.setFontSize(18);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('Deutsche Bank', margin + 30, yPos + 8);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);
  doc.text('Frankfurt Am Main, 60254 Taunusanlage 12 Germany', margin + 30, yPos + 13);
  doc.setFontSize(8);
  doc.text('Tel: +49 69 910-10039', margin + 30, yPos + 17);
  doc.text('Fax: +49 69 910-35754', margin + 30, yPos + 21);
  doc.text('Swift Code: DEUTDEFFXXX', margin + 30, yPos + 25);

  yPos += 40;

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(220, 0, 0);
  doc.text('REMITTANCE ADVICE', pageWidth / 2, yPos, { align: 'center' });

  yPos += 10;

  const tableStartY = yPos;
  const tableWidth = pageWidth - 2 * margin;
  const rowHeight = 8;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.rect(margin, tableStartY, tableWidth, rowHeight * 2, 'S');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);
  doc.text(`ACCOUNT HOLDER: ${data.account_holder}`, margin + 2, tableStartY + 5);
  doc.text(`ACCOUNT SIGNATORY: ${data.account_signatory}`, margin + 2, tableStartY + 13);

  yPos = tableStartY + rowHeight * 2;

  const col1Width = 30;
  const col2Width = 35;
  const col3Width = 25;
  const col4Width = 20;
  const col5Width = tableWidth - col1Width - col2Width - col3Width - col4Width;

  doc.rect(margin, yPos, tableWidth, rowHeight * 4, 'S');

  doc.line(margin + col1Width, yPos, margin + col1Width, yPos + rowHeight * 4);
  doc.line(margin + col1Width + col2Width, yPos, margin + col1Width + col2Width, yPos + rowHeight * 4);
  doc.line(margin + col1Width + col2Width + col3Width, yPos, margin + col1Width + col2Width + col3Width, yPos + rowHeight * 4);
  doc.line(margin + col1Width + col2Width + col3Width + col4Width, yPos, margin + col1Width + col2Width + col3Width + col4Width, yPos + rowHeight * 4);

  doc.line(margin, yPos + rowHeight, pageWidth - margin, yPos + rowHeight);

  doc.setFont('helvetica', 'bold');
  doc.text('ACCOUNT TYPE', margin + col1Width / 2, yPos + 5, { align: 'center' });
  doc.text('ACCOUNT NUMBER', margin + col1Width + col2Width / 2, yPos + 5, { align: 'center' });
  doc.text('CURRENCY', margin + col1Width + col2Width + col3Width / 2, yPos + 5, { align: 'center' });
  doc.text('DATE', margin + col1Width + col2Width + col3Width + col4Width / 2, yPos + 5, { align: 'center' });
  doc.text('CREDIT', margin + col1Width + col2Width + col3Width + col4Width + col5Width / 2, yPos + 5, { align: 'center' });

  yPos += rowHeight;

  doc.setFont('helvetica', 'normal');
  doc.text(data.account_type || '', margin + 2, yPos + 10, { maxWidth: col1Width - 4 });
  doc.text(data.account_number || '', margin + col1Width + 2, yPos + 10, { maxWidth: col2Width - 4 });
  doc.text(data.currency, margin + col1Width + col2Width + col3Width / 2, yPos + 10, { align: 'center' });
  doc.text(data.date, margin + col1Width + col2Width + col3Width + col4Width / 2, yPos + 10, { align: 'center' });
  doc.text(data.credit_amount || '', margin + col1Width + col2Width + col3Width + col4Width + col5Width / 2, yPos + 10, { align: 'center' });

  yPos += rowHeight * 3;

  doc.rect(margin, yPos, tableWidth, rowHeight, 'S');
  doc.line(margin + tableWidth / 2, yPos, margin + tableWidth / 2, yPos + rowHeight);

  doc.setFont('helvetica', 'bold');
  doc.text('AMOUNT', margin + tableWidth / 4, yPos + 5, { align: 'center' });
  doc.text('BALANCE', margin + (tableWidth * 3) / 4, yPos + 5, { align: 'center' });

  yPos += rowHeight;

  doc.rect(margin, yPos, tableWidth, rowHeight, 'S');
  doc.setFont('helvetica', 'normal');
  doc.text(data.ledger_info, margin + tableWidth / 2, yPos + 5, { align: 'center' });

  yPos = pageHeight - 80;

  doc.setFillColor(245, 248, 252);
  doc.rect(margin, yPos, tableWidth / 2 - 5, 35, 'F');
  doc.rect(margin + tableWidth / 2 + 5, yPos, tableWidth / 2 - 5, 35, 'F');

  if (stampsData) {
    doc.addImage(stampsData, 'PNG', margin + 10, yPos + 5, 60, 25);
    doc.addImage(stampsData, 'PNG', margin + tableWidth / 2 + 15, yPos + 5, 60, 25);
  }

  yPos += 40;

  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text('AUTHORIZED OFFICER NAME', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(data.authorized_officer, margin, yPos + 4);

  doc.setFont('helvetica', 'bold');
  doc.text('TITLE: ' + data.officer_title, margin, yPos + 8);
  doc.text('OFFICER PIN: ' + data.officer_pin, margin, yPos + 12);

  yPos += 18;

  doc.setFontSize(6);
  doc.setTextColor(80, 80, 80);
  doc.text('Deutsche Bank AG domiciled in Frankfurt am Main, HRB Nr. 47 141, Frankfurt am Main Local Court, VAT ID Number: DE811907980', margin, yPos);
  doc.text('Deutsche Bank Group website: www.deutsche-bank.de', margin, yPos + 3);

  doc.setFontSize(7);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  const stampBoxX = pageWidth - margin - 45;
  const stampBoxY = pageHeight - 45;
  doc.rect(stampBoxX, stampBoxY, 40, 30, 'S');
  doc.text('TAUNUSANLAGE 12 60325 FRANKFURT AM MAIN GERMANY', stampBoxX + 20, stampBoxY + 5, { align: 'center', maxWidth: 38 });
  if (logoData) {
    doc.addImage(logoData, 'PNG', stampBoxX + 8, stampBoxY + 8, 24, 15);
  }
  doc.setFontSize(6);
  doc.text('Tel: +49 69991000 - Fax: +49 6991034225', stampBoxX + 20, stampBoxY + 27, { align: 'center', maxWidth: 38 });

  return doc.output('blob');
}

export async function generateRemittanceAdvicePDFData(data: RemittanceAdviceData): Promise<{ pdfBase64: string; filename: string }> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;

  const logoData = await loadImage('/download copy.jpeg').catch(() => '');
  const stampsData = await loadImage('/deutsche-bank-stamps.png').catch(() => '');

  const barcodeText = `DB${data.account_number.slice(-10)}`;
  const barcodeData = await generateBarcode(barcodeText);

  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  if (barcodeData) {
    doc.addImage(barcodeData, 'PNG', 2, 20, 8, pageHeight - 40);
  }

  let yPos = 15;

  if (logoData) {
    doc.addImage(logoData, 'PNG', margin, yPos, 25, 25);
  }

  doc.setFontSize(18);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('Deutsche Bank', margin + 30, yPos + 8);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);
  doc.text('Frankfurt Am Main, 60254 Taunusanlage 12 Germany', margin + 30, yPos + 13);
  doc.setFontSize(8);
  doc.text('Tel: +49 69 910-10039', margin + 30, yPos + 17);
  doc.text('Fax: +49 69 910-35754', margin + 30, yPos + 21);
  doc.text('Swift Code: DEUTDEFFXXX', margin + 30, yPos + 25);

  yPos += 40;

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(220, 0, 0);
  doc.text('REMITTANCE ADVICE', pageWidth / 2, yPos, { align: 'center' });

  yPos += 10;

  const tableStartY = yPos;
  const tableWidth = pageWidth - 2 * margin;
  const rowHeight = 8;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.rect(margin, tableStartY, tableWidth, rowHeight * 2, 'S');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);
  doc.text(`ACCOUNT HOLDER: ${data.account_holder}`, margin + 2, tableStartY + 5);
  doc.text(`ACCOUNT SIGNATORY: ${data.account_signatory}`, margin + 2, tableStartY + 13);

  yPos = tableStartY + rowHeight * 2;

  const col1Width = 30;
  const col2Width = 35;
  const col3Width = 25;
  const col4Width = 20;
  const col5Width = tableWidth - col1Width - col2Width - col3Width - col4Width;

  doc.rect(margin, yPos, tableWidth, rowHeight * 4, 'S');

  doc.line(margin + col1Width, yPos, margin + col1Width, yPos + rowHeight * 4);
  doc.line(margin + col1Width + col2Width, yPos, margin + col1Width + col2Width, yPos + rowHeight * 4);
  doc.line(margin + col1Width + col2Width + col3Width, yPos, margin + col1Width + col2Width + col3Width, yPos + rowHeight * 4);
  doc.line(margin + col1Width + col2Width + col3Width + col4Width, yPos, margin + col1Width + col2Width + col3Width + col4Width, yPos + rowHeight * 4);

  doc.line(margin, yPos + rowHeight, pageWidth - margin, yPos + rowHeight);

  doc.setFont('helvetica', 'bold');
  doc.text('ACCOUNT TYPE', margin + col1Width / 2, yPos + 5, { align: 'center' });
  doc.text('ACCOUNT NUMBER', margin + col1Width + col2Width / 2, yPos + 5, { align: 'center' });
  doc.text('CURRENCY', margin + col1Width + col2Width + col3Width / 2, yPos + 5, { align: 'center' });
  doc.text('DATE', margin + col1Width + col2Width + col3Width + col4Width / 2, yPos + 5, { align: 'center' });
  doc.text('CREDIT', margin + col1Width + col2Width + col3Width + col4Width + col5Width / 2, yPos + 5, { align: 'center' });

  yPos += rowHeight;

  doc.setFont('helvetica', 'normal');
  doc.text(data.account_type || '', margin + 2, yPos + 10, { maxWidth: col1Width - 4 });
  doc.text(data.account_number || '', margin + col1Width + 2, yPos + 10, { maxWidth: col2Width - 4 });
  doc.text(data.currency, margin + col1Width + col2Width + col3Width / 2, yPos + 10, { align: 'center' });
  doc.text(data.date, margin + col1Width + col2Width + col3Width + col4Width / 2, yPos + 10, { align: 'center' });
  doc.text(data.credit_amount || '', margin + col1Width + col2Width + col3Width + col4Width + col5Width / 2, yPos + 10, { align: 'center' });

  yPos += rowHeight * 3;

  doc.rect(margin, yPos, tableWidth, rowHeight, 'S');
  doc.line(margin + tableWidth / 2, yPos, margin + tableWidth / 2, yPos + rowHeight);

  doc.setFont('helvetica', 'bold');
  doc.text('AMOUNT', margin + tableWidth / 4, yPos + 5, { align: 'center' });
  doc.text('BALANCE', margin + (tableWidth * 3) / 4, yPos + 5, { align: 'center' });

  yPos += rowHeight;

  doc.rect(margin, yPos, tableWidth, rowHeight, 'S');
  doc.setFont('helvetica', 'normal');
  doc.text(data.ledger_info, margin + tableWidth / 2, yPos + 5, { align: 'center' });

  yPos = pageHeight - 80;

  doc.setFillColor(245, 248, 252);
  doc.rect(margin, yPos, tableWidth / 2 - 5, 35, 'F');
  doc.rect(margin + tableWidth / 2 + 5, yPos, tableWidth / 2 - 5, 35, 'F');

  if (stampsData) {
    doc.addImage(stampsData, 'PNG', margin + 10, yPos + 5, 60, 25);
    doc.addImage(stampsData, 'PNG', margin + tableWidth / 2 + 15, yPos + 5, 60, 25);
  }

  yPos += 40;

  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text('AUTHORIZED OFFICER NAME', margin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(data.authorized_officer, margin, yPos + 4);

  doc.setFont('helvetica', 'bold');
  doc.text('TITLE: ' + data.officer_title, margin, yPos + 8);
  doc.text('OFFICER PIN: ' + data.officer_pin, margin, yPos + 12);

  yPos += 18;

  doc.setFontSize(6);
  doc.setTextColor(80, 80, 80);
  doc.text('Deutsche Bank AG domiciled in Frankfurt am Main, HRB Nr. 47 141, Frankfurt am Main Local Court, VAT ID Number: DE811907980', margin, yPos);
  doc.text('Deutsche Bank Group website: www.deutsche-bank.de', margin, yPos + 3);

  doc.setFontSize(7);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  const stampBoxX = pageWidth - margin - 45;
  const stampBoxY = pageHeight - 45;
  doc.rect(stampBoxX, stampBoxY, 40, 30, 'S');
  doc.text('TAUNUSANLAGE 12 60325 FRANKFURT AM MAIN GERMANY', stampBoxX + 20, stampBoxY + 5, { align: 'center', maxWidth: 38 });
  if (logoData) {
    doc.addImage(logoData, 'PNG', stampBoxX + 8, stampBoxY + 8, 24, 15);
  }
  doc.setFontSize(6);
  doc.text('Tel: +49 69991000 - Fax: +49 6991034225', stampBoxX + 20, stampBoxY + 27, { align: 'center', maxWidth: 38 });

  const filename = `Remittance_Advice_${data.account_number}_${new Date().toISOString().slice(0, 10)}.pdf`;
  const pdfBase64 = doc.output('datauristring').split(',')[1];

  return { pdfBase64, filename };
}
