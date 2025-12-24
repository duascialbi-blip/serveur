import { supabase } from './supabase';
import { generateTransactionRecordPDF } from './transactionRecordPdfGenerator';

export async function generateMissingPdfs(userId: string, serverId: string) {
  try {
    const { data: allTxs } = await supabase
      .from('swift_transactions')
      .select('*')
      .eq('user_id', userId)
      .eq('server_id', serverId)
      .order('created_at', { ascending: false });

    if (!allTxs || allTxs.length === 0) {
      return { success: false, message: 'No transactions found' };
    }

    const { data: serverData } = await supabase
      .from('servers')
      .select('name, ip_address')
      .eq('id', serverId)
      .maybeSingle();

    if (!serverData) {
      return { success: false, message: 'Server not found' };
    }

    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    let generatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (const tx of allTxs) {
      try {
        const { data: existingDoc } = await supabase
          .from('transaction_documents')
          .select('id')
          .eq('transaction_id', tx.id)
          .maybeSingle();

        if (existingDoc) {
          skippedCount++;
          continue;
        }

        const pdfBlob = await generateTransactionRecordPDF(
          tx,
          { name: serverData.name, ip_address: serverData.ip_address },
          profileData || undefined
        );

        const reader = new FileReader();
        reader.readAsDataURL(pdfBlob);

        await new Promise<void>((resolve, reject) => {
          reader.onloadend = async () => {
            try {
              const base64data = reader.result as string;
              const docNumber = `TR${Date.now().toString().slice(-9)}${Math.floor(Math.random() * 1000)}`;

              await supabase.from('transaction_documents').insert({
                transaction_id: tx.id,
                document_type: 'transaction_record',
                document_number: docNumber,
                pdf_data: base64data,
                generated_by: userId,
                server_id: serverId,
                metadata: {
                  reference_number: tx.reference_number,
                  amount: tx.amount,
                  currency: tx.currency,
                  status: tx.status
                }
              });
              resolve();
            } catch (err) {
              reject(err);
            }
          };
          reader.onerror = reject;
        });

        generatedCount++;
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (pdfError) {
        console.error(`PDF generation error for ${tx.reference_number}:`, pdfError);
        errorCount++;
      }
    }

    return {
      success: true,
      message: `Generated ${generatedCount} PDFs, skipped ${skippedCount}, errors: ${errorCount}`,
      generatedCount,
      skippedCount,
      errorCount,
      totalTransactions: allTxs.length
    };
  } catch (err) {
    console.error('Error generating missing PDFs:', err);
    return { success: false, message: err instanceof Error ? err.message : 'Unknown error' };
  }
}
