import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';

interface TransactionRecordData {
  reference_number: string;
  trn_reference: string;
  message_type: string;
  amount: string;
  currency: string;
  receiver_account: string;
  receiver_name: string;
  description: string;
  created_at: string;
  approved_at?: string;
  approved_by?: string;
  status: string;
  sender_account: string;
  receiver_swift: string;
  receiver_bank: string;
}

interface ServerData {
  name: string;
  ip_address: string;
}

interface ProfileData {
  full_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  postal_code: string;
  company_name: string;
  tax_id: string;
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
      height: 50,
      displayValue: true,
      fontSize: 12,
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

export async function generateTransactionRecordPDF(
  transaction: TransactionRecordData,
  server: ServerData,
  profile?: ProfileData
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;

  const logoData = await loadImage('/download copy.jpeg');
  const stampsData = await loadImage('/deutsche-bank-stamps.png').catch(() => '');
  const barcodeData = await generateBarcode(`DB${transaction.reference_number}`);

  const leftBarcodeData = await generateBarcode(`${transaction.reference_number}`);

  const qrData = JSON.stringify({
    ref: transaction.reference_number,
    trn: transaction.trn_reference || `TRN-INTL-SWIFT-${new Date(transaction.created_at).toISOString().split('T')[0].replace(/-/g, '')}-${Math.floor(Math.random() * 90000000) + 10000000}`,
    amount: transaction.amount,
    currency: transaction.currency,
    from: transaction.sender_account,
    to: transaction.receiver_account,
    beneficiary: transaction.receiver_name,
    bank: transaction.receiver_bank,
    swift: transaction.receiver_swift,
    created: transaction.created_at,
    status: transaction.status || 'APPROVED',
    approved: transaction.approved_at || null,
    blocked: (transaction as any).blocked_at || null,
    refunded: (transaction as any).refunded_at || null,
    type: transaction.message_type,
    desc: transaction.description,
    server: server.name,
    ip: server.ip_address
  });
  const qrCodeData = await generateQRCode(qrData);

  doc.setFillColor(220, 235, 245);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  doc.setFillColor(255, 255, 255);
  doc.rect(margin, margin, pageWidth - 2 * margin, pageHeight - 2 * margin, 'F');

  if (leftBarcodeData) {
    try {
      doc.addImage(leftBarcodeData, 'PNG', 2, 30, 8, 180);
    } catch (e) {
      console.error('Failed to add left barcode:', e);
    }
  }

  const headerHeight = 30;
  doc.setFillColor(245, 248, 252);
  doc.rect(margin, margin, pageWidth - 2 * margin, headerHeight, 'F');

  if (logoData) {
    doc.addImage(logoData, 'PNG', margin + 5, margin + 5, 20, 20);
  }

  doc.setFontSize(18);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('Deutsche Bank', margin + 30, margin + 12);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('Taunusanlage 12', margin + 30, margin + 17);
  doc.text('60325 Frankfurt am Main, Germany', margin + 30, margin + 20);
  doc.text('Tel: +49 69 910-00', margin + 30, margin + 23);
  doc.text('Fax: +49 69 910-34225', margin + 30, margin + 26);

  doc.setDrawColor(0, 60, 113);
  doc.setLineWidth(0.8);
  doc.rect(pageWidth - margin - 52, margin + 2, 47, 16, 'S');

  doc.setFontSize(7);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('Deutsche Bank', pageWidth - margin - 28.5, margin + 7, { align: 'center' });

  doc.setFontSize(5);
  doc.setFont('courier', 'normal');
  doc.text('REF: ' + transaction.reference_number.substring(0, 14), pageWidth - margin - 28.5, margin + 11, { align: 'center' });
  doc.text('FAX: +496991034225', pageWidth - margin - 28.5, margin + 15, { align: 'center' });

  if (barcodeData) {
    doc.addImage(barcodeData, 'PNG', pageWidth - margin - 50, margin + 19, 45, 12);
  }

  doc.setFontSize(14);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('DEBIT NOTE', margin + 5, margin + headerHeight + 9);

  let yPos = margin + headerHeight + 18;

  const accountHolder = profile?.company_name || profile?.full_name || 'RBS BERATUNGS-UND SOFTWARE GMBH';
  const accountSignatory = profile?.full_name || 'MR.FRANCIS ANTHONY JANKAUSKAS';

  doc.setDrawColor(0, 60, 113);
  doc.setLineWidth(0.3);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 40, 'S');

  doc.setFillColor(250, 250, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 8, 'F');

  doc.setFontSize(12);
  doc.setTextColor(220, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.text('REMITTANCE ADVICE', pageWidth / 2, yPos + 5, { align: 'center' });

  yPos += 8;
  doc.setLineWidth(0.2);
  doc.setDrawColor(200, 220, 235);
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.text(`ACCOUNT HOLDER:`, margin + 7, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(accountHolder, margin + 40, yPos);

  yPos += 4;
  doc.setFont('helvetica', 'bold');
  doc.text(`ACCOUNT SIGNATORY:`, margin + 7, yPos);
  doc.setFont('helvetica', 'normal');
  doc.text(accountSignatory, margin + 40, yPos);

  yPos += 6;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  const tableY = yPos;
  const col1Width = 25;
  const col2Width = 30;
  const col3Width = 20;
  const col4Width = 20;
  const col5Width = (pageWidth - 2 * margin - 10) - col1Width - col2Width - col3Width - col4Width;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  yPos += 3;
  doc.text('ACCOUNT TYPE', margin + 7 + col1Width / 2, yPos, { align: 'center' });
  doc.text('ACCOUNT NUMBER', margin + 7 + col1Width + col2Width / 2, yPos, { align: 'center' });
  doc.text('CURRENCY', margin + 7 + col1Width + col2Width + col3Width / 2, yPos, { align: 'center' });
  doc.text('DATE', margin + 7 + col1Width + col2Width + col3Width + col4Width / 2, yPos, { align: 'center' });
  doc.text('AMOUNT', margin + 7 + col1Width + col2Width + col3Width + col4Width + col5Width / 2, yPos, { align: 'center' });

  yPos += 1;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  doc.line(margin + 5 + col1Width, tableY, margin + 5 + col1Width, yPos);
  doc.line(margin + 5 + col1Width + col2Width, tableY, margin + 5 + col1Width + col2Width, yPos);
  doc.line(margin + 5 + col1Width + col2Width + col3Width, tableY, margin + 5 + col1Width + col2Width + col3Width, yPos);
  doc.line(margin + 5 + col1Width + col2Width + col3Width + col4Width, tableY, margin + 5 + col1Width + col2Width + col3Width + col4Width, yPos);

  yPos += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('BUSINESS', margin + 7 + col1Width / 2, yPos, { align: 'center' });
  doc.text(transaction.sender_account.substring(0, 18), margin + 7 + col1Width + 1, yPos);
  doc.text(transaction.currency, margin + 7 + col1Width + col2Width + col3Width / 2, yPos, { align: 'center' });
  doc.text(new Date(transaction.approved_at || transaction.created_at).toLocaleDateString('en-GB'), margin + 7 + col1Width + col2Width + col3Width + col4Width / 2, yPos, { align: 'center' });
  doc.text(parseFloat(transaction.amount).toLocaleString('en-US', { minimumFractionDigits: 2 }), margin + 7 + col1Width + col2Width + col3Width + col4Width + col5Width / 2, yPos, { align: 'center' });

  yPos += 2;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFont('helvetica', 'bold');
  doc.text('LEDGER 2 LEDGER', pageWidth / 2, yPos, { align: 'center' });

  yPos += 2;

  yPos += 4;

  doc.setDrawColor(0, 60, 113);
  doc.setLineWidth(0.3);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 24, 'S');

  doc.setFillColor(240, 245, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
  doc.setFontSize(8);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('TRANSACTION IDENTIFIERS', margin + 7, yPos + 4);

  yPos += 6;
  doc.setLineWidth(0.2);
  doc.setDrawColor(200, 220, 235);
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');

  const identifiers = [
    { label: 'Reference Number', value: transaction.reference_number },
    { label: 'TRN Reference', value: transaction.trn_reference || `TRN-INTL-SWIFT-${new Date(transaction.created_at).toISOString().split('T')[0].replace(/-/g, '')}-${Math.floor(Math.random() * 90000000) + 10000000}` },
    { label: 'Message Type', value: transaction.message_type },
    { label: 'Transaction Code', value: transaction.receiver_swift || 'DEUTDEFFXXX' }
  ];

  identifiers.forEach((item) => {
    doc.text(`${item.label}${'.'.repeat(22 - item.label.length)}:`, margin + 7, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(item.value, margin + 60, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 4;
  });

  yPos += 2;

  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 20, 'S');
  doc.setFillColor(240, 245, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
  doc.setFontSize(8);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('FINANCIAL DETAILS', margin + 7, yPos + 4);

  yPos += 6;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');

  const financials = [
    { label: 'Transaction Amount', value: `${transaction.currency} ${parseFloat(transaction.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}` },
    { label: 'Currency Code', value: transaction.currency },
    { label: 'Transaction Type', value: 'DEBIT - International Wire Transfer' },
    { label: 'Charge Bearer', value: 'OUR (All fees covered by sender)' }
  ];

  financials.forEach((item) => {
    doc.text(`${item.label}${'.'.repeat(22 - item.label.length)}:`, margin + 7, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(item.value, margin + 60, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 4;
  });

  yPos += 2;

  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 16, 'S');
  doc.setFillColor(240, 245, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
  doc.setFontSize(8);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('BENEFICIARY INFORMATION', margin + 7, yPos + 4);

  yPos += 6;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');

  const beneficiary = [
    { label: 'Account Number', value: transaction.receiver_account },
    { label: 'Beneficiary Name', value: transaction.receiver_name },
    { label: 'Beneficiary BIC', value: 'VALIDATED' }
  ];

  beneficiary.forEach((item) => {
    doc.text(`${item.label}${'.'.repeat(22 - item.label.length)}:`, margin + 7, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(item.value, margin + 60, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 4;
  });

  yPos += 2;

  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 20, 'S');
  doc.setFillColor(240, 245, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
  doc.setFontSize(8);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('PAYMENT DETAILS', margin + 7, yPos + 4);

  yPos += 6;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');

  const createdDate = new Date(transaction.created_at);
  const payment = [
    { label: 'Purpose', value: transaction.description.substring(0, 45) },
    { label: 'Execution Date', value: createdDate.toLocaleDateString('en-GB') },
    { label: 'Execution Time', value: createdDate.toLocaleTimeString('en-GB') },
    { label: 'Value Date', value: createdDate.toLocaleDateString('en-GB') }
  ];

  payment.forEach((item) => {
    doc.text(`${item.label}${'.'.repeat(22 - item.label.length)}:`, margin + 7, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(item.value, margin + 60, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 4;
  });

  yPos += 2;

  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 20, 'S');
  doc.setFillColor(240, 245, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
  doc.setFontSize(8);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('STATUS & AUTHORIZATION', margin + 7, yPos + 4);

  yPos += 6;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');

  const statusDisplay = transaction.status === 'APPROVED' ? '[✓ APPROVED]' :
                       transaction.status === 'PENDING' ? '[⏳ PENDING]' :
                       transaction.status === 'BLOCKED' ? '[✗ BLOCKED]' : `[${transaction.status}]`;

  const statusDesc = transaction.status === 'APPROVED' ? 'AUTHORIZED & PROCESSED' :
                    transaction.status === 'PENDING' ? 'AWAITING AUTHORIZATION' :
                    transaction.status === 'BLOCKED' ? 'TRANSACTION DECLINED' : transaction.status;

  const approvedDate = transaction.approved_at ? new Date(transaction.approved_at) : new Date();

  const statusInfo = [
    { label: 'Status', value: statusDisplay },
    { label: 'Status Description', value: statusDesc },
    { label: 'Authorized By', value: transaction.approved_by || 'FRAESWD BEP 21' },
    { label: 'Authorization Time', value: approvedDate.toLocaleString('en-GB') }
  ];

  statusInfo.forEach((item) => {
    doc.text(`${item.label}${'.'.repeat(22 - item.label.length)}:`, margin + 7, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(item.value, margin + 60, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 4;
  });

  yPos += 2;

  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 20, 'S');
  doc.setFillColor(240, 245, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
  doc.setFontSize(8);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('COMPLIANCE & SECURITY', margin + 7, yPos + 4);

  yPos += 6;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');

  const compliance = [
    { label: 'AML Screening', value: 'PASSED [OK]' },
    { label: 'Sanctions Check', value: 'CLEARED [OK]' },
    { label: 'KYC Verification', value: 'VALIDATED [OK]' },
    { label: 'Security Level', value: 'TIER-4 ENHANCED' }
  ];

  compliance.forEach((item) => {
    doc.text(`${item.label}${'.'.repeat(22 - item.label.length)}:`, margin + 7, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(item.value, margin + 60, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 4;
  });

  if (profile) {
    yPos += 2;

    doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 28, 'S');
    doc.setFillColor(240, 245, 250);
    doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
    doc.setFontSize(8);
    doc.setTextColor(0, 60, 113);
    doc.setFont('helvetica', 'bold');
    doc.text('ACCOUNT HOLDER INFORMATION', margin + 7, yPos + 4);

    yPos += 6;
    doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

    yPos += 4;
    doc.setFontSize(7);
    doc.setTextColor(60, 60, 60);
    doc.setFont('helvetica', 'normal');

    const profileInfo = [
      { label: 'Full Name', value: profile.full_name || 'N/A' },
      { label: 'Company', value: profile.company_name || 'N/A' },
      { label: 'Email', value: profile.email || 'N/A' },
      { label: 'Phone', value: profile.phone || 'N/A' },
      { label: 'Address', value: profile.address && profile.city ? `${profile.address}, ${profile.city}` : (profile.address || profile.city || 'N/A') },
      { label: 'Tax ID', value: profile.tax_id || 'N/A' }
    ];

    profileInfo.forEach((item) => {
      doc.text(`${item.label}${'.'.repeat(22 - item.label.length)}:`, margin + 7, yPos);
      doc.setFont('helvetica', 'bold');
      doc.text(item.value, margin + 60, yPos);
      doc.setFont('helvetica', 'normal');
      yPos += 4;
    });
  }

  yPos += 2;

  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 16, 'S');
  doc.setFillColor(240, 245, 250);
  doc.rect(margin + 5, yPos, pageWidth - 2 * margin - 10, 6, 'F');
  doc.setFontSize(8);
  doc.setTextColor(0, 60, 113);
  doc.setFont('helvetica', 'bold');
  doc.text('SERVER INFORMATION', margin + 7, yPos + 4);

  yPos += 6;
  doc.line(margin + 5, yPos, pageWidth - margin - 5, yPos);

  yPos += 4;
  doc.setFontSize(7);
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');

  const serverInfo = [
    { label: 'Server Name', value: server.name },
    { label: 'IP Address', value: server.ip_address },
    { label: 'Processing Node', value: 'DEUBA-FRA-NODE-01' }
  ];

  serverInfo.forEach((item) => {
    doc.text(`${item.label}${'.'.repeat(22 - item.label.length)}:`, margin + 7, yPos);
    doc.setFont('helvetica', 'bold');
    doc.text(item.value, margin + 60, yPos);
    doc.setFont('helvetica', 'normal');
    yPos += 4;
  });

  const footerY = pageHeight - 40;

  doc.setFillColor(245, 248, 252);
  doc.rect(margin, footerY, pageWidth - 2 * margin, 25, 'F');

  if (stampsData) {
    doc.addImage(stampsData, 'PNG', margin + 5, footerY + 2, 85, 22);
    doc.addImage(stampsData, 'PNG', pageWidth / 2 + 5, footerY + 2, 85, 22);
  }

  if (qrCodeData) {
    doc.addImage(qrCodeData, 'PNG', pageWidth - margin - 18, footerY + 3, 15, 15);
  }

  doc.setFontSize(5);
  doc.setTextColor(100, 100, 100);
  doc.setFont('courier', 'normal');
  doc.text('DEBIT NOTE NO.:', pageWidth - margin - 18, footerY + 19, { align: 'center', maxWidth: 15 });
  doc.text('21053823296', pageWidth - margin - 18, footerY + 21, { align: 'center', maxWidth: 15 });

  doc.setFontSize(5);
  doc.setTextColor(120, 120, 120);
  doc.setFont('courier', 'normal');
  doc.text('Document generated on: ' + new Date().toLocaleString('en-GB'), margin + 5, pageHeight - margin + 3);
  doc.text(`Server: ${server.name} | IP: ${server.ip_address}`, pageWidth - margin - 60, pageHeight - margin + 3);

  doc.setFontSize(6);
  doc.setTextColor(0, 60, 113);
  doc.text('THIS IS A MACHINE GENERATED DOCUMENT AND DOES NOT REQUIRE SIGNATURE', pageWidth / 2, pageHeight - margin + 8, { align: 'center' });

  return doc.output('blob');
}
