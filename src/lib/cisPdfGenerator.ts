import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';

interface Profile {
  full_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  postal_code: string;
  company_name: string;
  tax_id: string;
  passport_number: string;
  passport_country: string;
  passport_issue_date: string;
  passport_expiry_date: string;
  passport_place_of_birth: string;
  passport_image_url: string;
  address_australia: string;
  city_australia: string;
  postal_code_australia: string;
  address_germany: string;
  city_germany: string;
  postal_code_germany: string;
  company_germany: string;
  company_germany_registration: string;
}

interface BankAccount {
  account_holder: string;
  account_number: string;
  bic_swift: string;
  bank_name: string;
  bank_address: string;
  iban_germany?: string;
}

export async function generateCISPDF(profile: Profile, bankAccount: BankAccount): Promise<Blob> {
  const pdf = new jsPDF({
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 20;

  // Deutsche Bank blue color scheme
  const dbBlue = { r: 0, g: 82, b: 147 }; // #005293
  const dbLightBlue = { r: 0, g: 145, b: 218 }; // #0091DA
  const dbGray = { r: 240, g: 242, b: 245 }; // #F0F2F5

  // Draw Deutsche Bank logo (simplified blue square with white stripes)
  pdf.setFillColor(dbBlue.r, dbBlue.g, dbBlue.b);
  pdf.rect(margin, 10, 20, 20, 'F');

  // Add white diagonal stripes to logo
  pdf.setDrawColor(255, 255, 255);
  pdf.setLineWidth(1.5);
  for (let i = 0; i < 4; i++) {
    const offset = i * 6;
    pdf.line(margin + offset, 30, margin + offset + 10, 10);
  }

  // Bank name and address in top right
  pdf.setFontSize(10);
  pdf.setTextColor(60, 60, 60);
  pdf.setFont('helvetica', 'bold');
  pdf.text('Deutsche Bank AG', pageWidth - margin, 12, { align: 'right' });
  pdf.setFontSize(8);
  pdf.setFont('helvetica', 'normal');
  pdf.text('Taunusanlage 12', pageWidth - margin, 17, { align: 'right' });
  pdf.text('60325 Frankfurt am Main', pageWidth - margin, 21, { align: 'right' });
  pdf.text('Germany', pageWidth - margin, 25, { align: 'right' });

  // Main title section with blue background
  const titleY = 40;
  pdf.setFillColor(dbBlue.r, dbBlue.g, dbBlue.b);
  pdf.rect(margin, titleY, pageWidth - 2 * margin, 12, 'F');

  pdf.setFontSize(18);
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.text('CUSTOMER INFORMATION SHEET', pageWidth / 2, titleY + 8, { align: 'center' });

  // Subtitle with light background
  const subtitleY = titleY + 12;
  pdf.setFillColor(dbGray.r, dbGray.g, dbGray.b);
  pdf.rect(margin, subtitleY, pageWidth - 2 * margin, 8, 'F');

  const currentDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
  const currentTime = new Date().toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });

  pdf.setFontSize(8);
  pdf.setTextColor(80, 80, 80);
  pdf.setFont('helvetica', 'normal');
  pdf.text('Single Customer Credit Profile', margin + 5, subtitleY + 6);
  pdf.text(`Generated: ${currentDate} at ${currentTime}`, pageWidth - margin - 5, subtitleY + 6, { align: 'right' });

  let yPos = subtitleY + 20;

  // Helper function for section headers
  const addSectionHeader = (title: string) => {
    pdf.setFillColor(dbGray.r, dbGray.g, dbGray.b);
    pdf.rect(margin, yPos, pageWidth - 2 * margin, 10, 'F');

    pdf.setDrawColor(dbBlue.r, dbBlue.g, dbBlue.b);
    pdf.setLineWidth(0.5);
    pdf.line(margin, yPos, margin, yPos + 10);
    pdf.line(margin, yPos, pageWidth - margin, yPos);
    pdf.line(pageWidth - margin, yPos, pageWidth - margin, yPos + 10);
    pdf.line(margin, yPos + 10, pageWidth - margin, yPos + 10);

    pdf.setFontSize(11);
    pdf.setTextColor(dbBlue.r, dbBlue.g, dbBlue.b);
    pdf.setFont('helvetica', 'bold');
    pdf.text(title, margin + 3, yPos + 6.5);
    yPos += 14;
  };

  addSectionHeader('PERSONAL INFORMATION');

  pdf.setFontSize(9);
  pdf.setTextColor(0, 0, 0);

  const personalInfo = [
    { label: 'Full Name:', value: profile.full_name || 'N/A' },
    { label: 'Company Name:', value: profile.company_name || 'N/A' },
    { label: 'Email Address:', value: profile.email || 'N/A' },
    { label: 'Phone Number:', value: profile.phone || 'N/A' },
    { label: 'Tax ID / VAT:', value: profile.tax_id || 'N/A' },
  ];

  personalInfo.forEach(item => {
    pdf.setFont('helvetica', 'bold');
    pdf.text(item.label, margin + 5, yPos);
    pdf.setFont('helvetica', 'normal');
    pdf.text(item.value, margin + 45, yPos);
    yPos += 7;
  });

  yPos += 8;

  if (profile.passport_number) {
    addSectionHeader('PASSPORT INFORMATION');

    pdf.setFontSize(9);
    pdf.setTextColor(0, 0, 0);

    const passportInfo = [
      { label: 'Passport Number:', value: profile.passport_number },
      { label: 'Country:', value: profile.passport_country || 'N/A' },
      { label: 'Place of Birth:', value: profile.passport_place_of_birth || 'N/A' },
      { label: 'Issue Date:', value: profile.passport_issue_date || 'N/A' },
      { label: 'Expiry Date:', value: profile.passport_expiry_date || 'N/A' },
    ];

    passportInfo.forEach(item => {
      pdf.setFont('helvetica', 'bold');
      pdf.text(item.label, margin + 5, yPos);
      pdf.setFont('helvetica', 'normal');
      pdf.text(item.value, margin + 45, yPos);
      yPos += 7;
    });

    yPos += 8;
  }

  addSectionHeader('PRIMARY ADDRESS');

  pdf.setFontSize(9);
  pdf.setTextColor(0, 0, 0);

  const addressInfo = [
    { label: 'Street Address:', value: profile.address || 'N/A' },
    { label: 'City:', value: profile.city || 'N/A' },
    { label: 'Postal Code:', value: profile.postal_code || 'N/A' },
    { label: 'Country:', value: profile.country || 'N/A' },
  ];

  addressInfo.forEach(item => {
    pdf.setFont('helvetica', 'bold');
    pdf.text(item.label, margin + 5, yPos);
    pdf.setFont('helvetica', 'normal');
    pdf.text(item.value, margin + 45, yPos);
    yPos += 7;
  });

  yPos += 8;

  if (profile.address_australia) {
    addSectionHeader('AUSTRALIA ADDRESS');

    pdf.setFontSize(9);
    pdf.setTextColor(0, 0, 0);

    const australiaInfo = [
      { label: 'Street Address:', value: profile.address_australia },
      { label: 'City:', value: profile.city_australia || 'N/A' },
      { label: 'Postal Code:', value: profile.postal_code_australia || 'N/A' },
      { label: 'Country:', value: 'Australia' },
    ];

    australiaInfo.forEach(item => {
      pdf.setFont('helvetica', 'bold');
      pdf.text(item.label, margin + 5, yPos);
      pdf.setFont('helvetica', 'normal');
      pdf.text(item.value, margin + 45, yPos);
      yPos += 7;
    });

    yPos += 8;
  }

  if (profile.address_germany) {
    addSectionHeader('GERMANY ADDRESS & COMPANY');

    pdf.setFontSize(9);
    pdf.setTextColor(0, 0, 0);

    const germanyInfo = [
      { label: 'Street Address:', value: profile.address_germany },
      { label: 'City:', value: profile.city_germany || 'N/A' },
      { label: 'Postal Code:', value: profile.postal_code_germany || 'N/A' },
      { label: 'Country:', value: 'Germany' },
      { label: 'Company Name:', value: profile.company_germany || 'N/A' },
      { label: 'Company Reg:', value: profile.company_germany_registration || 'N/A' },
    ];

    germanyInfo.forEach(item => {
      pdf.setFont('helvetica', 'bold');
      pdf.text(item.label, margin + 5, yPos);
      pdf.setFont('helvetica', 'normal');
      pdf.text(item.value, margin + 45, yPos);
      yPos += 7;
    });

    yPos += 8;
  }

  if (yPos > pageHeight - 100) {
    pdf.addPage();
    yPos = 30;
  }

  addSectionHeader('BANKING INFORMATION');

  pdf.setFontSize(9);
  pdf.setTextColor(0, 0, 0);

  const bankInfo = [
    { label: 'Account Holder:', value: bankAccount.account_holder },
    { label: 'Account Number:', value: bankAccount.account_number },
    { label: 'BIC/SWIFT Code:', value: bankAccount.bic_swift },
    { label: 'Bank Name:', value: bankAccount.bank_name },
    { label: 'Bank Address:', value: bankAccount.bank_address },
  ];

  if (bankAccount.iban_germany) {
    bankInfo.push({ label: 'IBAN (Germany):', value: bankAccount.iban_germany });
  }

  bankInfo.forEach(item => {
    pdf.setFont('helvetica', 'bold');
    pdf.text(item.label, margin + 5, yPos);
    pdf.setFont('helvetica', 'normal');
    const textWidth = pdf.getTextWidth(item.value);
    if (textWidth > 120) {
      const lines = pdf.splitTextToSize(item.value, 120);
      pdf.text(lines, margin + 45, yPos);
      yPos += (lines.length * 7);
    } else {
      pdf.text(item.value, margin + 45, yPos);
      yPos += 7;
    }
  });

  yPos += 10;

  try {
    const canvas = document.createElement('canvas');
    JsBarcode(canvas, bankAccount.account_number.replace(/\s/g, ''), {
      format: 'CODE128',
      width: 2,
      height: 40,
      displayValue: true,
      fontSize: 12,
      margin: 5,
    });
    const barcodeDataUrl = canvas.toDataURL('image/png');

    const barcodeWidth = 80;
    const barcodeHeight = 20;
    const barcodeX = pageWidth / 2 - barcodeWidth / 2;

    pdf.addImage(barcodeDataUrl, 'PNG', barcodeX, yPos, barcodeWidth, barcodeHeight);
    yPos += barcodeHeight + 3;

    pdf.setFontSize(7);
    pdf.setTextColor(100, 100, 100);
    pdf.setFont('helvetica', 'italic');
    pdf.text('Account Number Barcode', pageWidth / 2, yPos, { align: 'center' });
  } catch (error) {
    console.error('Error generating barcode:', error);
  }

  yPos += 15;

  // Add customer status box
  pdf.setFillColor(240, 252, 240);
  pdf.setDrawColor(40, 167, 69);
  pdf.setLineWidth(0.5);
  pdf.rect(margin, yPos, pageWidth - 2 * margin, 12, 'FD');

  pdf.setFontSize(9);
  pdf.setTextColor(40, 167, 69);
  pdf.setFont('helvetica', 'bold');
  pdf.text('CUSTOMER STATUS: VERIFIED & APPROVED', margin + 3, yPos + 5);

  pdf.setFontSize(8);
  pdf.setFont('helvetica', 'normal');
  pdf.text('This customer information has been verified and approved for banking services', margin + 3, yPos + 9);

  yPos += 18;

  const qrData = JSON.stringify({
    name: profile.full_name,
    company: profile.company_name,
    email: profile.email,
    passport: profile.passport_number,
    account: bankAccount.account_number,
    bic: bankAccount.bic_swift,
    bank: bankAccount.bank_name,
    timestamp: new Date().toISOString(),
  });

  try {
    const qrCodeDataUrl = await QRCode.toDataURL(qrData, {
      width: 500,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });

    const qrSize = 40;
    const qrX = pageWidth / 2 - qrSize / 2;

    pdf.setFillColor(255, 255, 255);
    pdf.rect(qrX - 2, yPos - 2, qrSize + 4, qrSize + 4, 'F');

    pdf.addImage(qrCodeDataUrl, 'PNG', qrX, yPos, qrSize, qrSize);

    yPos += qrSize + 5;

    pdf.setFontSize(8);
    pdf.setTextColor(100, 100, 100);
    pdf.setFont('helvetica', 'italic');
    pdf.text('Scan to verify customer information', pageWidth / 2, yPos, { align: 'center' });
  } catch (error) {
    console.error('Error generating QR code:', error);
  }

  if (profile.passport_image_url) {
    try {
      if (yPos > pageHeight - 150) {
        pdf.addPage();

        pdf.setFillColor(dbBlue.r, dbBlue.g, dbBlue.b);
        pdf.rect(margin, 10, 20, 20, 'F');

        pdf.setDrawColor(255, 255, 255);
        pdf.setLineWidth(1.5);
        for (let i = 0; i < 4; i++) {
          const offset = i * 6;
          pdf.line(margin + offset, 30, margin + offset + 10, 10);
        }

        pdf.setFontSize(10);
        pdf.setTextColor(60, 60, 60);
        pdf.setFont('helvetica', 'bold');
        pdf.text('Deutsche Bank AG', pageWidth - margin, 12, { align: 'right' });
        pdf.setFontSize(8);
        pdf.setFont('helvetica', 'normal');
        pdf.text('Taunusanlage 12', pageWidth - margin, 17, { align: 'right' });
        pdf.text('60325 Frankfurt am Main', pageWidth - margin, 21, { align: 'right' });
        pdf.text('Germany', pageWidth - margin, 25, { align: 'right' });

        yPos = 40;
      } else {
        yPos += 15;
      }

      addSectionHeader('PASSPORT COPY');
      yPos += 5;

      const response = await fetch(profile.passport_image_url);
      const blob = await response.blob();
      const reader = new FileReader();

      await new Promise<void>((resolve, reject) => {
        reader.onloadend = () => {
          try {
            const base64data = reader.result as string;

            const img = new Image();
            img.onload = () => {
              const maxWidth = pageWidth - 2 * margin;
              const maxHeight = pageHeight - yPos - 40;

              let imgWidth = maxWidth;
              let imgHeight = (img.height / img.width) * maxWidth;

              if (imgHeight > maxHeight) {
                imgHeight = maxHeight;
                imgWidth = (img.width / img.height) * maxHeight;
              }

              const xOffset = margin + (maxWidth - imgWidth) / 2;

              pdf.setDrawColor(dbBlue.r, dbBlue.g, dbBlue.b);
              pdf.setLineWidth(0.5);
              pdf.rect(xOffset - 2, yPos - 2, imgWidth + 4, imgHeight + 4, 'S');

              pdf.addImage(base64data, 'JPEG', xOffset, yPos, imgWidth, imgHeight);

              const captionY = yPos + imgHeight + 8;
              pdf.setFontSize(8);
              pdf.setTextColor(100, 100, 100);
              pdf.setFont('helvetica', 'italic');
              pdf.text('Passport document provided for identity verification purposes', pageWidth / 2, captionY, { align: 'center' });

              resolve();
            };
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = base64data;
          } catch (error) {
            reject(error);
          }
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(blob);
      });

    } catch (error) {
      console.error('Error adding passport image:', error);
      console.error('Passport image URL:', profile.passport_image_url);

      pdf.setFontSize(9);
      pdf.setTextColor(200, 50, 50);
      pdf.setFont('helvetica', 'italic');
      pdf.text('Unable to load passport image', pageWidth / 2, yPos + 20, { align: 'center' });
    }
  }

  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);

    const footerY = pageHeight - 20;

    pdf.setDrawColor(dbBlue.r, dbBlue.g, dbBlue.b);
    pdf.setLineWidth(0.3);
    pdf.line(margin, footerY, pageWidth - margin, footerY);

    pdf.setFontSize(7);
    pdf.setTextColor(60, 60, 60);
    pdf.setFont('helvetica', 'normal');
    const timestamp = new Date().toLocaleString('en-GB', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });

    pdf.text(`Document Generated: ${timestamp}`, margin, footerY + 5);
    pdf.text(`Page ${i} of ${totalPages}`, pageWidth / 2, footerY + 5, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.text('Deutsche Bank AG | Frankfurt am Main | © Deutsche Bank AG 2024', pageWidth - margin, footerY + 5, { align: 'right' });

    pdf.setFontSize(6);
    pdf.setTextColor(120, 120, 120);
    pdf.text(`Document ID: CIS-${Date.now()}`, pageWidth / 2, footerY + 9, { align: 'center' });
  }

  return pdf.output('blob');
}
