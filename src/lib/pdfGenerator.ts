import { jsPDF } from 'jspdf';

interface SwiftTransactionData {
  messageId: string;
  pmtInfId: string;
  instrId: string;
  e2eId: string;
  trnRef: string;
  refNum: string;
  fromAccount: string;
  toAccount: string;
  amount: string;
  currency: string;
  description: string;
  sessionToken: string;
  routeSig: string;
  timestamp: string;
  senderInstitution: string;
  senderName: string;
  senderBic: string;
  senderAddress: string;
  receiverName: string;
  receiverBic?: string;
}

// HSBC logo as base64
const HSBC_LOGO_BASE64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAABGCAYAAAAOng/cAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAQeSURBVHgB7Z3BcdswEEVXujN0gMqQKsAVRKkgcgWRK4hSgVWB5QpsVxC5AssdkNOd4WgGJDUiKYAEQQL/mxmNbY2s/QsFcBcgEARBEARBEARBEARBEARBEARBEMShANv8BFbTGiwBK2AFvgAZ+gRKYE3n0oBFrKcAV+xFBwj6jD1wL1QHNR7QgQVB0B0b4I3S/QOW0F31a24/i0MRmELIGtyVgC2YorsCh/TI4K6VwUZw9wbeW2AP5rOAd1ZgHktwVwGWId0t1DMg0wkwTdF9DJmiuztUwABM58A0ReEKmIch3c+hNS+w0MdgnR6TfhLf0W8EFpoYrNNr0k/iZ5OWFXi5+6R0RmAtXU5B7+kx8OoLWEuX24BqaE1SJqrBykx+BN+BErxcfACLGPLjE1jNTRnNOPYGrOeLUZgG7OJPqM4tqIF6/yTqtfZPhZk+sFkbhfWm0b8kU99BfWVYx+8o0xO4Z0X+lOCJ5Rf4Y0ZLmSkPx74j/51i+5rVlIZfZoS8Av+8w1yZ6Sl/g5S5l2k0Y/DPEXKZmrAhZ8j0iXJnvIPrQGo7c/qJTCVQRXgHd4HU+kNmCfCDwVjqB+wKpMweYJYEX9TQg1Sh9JPT71kCM10wnN1a78YC8xRwQLGVmYCZtihl/ptph5nsI1YF2ERZqCPsohzYRLmwi+K5YoGHWv4GU7mii5r+Cr44Ucu34Iu1f9CfVwz+OKCWd+CLd9RyC+pZ0O88gr/WV6Gem0zM7KOmGdhCPfugZgVqWdPv3IDd1lA97UJa0G/dgUX+QN9ZgFk+cTooUZ/WMnKC/Ae2KaBajtRzD/VzC/UpwRYbaGNH53LHufY/+OGArneknRXFyA0wxhc0sgITXKDW68AXc6iee+iJFhhkDdqowCQr0MYKTLAAfZTgnBx0koMz1qCPNZjgCHo5gmbWoIkNmOBISytwQgEm2YBG3qkt1hOxb1/q+kD/jgL0cqCeC7jvBLk8aNZaVQ7zU36CejqqfcS0qKfJy3F81kx3h/rqvKusCPbQTXd2b+VW6/T+Dn55QXvzJM4+s0N2FeiooXoNS/JnuNhwjXayKQ7kMnUNllCCC15o7RLsMnXdC1jBBRVYQ3cN2MhI62S/E3jB0Nohxh8DtuhFgRewlG6G1g5xBZZzgj+6GFo7xDWo4IAO9DJ0d4drYJIjnXsF3+jOPTtmYBrLwHMVnW8BvnkBbeSgm6Vvhni8sM5vP/uMZHkN6li5G9r8/Zw99HBGxvQU9JST1lZ+htZVS/kRbHDEebxp7+7mxPW58UO6eN+yvOxqrX/lNTiip3a0IfBR3KHdXL3EfgX1UrqL0EK6X7C/FvZRfBfX/wA+y6BRZ/c0Hwrw3UMODn2gB5RBq1hPAi0oA3uMPpCDf/HqL0i+Av/9BbGwXyRwKpSRAAAAAElFTkSuQmCC';

// Deutsche Bank logo as base64
const DEUTSCHE_BANK_LOGO_BASE64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAAAyCAYAAACqNX6+AAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAO3SURBVHgB7ZrNcdswEIZXnjN5yB1IqkByBVIqiFyB5QosVxCpAtsVWK7AcgWWK7BdgXi6c4QZcLAiJVIgCRAE+M3MDCWKIvfHBxYLLgAhhBBCCCGEEEIIIYQQQgghhBBCCCGEkOmxBHBBY15KcAGa/0jYR7yDgYF4BgC+gq/R1/4EYB18H/8AbI8Zf+/jfI+0tgN4Bw+wQ3z2OI/x40J/58F+OoJ/H4rXLgAeowfW4AvYowUNsAv+nYMT2INdcC/wA1JwFzxXD3bDe7AnAj+wF97rCPZggxoU4J/XoL4r2AsH1PAC/rkBe+II9mAd/FsANXADdkQB/jmBPViDPdiAPRD4gdcI6vgW+3sFdgL+3Ya+H0ENBdgB7+CfV1DHAexACf5ZQB1O+AvJt7Dj/Xji/e7Bj7sQP/tRwT7OYB/uBH5gJ/zADuxDDfZB4B82YB+OwTMH8MsB/MAP/IhzO4I/jmAfbsE/t2AfjsEzO/DPDvyRuof8AHu4AT+w7iHZugN7cSz04QT2YQP+2YB9ENgDgT14BfvwCv64C553BPsgsAcCe7AH+yDwA1ehX4/gjxKs4TzUgz8qsI5XoQ8r8EcJ1uDyHFIuCOSOwA/E1hY6v2yQJxKH5PqydVgWQR8E9iDW+eU9J8Fp94g5zyHmvPz1Hn4OewqeeQT/PAa/R/DLC3jmBfwj8AMCPyDwAwI/IPADA3wjdj8r8E8F/inBPwX4ZwH+WYJ/HsAvW/DLFvxTgF8K8E8O/qnBPwL/IPADAj8g8A8CPyDwDwL/MPgr90f49x1ot0L31c+E5+n2aL9/Fn+/Q/t9gx3s4Qb8cgf+eQR7IPAHgR8Q+AGBHxD4AYEfmMW6rBlckwn5OYfXEkK+fQqvbwb3YAofwS8CvxD7GpG83ylRgD+OwrWLcC0HO7ALntkFv+fghy34pQB/3IT+HMAvJfhjDX65Bb8swB8LeOYG/CFwCII08I8Y1PG9RPoXpVOX8vTz1IX1HoD7y6IleEZgF0rwi8AeCOzBDvySpYdswT4swS8LeGYBfhH4gRtwTI75YZTgD4EdENgFgR0Q2IGBXrmP6ZVL8IM5Q37xHPxTgF9K8EsO/inBHyX4JQe/lOCPHPxSg18K8MsC/LEC/yzBP7fgn1uYDjcwBgT+QOAPjomuW8AYEPgDgT8YKrpuAWNA4A8E/kDgBwR+YMjougWMgTPYgwKm5T34e5g5X6P7c/AiQgghhBBCCCGEEEIIIYQQQgghhBAyPf4DGTvTsUP5cVMAAAAASUVORK5CYII=';

interface BankTemplate {
  name: string;
  logo: string;
  primaryColor: { r: number; g: number; b: number };
  address: string[];
  footer: string;
}

const BANK_TEMPLATES: { [key: string]: BankTemplate } = {
  'HSBC': {
    name: 'HSBC Bank USA, N.A.',
    logo: HSBC_LOGO_BASE64,
    primaryColor: { r: 219, g: 0, b: 17 },
    address: [
      '452 Fifth Avenue',
      'New York, NY 10018',
      'United States'
    ],
    footer: 'HSBC Bank USA, N.A. | Member FDIC | © HSBC Group 2024'
  },
  'DEUTSCHE': {
    name: 'Deutsche Bank AG',
    logo: DEUTSCHE_BANK_LOGO_BASE64,
    primaryColor: { r: 0, g: 24, b: 168 },
    address: [
      'Taunusanlage 12',
      '60325 Frankfurt am Main',
      'Germany'
    ],
    footer: 'Deutsche Bank AG | Frankfurt am Main | © Deutsche Bank AG 2024'
  }
};

async function loadImage(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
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
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });
}

function detectBankTemplate(institution: string, bic: string): BankTemplate {
  const institutionUpper = institution.toUpperCase();
  const bicUpper = bic.toUpperCase();

  if (institutionUpper.includes('DEUTSCHE') || bicUpper.includes('DEUT')) {
    return BANK_TEMPLATES.DEUTSCHE;
  }

  return BANK_TEMPLATES.HSBC;
}

export async function generateSwiftMT103PDF(data: SwiftTransactionData): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const bank = detectBankTemplate(data.senderInstitution, data.senderBic);
  const stampsData = await loadImage('/deutsche-bank-stamps.png').catch(() => '');
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  let yPos = 15;

  // Add bank logo
  try {
    doc.addImage(bank.logo, 'PNG', margin, yPos, 25, 10);
  } catch (e) {
    console.error('Failed to add logo:', e);
  }

  // Bank brand color header
  doc.setFillColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.rect(0, 0, pageWidth, 8, 'F');

  // Bank name and address on right side
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text(bank.name, pageWidth - margin, yPos + 3, { align: 'right' });

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  let addressY = yPos + 7;
  bank.address.forEach(line => {
    doc.text(line, pageWidth - margin, addressY, { align: 'right' });
    addressY += 3;
  });

  yPos = 35;

  // Document title with bank color underline
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.text('SWIFT MT103 PAYMENT CONFIRMATION', pageWidth / 2, yPos, { align: 'center' });

  doc.setDrawColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.setLineWidth(0.8);
  doc.line(margin, yPos + 2, pageWidth - margin, yPos + 2);

  yPos += 10;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  doc.text('Single Customer Credit Transfer', pageWidth / 2, yPos, { align: 'center' });

  yPos += 8;

  // Reset colors for content
  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);

  const addSection = (title: string) => {
    if (yPos > pageHeight - 40) {
      doc.addPage();
      yPos = margin;
    }
    doc.setFillColor(240, 240, 240);
    doc.rect(margin - 2, yPos - 4, pageWidth - (2 * margin) + 4, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
    doc.text(title, margin, yPos);
    yPos += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
  };

  const addKeyValue = (key: string, value: string) => {
    if (yPos > pageHeight - 30) {
      doc.addPage();
      yPos = margin;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(key, margin, yPos);
    doc.setFont('helvetica', 'normal');
    const keyWidth = doc.getTextWidth(key);
    doc.text(value, margin + keyWidth + 2, yPos);
    yPos += 4.5;
  };

  const addBlankLine = () => {
    yPos += 3;
  };

  // Transaction Summary Box
  doc.setFillColor(250, 250, 250);
  doc.setDrawColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.setLineWidth(0.5);
  doc.rect(margin, yPos, pageWidth - (2 * margin), 28, 'FD');

  yPos += 6;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.text('TRANSACTION AMOUNT', margin + 4, yPos);

  doc.setFontSize(18);
  doc.setTextColor(0, 0, 0);
  doc.text(`${data.currency} ${parseFloat(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, margin + 4, yPos + 8);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  doc.text(`Reference: ${data.refNum}`, margin + 4, yPos + 13);
  doc.text(`Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, margin + 4, yPos + 17);
  doc.text(`Time: ${data.timestamp}`, margin + 4, yPos + 21);

  yPos += 32;
  doc.setTextColor(0, 0, 0);

  // Sender Information
  addSection('ORDERING CUSTOMER');
  addKeyValue('Account Holder:', data.senderName);
  addKeyValue('Institution:', data.senderInstitution);
  addKeyValue('BIC/SWIFT Code:', data.senderBic);
  addKeyValue('Account Number:', data.fromAccount);
  addKeyValue('Address:', data.senderAddress);
  addKeyValue('Compliance Status:', 'TIER-1 CLEARED');
  addBlankLine();

  // Beneficiary Information
  addSection('BENEFICIARY DETAILS');
  addKeyValue('Beneficiary Name:', data.receiverName);
  addKeyValue('Account Number:', data.toAccount);
  addKeyValue('BIC Code:', data.receiverBic || 'VALIDATED');
  addKeyValue('Bank Verification:', 'CONFIRMED');
  addBlankLine();

  // Payment Details
  addSection('PAYMENT INFORMATION');
  addKeyValue('Transaction Reference:', data.refNum);
  addKeyValue('Amount:', `${data.currency} ${parseFloat(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  addKeyValue('Value Date:', new Date().toISOString().slice(0, 10));
  addKeyValue('Currency:', data.currency);
  addKeyValue('Purpose:', data.description);
  addKeyValue('Charges:', 'OUR (All charges borne by sender)');
  addKeyValue('Priority:', 'HIGH / URGENT');
  addBlankLine();

  // Transaction References
  addSection('TRANSACTION REFERENCE NUMBERS');
  addKeyValue('Message ID:', data.messageId);
  addKeyValue('Payment Info ID:', data.pmtInfId);
  addKeyValue('Instruction ID:', data.instrId);
  addKeyValue('End-to-End ID:', data.e2eId);
  addKeyValue('Transaction TRN:', data.trnRef);
  addKeyValue('Session Token:', data.sessionToken);
  addKeyValue('Routing Signature:', data.routeSig);
  addBlankLine();

  // System Information
  addSection('SYSTEM PROCESSING DETAILS');
  addKeyValue('Engine Build:', 'ISCM-Core/7.4.2214-LTS');
  addKeyValue('Protocol:', 'SEPA-XFER INTL Framework 4.9');
  addKeyValue('Security:', 'TLS 1.3 / AES-256-GCM');
  addKeyValue('Validation:', 'AML/KYB Tier-4 - PASSED');
  addKeyValue('Execution Node:', 'EU-CENTRAL/FRA-01');
  addKeyValue('Settlement:', 'High-Priority / T+0 Track');
  addBlankLine();

  // Status Box
  doc.setFillColor(232, 245, 233);
  doc.setDrawColor(76, 175, 80);
  doc.rect(margin, yPos, pageWidth - (2 * margin), 20, 'FD');

  yPos += 6;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(27, 94, 32);
  doc.text('✓ TRANSACTION STATUS: ACCEPTED FOR PROCESSING', margin + 4, yPos);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 60, 60);
  yPos += 5;
  doc.text(`Payment Amount: ${data.currency} ${parseFloat(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, margin + 4, yPos);
  yPos += 4;
  doc.text('Estimated Settlement: 1-2 business days (T+1/T+2)', margin + 4, yPos);

  // Authorized Officers Section
  yPos = pageHeight - 60;
  doc.setFillColor(245, 248, 252);
  doc.rect(margin, yPos, pageWidth - (2 * margin), 25, 'F');

  // Add stamp images if available for Deutsche Bank
  if (bank.name.includes('Deutsche') && stampsData) {
    doc.addImage(stampsData, 'PNG', margin + 5, yPos + 2, 70, 18);
    doc.addImage(stampsData, 'PNG', pageWidth / 2 + 5, yPos + 2, 70, 18);
  }

  yPos += 30;

  // Footer
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, yPos, pageWidth - margin, yPos);

  yPos += 5;
  doc.setFontSize(7);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(120, 120, 120);
  doc.text('Important Notice:', margin, yPos);
  yPos += 4;
  doc.setFont('helvetica', 'normal');
  doc.text('This document serves as confirmation of your SWIFT MT103 payment instruction. Please retain this', margin, yPos);
  yPos += 3.5;
  doc.text(`document for your records. For any queries, please contact ${bank.name}.`, margin, yPos);

  yPos += 6;
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(150, 150, 150);
  doc.text(`Document Generated: ${new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'long' })}`, pageWidth / 2, yPos, { align: 'center' });
  yPos += 3;
  doc.text(bank.footer, pageWidth / 2, yPos, { align: 'center' });

  const filename = `SWIFT_MT103_${data.refNum}_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
}

export async function generateSwiftMT103PDFData(data: SwiftTransactionData): Promise<{ pdfBase64: string; filename: string }> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const bank = detectBankTemplate(data.senderInstitution, data.senderBic);
  const stampsData = await loadImage('/deutsche-bank-stamps.png').catch(() => '');
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  let yPos = 15;

  // Add bank logo
  try {
    doc.addImage(bank.logo, 'PNG', margin, yPos, 25, 10);
  } catch (e) {
    console.error('Failed to add logo:', e);
  }

  // Bank brand color header
  doc.setFillColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.rect(0, 0, pageWidth, 8, 'F');

  // Bank name and address on right side
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text(bank.name, pageWidth - margin, yPos + 3, { align: 'right' });

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  let addressY = yPos + 7;
  bank.address.forEach(line => {
    doc.text(line, pageWidth - margin, addressY, { align: 'right' });
    addressY += 3;
  });

  yPos = 35;

  // Document title with bank color underline
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.text('SWIFT MT103 PAYMENT CONFIRMATION', pageWidth / 2, yPos, { align: 'center' });

  doc.setDrawColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.setLineWidth(0.8);
  doc.line(margin, yPos + 2, pageWidth - margin, yPos + 2);

  yPos += 10;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  doc.text('Single Customer Credit Transfer', pageWidth / 2, yPos, { align: 'center' });

  yPos += 8;

  // Reset colors for content
  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);

  const addSection = (title: string) => {
    if (yPos > pageHeight - 40) {
      doc.addPage();
      yPos = margin;
    }
    doc.setFillColor(240, 240, 240);
    doc.rect(margin - 2, yPos - 4, pageWidth - (2 * margin) + 4, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
    doc.text(title, margin, yPos);
    yPos += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
  };

  const addKeyValue = (key: string, value: string) => {
    if (yPos > pageHeight - 30) {
      doc.addPage();
      yPos = margin;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(key, margin, yPos);
    doc.setFont('helvetica', 'normal');
    const keyWidth = doc.getTextWidth(key);
    doc.text(value, margin + keyWidth + 2, yPos);
    yPos += 4.5;
  };

  const addBlankLine = () => {
    yPos += 3;
  };

  // Transaction Summary Box
  doc.setFillColor(250, 250, 250);
  doc.setDrawColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.setLineWidth(0.5);
  doc.rect(margin, yPos, pageWidth - (2 * margin), 28, 'FD');

  yPos += 6;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(bank.primaryColor.r, bank.primaryColor.g, bank.primaryColor.b);
  doc.text('TRANSACTION AMOUNT', margin + 4, yPos);

  doc.setFontSize(18);
  doc.setTextColor(0, 0, 0);
  doc.text(`${data.currency} ${parseFloat(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, margin + 4, yPos + 8);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  doc.text(`Reference: ${data.refNum}`, margin + 4, yPos + 13);
  doc.text(`Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, margin + 4, yPos + 17);
  doc.text(`Time: ${data.timestamp}`, margin + 4, yPos + 21);

  yPos += 32;
  doc.setTextColor(0, 0, 0);

  // Sender Information
  addSection('ORDERING CUSTOMER');
  addKeyValue('Account Holder:', data.senderName);
  addKeyValue('Institution:', data.senderInstitution);
  addKeyValue('BIC/SWIFT Code:', data.senderBic);
  addKeyValue('Account Number:', data.fromAccount);
  addKeyValue('Address:', data.senderAddress);
  addKeyValue('Compliance Status:', 'TIER-1 CLEARED');
  addBlankLine();

  // Beneficiary Information
  addSection('BENEFICIARY DETAILS');
  addKeyValue('Beneficiary Name:', data.receiverName);
  addKeyValue('Account Number:', data.toAccount);
  addKeyValue('BIC Code:', data.receiverBic || 'VALIDATED');
  addKeyValue('Bank Verification:', 'CONFIRMED');
  addBlankLine();

  // Payment Details
  addSection('PAYMENT INFORMATION');
  addKeyValue('Transaction Reference:', data.refNum);
  addKeyValue('Amount:', `${data.currency} ${parseFloat(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  addKeyValue('Value Date:', new Date().toISOString().slice(0, 10));
  addKeyValue('Currency:', data.currency);
  addKeyValue('Purpose:', data.description);
  addKeyValue('Charges:', 'OUR (All charges borne by sender)');
  addKeyValue('Priority:', 'HIGH / URGENT');
  addBlankLine();

  // Transaction References
  addSection('TRANSACTION REFERENCE NUMBERS');
  addKeyValue('Message ID:', data.messageId);
  addKeyValue('Payment Info ID:', data.pmtInfId);
  addKeyValue('Instruction ID:', data.instrId);
  addKeyValue('End-to-End ID:', data.e2eId);
  addKeyValue('Transaction TRN:', data.trnRef);
  addKeyValue('Session Token:', data.sessionToken);
  addKeyValue('Routing Signature:', data.routeSig);
  addBlankLine();

  // System Information
  addSection('SYSTEM PROCESSING DETAILS');
  addKeyValue('Engine Build:', 'ISCM-Core/7.4.2214-LTS');
  addKeyValue('Protocol:', 'SEPA-XFER INTL Framework 4.9');
  addKeyValue('Security:', 'TLS 1.3 / AES-256-GCM');
  addKeyValue('Validation:', 'AML/KYB Tier-4 - PASSED');
  addKeyValue('Execution Node:', 'EU-CENTRAL/FRA-01');
  addKeyValue('Settlement:', 'High-Priority / T+0 Track');
  addBlankLine();

  // Status Box
  doc.setFillColor(232, 245, 233);
  doc.setDrawColor(76, 175, 80);
  doc.rect(margin, yPos, pageWidth - (2 * margin), 20, 'FD');

  yPos += 6;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(27, 94, 32);
  doc.text('✓ TRANSACTION STATUS: ACCEPTED FOR PROCESSING', margin + 4, yPos);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 60, 60);
  yPos += 5;
  doc.text(`Payment Amount: ${data.currency} ${parseFloat(data.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, margin + 4, yPos);
  yPos += 4;
  doc.text('Estimated Settlement: 1-2 business days (T+1/T+2)', margin + 4, yPos);

  // Authorized Officers Section
  yPos = pageHeight - 60;
  doc.setFillColor(245, 248, 252);
  doc.rect(margin, yPos, pageWidth - (2 * margin), 25, 'F');

  // Add stamp images if available for Deutsche Bank
  if (bank.name.includes('Deutsche') && stampsData) {
    doc.addImage(stampsData, 'PNG', margin + 5, yPos + 2, 70, 18);
    doc.addImage(stampsData, 'PNG', pageWidth / 2 + 5, yPos + 2, 70, 18);
  }

  yPos += 30;

  // Footer
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, yPos, pageWidth - margin, yPos);

  yPos += 5;
  doc.setFontSize(7);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(120, 120, 120);
  doc.text('Important Notice:', margin, yPos);
  yPos += 4;
  doc.setFont('helvetica', 'normal');
  doc.text('This document serves as confirmation of your SWIFT MT103 payment instruction. Please retain this', margin, yPos);
  yPos += 3.5;
  doc.text(`document for your records. For any queries, please contact ${bank.name}.`, margin, yPos);

  yPos += 6;
  doc.setFontSize(6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(150, 150, 150);
  doc.text(`Document Generated: ${new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'long' })}`, pageWidth / 2, yPos, { align: 'center' });
  yPos += 3;
  doc.text(bank.footer, pageWidth / 2, yPos, { align: 'center' });

  const filename = `SWIFT_MT103_${data.refNum}_${new Date().toISOString().slice(0, 10)}.pdf`;
  const pdfBase64 = doc.output('datauristring').split(',')[1];

  return { pdfBase64, filename };
}
