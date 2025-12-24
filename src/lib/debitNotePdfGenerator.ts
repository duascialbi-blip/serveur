import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';

interface TransactionData {
  reference_number: string;
  amount: string;
  currency: string;
  sender_account: string;
  receiver_account: string;
  receiver_name: string;
  receiver_bank: string;
  receiver_swift: string;
  description: string;
  message_type: string;
  created_at: string;
  approved_at?: string;
}

interface ServerData {
  name: string;
  ip_address: string;
}

async function generateQRCode(text: string): Promise<string> {
  try {
    return await QRCode.toDataURL(text, {
      width: 200,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });
  } catch (err) {
    console.error('QR Code generation error:', err);
    return '';
  }
}

async function generateBarcode(text: string): Promise<string> {
  try {
    const canvas = document.createElement('canvas');
    JsBarcode(canvas, text, {
      format: 'CODE128',
      width: 2,
      height: 40,
      displayValue: true,
      fontSize: 10,
      margin: 5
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

export async function generateDebitNotePDF(
  transaction: TransactionData,
  server: ServerData,
  currentBalance: number,
  previousBalance: number
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

  const logoData = await loadImage('/download copy.jpeg');
  const stampsData = await loadImage('/deutsche-bank-stamps.png').catch(() => '');
  const debitNoteNumber = `DN${Date.now().toString().slice(-9)}`;
  const barcodeData = await generateBarcode(debitNoteNumber);

  const leftBarcodeData = await generateBarcode(`${transaction.reference_number}`);

  const qrData = JSON.stringify({
    doc: debitNoteNumber,
    ref: transaction.reference_number,
    amount: transaction.amount,
    currency: transaction.currency,
    from: transaction.sender_account,
    to: transaction.receiver_account,
    beneficiary: transaction.receiver_name,
    bank: transaction.receiver_bank,
    swift: transaction.receiver_swift,
    date: transaction.created_at,
    approved: transaction.approved_at,
    type: transaction.message_type,
    desc: transaction.description,
    prev_balance: previousBalance,
    new_balance: currentBalance
  });
  const qrCodeData = await generateQRCode(qrData);

  doc.setFillColor(220, 235, 245);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, margin, pageWidth - 2 * margin, pageHeight - 2 * margin, 'F');
  doc.setDrawColor(200, 220, 235);
  doc.setLineWidth(0.5);
  doc.rect(margin, margin, pageWidth - 2 * margin, pageHeight - 2 * margin, 'S');

  if (leftBarcodeData) {
    try {
      doc.addImage(leftBarcodeData, 'PNG', 2, 30, 8, 180);
    } catch (e) {
      console.error('Failed to add left barcode:', e);
    }
  }

  doc.setFillColor(0, 60, 113);
  doc.rect(margin + 5, margin + 5, pageWidth - 2 * margin - 10, 18, 'F');

  if (logoData) {
    doc.addImage(logoData, 'PNG', margin + 10, margin + 7, 15, 15);
  }

  doc.setFontSize(24);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('Deutsche Bank', margin + 30, margin + 16);

  if (barcodeData) {
    doc.addImage(barcodeData, 'PNG', pageWidth - margin - 45, margin + 6, 40, 12);
  }

  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('courier', 'normal');
  doc.text(debitNoteNumber, margin + 10, margin + 28);

  doc.setFontSize(14);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('DEBIT NOTE', margin + 10, margin + 38);

  let remittanceYPos = margin + 42;

  doc.setDrawColor(0, 60, 113);
  doc.setLineWidth(0.3);
  doc.rect(margin + 5, remittanceYPos, pageWidth - 2 * margin - 10, 40, 'S');

  doc.setFillColor(250, 250, 250);
  doc.rect(margin + 5, remittanceYPos, pageWidth - 2 * margin - 10, 8, 'F');

  doc.setFontSize(12);
  doc.setTextColor(220, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.text('REMITTANCE ADVICE', pageWidth / 2, remittanceYPos + 5, { align: 'center' });

  remittanceYPos += 8;
  doc.setLineWidth(0.2);
  doc.setDrawColor(200, 220, 235);
  doc.line(margin + 5, remittanceYPos, pageWidth - margin - 5, remittanceYPos);

  remittanceYPos += 4;
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.text(`ACCOUNT HOLDER:`, margin + 7, remittanceYPos);
  doc.setFont('helvetica', 'normal');
  doc.text('RBS BERATUNGS-UND SOFTWARE GMBH', margin + 40, remittanceYPos);

  remittanceYPos += 4;
  doc.setFont('helvetica', 'bold');
  doc.text(`ACCOUNT SIGNATORY:`, margin + 7, remittanceYPos);
  doc.setFont('helvetica', 'normal');
  doc.text('MR.FRANCIS ANTHONY JANKAUSKAS', margin + 40, remittanceYPos);

  remittanceYPos += 6;
  doc.line(margin + 5, remittanceYPos, pageWidth - margin - 5, remittanceYPos);

  const tableY = remittanceYPos;
  const col1Width = 25;
  const col2Width = 30;
  const col3Width = 20;
  const col4Width = 20;
  const col5Width = (pageWidth - 2 * margin - 10) - col1Width - col2Width - col3Width - col4Width;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  remittanceYPos += 3;
  doc.text('ACCOUNT TYPE', margin + 7 + col1Width / 2, remittanceYPos, { align: 'center' });
  doc.text('ACCOUNT NUMBER', margin + 7 + col1Width + col2Width / 2, remittanceYPos, { align: 'center' });
  doc.text('CURRENCY', margin + 7 + col1Width + col2Width + col3Width / 2, remittanceYPos, { align: 'center' });
  doc.text('DATE', margin + 7 + col1Width + col2Width + col3Width + col4Width / 2, remittanceYPos, { align: 'center' });
  doc.text('AMOUNT', margin + 7 + col1Width + col2Width + col3Width + col4Width + col5Width / 2, remittanceYPos, { align: 'center' });

  remittanceYPos += 1;
  doc.line(margin + 5, remittanceYPos, pageWidth - margin - 5, remittanceYPos);

  doc.line(margin + 5 + col1Width, tableY, margin + 5 + col1Width, remittanceYPos);
  doc.line(margin + 5 + col1Width + col2Width, tableY, margin + 5 + col1Width + col2Width, remittanceYPos);
  doc.line(margin + 5 + col1Width + col2Width + col3Width, tableY, margin + 5 + col1Width + col2Width + col3Width, remittanceYPos);
  doc.line(margin + 5 + col1Width + col2Width + col3Width + col4Width, tableY, margin + 5 + col1Width + col2Width + col3Width + col4Width, remittanceYPos);

  remittanceYPos += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('BUSINESS', margin + 7 + col1Width / 2, remittanceYPos, { align: 'center' });
  doc.text(transaction.sender_account.substring(0, 18), margin + 7 + col1Width + 1, remittanceYPos);
  doc.text(transaction.currency, margin + 7 + col1Width + col2Width + col3Width / 2, remittanceYPos, { align: 'center' });
  doc.text(new Date(transaction.approved_at || transaction.created_at).toLocaleDateString('en-GB'), margin + 7 + col1Width + col2Width + col3Width + col4Width / 2, remittanceYPos, { align: 'center' });
  doc.text(parseFloat(transaction.amount).toLocaleString('en-US', { minimumFractionDigits: 2 }), margin + 7 + col1Width + col2Width + col3Width + col4Width + col5Width / 2, remittanceYPos, { align: 'center' });

  remittanceYPos += 2;
  doc.line(margin + 5, remittanceYPos, pageWidth - margin - 5, remittanceYPos);

  remittanceYPos += 4;
  doc.setFont('helvetica', 'bold');
  doc.text('LEDGER 2 LEDGER', pageWidth / 2, remittanceYPos, { align: 'center' });

  remittanceYPos += 6;

  doc.setDrawColor(0, 60, 113);
  doc.setLineWidth(0.3);
  doc.rect(margin + 5, remittanceYPos, pageWidth - 2 * margin - 10, 20, 'S');
  doc.setFontSize(8);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('ATTENTION: R.V.', margin + 7, remittanceYPos + 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.text(`AVENIDA TOWER 31, FL. 11 & QUAI CENTRE GALLE 30, BAHR`, margin + 7, remittanceYPos + 8);
  doc.text(`OTK, PANAMA CITY, PANAMA`, margin + 7, remittanceYPos + 12);
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  doc.text(`ACCOUNT NUMBER: ${transaction.sender_account}`, margin + 7, remittanceYPos + 16);
  doc.text(`CURRENCY: ${transaction.currency} (EURO)`, margin + 7, remittanceYPos + 19);

  doc.setFontSize(7);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('DATE: ' + new Date(transaction.approved_at || transaction.created_at).toLocaleDateString('en-GB'), pageWidth - margin - 45, remittanceYPos + 4);
  doc.setDrawColor(0, 60, 113);
  doc.setLineWidth(0.3);
  doc.rect(pageWidth - margin - 50, remittanceYPos + 6, 45, 8, 'S');
  doc.setFontSize(8);
  doc.text('DEBIT NOTE NO.', pageWidth - margin - 48, remittanceYPos + 10);
  doc.setFont('courier', 'bold');
  doc.setFontSize(9);
  doc.text(debitNoteNumber, pageWidth - margin - 48, remittanceYPos + 14);

  let yPos = remittanceYPos + 26;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 60, 113);
  doc.text('CREDIT/DEBIT DETAILS', margin + 5, yPos);

  yPos += 2;
  doc.setFillColor(0, 60, 113);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');

  doc.setFontSize(6);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text('ACCOUNT NUMBER', margin + 7, yPos + 4);
  doc.text('DATE (DD/MM)', margin + 50, yPos + 4);
  doc.text('CURRENCY/DEBIT', margin + 75, yPos + 4);
  doc.text('ACCOUNT', margin + 100, yPos + 4);
  doc.text('CHARGES', margin + 125, yPos + 4);
  doc.text('TOTAL AMOUNT', margin + 150, yPos + 4);

  yPos += 6;
  doc.setDrawColor(200, 220, 235);
  doc.setLineWidth(0.2);
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  doc.setFontSize(7);
  doc.setTextColor(0, 0, 0);
  doc.setFont('courier', 'normal');
  const formattedAmount = parseFloat(transaction.amount).toLocaleString('en-US', { minimumFractionDigits: 2 });
  doc.text(transaction.sender_account, margin + 7, yPos + 4);
  doc.text(new Date(transaction.approved_at || transaction.created_at).toLocaleDateString('en-GB'), margin + 50, yPos + 4);
  doc.text(`${transaction.currency}`, margin + 75, yPos + 4);
  doc.text(formattedAmount, margin + 100, yPos + 4);
  doc.text('0.00', margin + 125, yPos + 4);
  doc.text(formattedAmount, margin + 150, yPos + 4);

  yPos += 6;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 2;
  doc.setFillColor(240, 245, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
  doc.setFontSize(6);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('CURRENT BALANCE', margin + 7, yPos + 4);
  doc.text('AMOUNT DEBITED', margin + 70, yPos + 4);
  doc.text('AMOUNT DEBITED', margin + 125, yPos + 4);
  doc.text('CLOSING BALANCE', margin + 165, yPos + 4);

  yPos += 6;
  doc.setFontSize(7);
  doc.setTextColor(0, 0, 0);
  doc.setFont('courier', 'normal');
  doc.text(previousBalance.toLocaleString('en-US', { minimumFractionDigits: 2 }), margin + 7, yPos + 4);
  doc.text(formattedAmount, margin + 70, yPos + 4);
  doc.text(formattedAmount, margin + 125, yPos + 4);
  doc.text(currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2 }), margin + 165, yPos + 4);

  yPos += 8;
  doc.setDrawColor(0, 60, 113);
  doc.setLineWidth(0.3);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 55, 'S');

  doc.setFontSize(6);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('TRANSACTION DETAILS', margin + 7, yPos + 4);

  yPos += 6;
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');

  const details = [
    { label: 'DATE', value: new Date(transaction.approved_at || transaction.created_at).toLocaleDateString('en-GB') },
    { label: 'TRANSACTION TYPE', value: `${transaction.message_type} MT CASH TRANSFER` },
    { label: 'AMOUNT', value: `${transaction.currency} ${formattedAmount} (WIRE MOVEMENT MILLION EURO)` },
    { label: 'REMITTANCE INFORMATION', value: transaction.description.substring(0, 45) },
    { label: 'CURRENCY', value: `${transaction.currency} (EURO)` },
    { label: 'BENEFICIARY BANK NAME', value: transaction.receiver_bank.substring(0, 45) },
    { label: 'BANK NAME', value: transaction.receiver_bank.substring(0, 45) },
    { label: 'BANK ADDRESS', value: '141 QUEEN\'S ROAD CENTRAL, HONG KONG' },
    { label: 'BANK ACCOUNT', value: transaction.receiver_account },
    { label: 'SWIFT CODE', value: transaction.receiver_swift || 'WIREINHBBXXX' },
    { label: 'TRANSACTION REFERENCE NUMBER', value: transaction.reference_number },
  ];

  details.forEach((detail) => {
    doc.setFont('helvetica', 'bold');
    doc.text(detail.label, margin + 7, yPos);
    doc.setFont('helvetica', 'normal');
    doc.text(': ' + detail.value, margin + 60, yPos);
    yPos += 4;
  });

  yPos += 8;
  doc.setFontSize(6);
  doc.setTextColor(100, 100, 100);
  doc.setFont('courier', 'normal');
  doc.text(`DEBIT NOTE NO. ${debitNoteNumber}`, margin + 7, yPos);
  doc.text(`FOR AND BEHALF OF: DEUTSCHE BANK AG`, margin + 7, yPos + 4);

  yPos += 12;
  doc.setDrawColor(0, 60, 113);
  doc.setLineWidth(0.4);
  doc.rect(margin + 5, yPos, (pageWidth - 2 * margin - 10) / 2 - 2, 35, 'S');
  doc.rect(margin + 5 + (pageWidth - 2 * margin - 10) / 2 + 2, yPos, (pageWidth - 2 * margin - 10) / 2 - 2, 35, 'S');

  doc.setFillColor(220, 235, 245);
  doc.rect(margin + 5, yPos, (pageWidth - 2 * margin - 10) / 2 - 2, 8, 'F');
  doc.rect(margin + 5 + (pageWidth - 2 * margin - 10) / 2 + 2, yPos, (pageWidth - 2 * margin - 10) / 2 - 2, 8, 'F');

  doc.setFontSize(7);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  const leftBoxCenter = margin + 5 + ((pageWidth - 2 * margin - 10) / 2 - 2) / 2;
  const rightBoxCenter = margin + 5 + (pageWidth - 2 * margin - 10) / 2 + 2 + ((pageWidth - 2 * margin - 10) / 2 - 2) / 2;
  doc.text('WILHELM O KUSCHNECHT AM MAIN, GERMANY', leftBoxCenter, yPos + 5, { align: 'center' });
  doc.text('WILHELM O KUSCHNECHT AM MAIN, GERMANY', rightBoxCenter, yPos + 5, { align: 'center' });

  doc.setFillColor(255, 255, 255);
  doc.rect(margin + 5, yPos + 8, (pageWidth - 2 * margin - 10) / 2 - 2, 27, 'F');
  doc.rect(margin + 5 + (pageWidth - 2 * margin - 10) / 2 + 2, yPos + 8, (pageWidth - 2 * margin - 10) / 2 - 2, 27, 'F');

  if (stampsData) {
    doc.addImage(stampsData, 'PNG', leftBoxCenter - 35, yPos + 10, 70, 18);
    doc.addImage(stampsData, 'PNG', rightBoxCenter - 35, yPos + 10, 70, 18);
  }

  yPos += 38;
  doc.setFontSize(7);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('Deutsche Bank', margin + 7, yPos);
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.text('Tel: +49(699)1000 - Fax: +49(699)034225', margin + 7, yPos + 4);

  if (qrCodeData) {
    doc.addImage(qrCodeData, 'PNG', pageWidth - margin - 20, yPos - 2, 15, 15);
  }

  doc.setFontSize(5);
  doc.setTextColor(120, 120, 120);
  doc.setFont('courier', 'normal');
  doc.text('Document generated on: ' + new Date().toLocaleString('en-GB'), margin + 5, pageHeight - margin - 5);
  doc.text('Reference: ' + transaction.reference_number, pageWidth - margin - 50, pageHeight - margin - 5);

  return doc.output('blob');
}
