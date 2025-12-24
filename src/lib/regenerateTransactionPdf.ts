import { supabase } from './supabase';
import { generateTransactionRecordPDF } from './transactionRecordPdfGenerator';

export async function regenerateTransactionPdf(referenceNumber: string) {
  try {
    const { data: txData } = await supabase
      .from('swift_transactions')
      .select(`
        *,
        servers!inner(name, ip_address)
      `)
      .eq('reference_number', referenceNumber)
      .maybeSingle();

    if (!txData) {
      return { success: false, message: 'Transaction not found' };
    }

    const { data: oldDoc } = await supabase
      .from('transaction_documents')
      .select('id')
      .eq('transaction_id', txData.id)
      .maybeSingle();

    if (oldDoc) {
      await supabase
        .from('transaction_documents')
        .delete()
        .eq('id', oldDoc.id);
    }

    const pdfBlob = await generateTransactionRecordPDF(
      txData,
      { name: txData.servers.name, ip_address: txData.servers.ip_address }
    );

    const reader = new FileReader();
    reader.readAsDataURL(pdfBlob);

    await new Promise<void>((resolve, reject) => {
      reader.onloadend = async () => {
        try {
          const base64data = reader.result as string;
          const docNumber = `TR${Date.now().toString().slice(-9)}${Math.floor(Math.random() * 1000)}`;

          await supabase.from('transaction_documents').insert({
            transaction_id: txData.id,
            document_type: 'transaction_record',
            document_number: docNumber,
            pdf_data: base64data,
            generated_by: txData.user_id,
            server_id: txData.server_id,
            metadata: {
              reference_number: txData.reference_number,
              amount: txData.amount,
              currency: txData.currency,
              status: txData.status
            }
          });
          resolve();
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
    });

    return {
      success: true,
      message: `PDF regenerated successfully for ${referenceNumber}`,
      docNumber: `TR${Date.now().toString().slice(-9)}${Math.floor(Math.random() * 1000)}`
    };
  } catch (err) {
    console.error('Error regenerating PDF:', err);
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Unknown error'
    };
  }
}
