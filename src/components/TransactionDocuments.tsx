import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { FileText, Download, Calendar, DollarSign, QrCode, RefreshCw, RotateCw, Trash2 } from 'lucide-react';
import QRScanner from './QRScanner';
import { generateMissingPdfs } from '../lib/generateMissingPdfs';
import { regenerateTransactionPdf } from '../lib/regenerateTransactionPdf';

interface TransactionDocument {
  id: string;
  transaction_id: string;
  document_type: string;
  document_number: string;
  pdf_data: string;
  generated_at: string;
  metadata: {
    reference_number: string;
    amount: string;
    currency: string;
    approved_by: string;
  };
  swift_transactions: {
    reference_number: string;
    receiver_name: string;
    amount: string;
    currency: string;
    status: string;
  };
}

export function TransactionDocuments() {
  const [documents, setDocuments] = useState<TransactionDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [showScanner, setShowScanner] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateMessage, setGenerateMessage] = useState('');
  const [regenerating, setRegenerating] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('transaction_documents')
        .select(`
          *,
          swift_transactions!inner(
            reference_number,
            receiver_name,
            amount,
            currency,
            status
          )
        `)
        .order('generated_at', { ascending: false });

      if (error) throw error;
      setDocuments(data || []);
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const downloadDocument = (doc: TransactionDocument) => {
    const link = document.createElement('a');
    link.href = doc.pdf_data;
    link.download = `${doc.document_type}_${doc.document_number}.pdf`;
    link.click();
  };

  const handleGenerateAll = async () => {
    setGenerating(true);
    setGenerateMessage('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: servers } = await supabase
        .from('servers')
        .select('id')
        .eq('user_id', user.id)
        .limit(1)
        .maybeSingle();

      if (!servers) {
        setGenerateMessage('No servers found');
        setGenerating(false);
        return;
      }

      const result = await generateMissingPdfs(user.id, servers.id);

      if (result.success) {
        setGenerateMessage(`Generated ${result.generatedCount} new PDFs for ${result.totalTransactions} transactions`);
        setTimeout(() => {
          fetchDocuments();
        }, 1000);
      } else {
        setGenerateMessage(`Error: ${result.message}`);
      }
    } catch (err) {
      setGenerateMessage(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleRegeneratePdf = async (referenceNumber: string) => {
    setRegenerating(referenceNumber);
    setGenerateMessage('');
    try {
      const result = await regenerateTransactionPdf(referenceNumber);
      if (result.success) {
        setGenerateMessage(`PDF regenerated successfully for ${referenceNumber}`);
        setTimeout(() => {
          fetchDocuments();
        }, 1000);
      } else {
        setGenerateMessage(`Error: ${result.message}`);
      }
    } catch (err) {
      setGenerateMessage(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setRegenerating(null);
    }
  };

  const handleDeleteDocument = async (documentId: string, referenceNumber: string) => {
    if (!confirm(`Are you sure you want to delete this document?\nReference: ${referenceNumber}`)) {
      return;
    }

    setDeleting(documentId);
    setGenerateMessage('');
    try {
      const { error } = await supabase
        .from('transaction_documents')
        .delete()
        .eq('id', documentId);

      if (error) throw error;

      setGenerateMessage(`Document deleted successfully for ${referenceNumber}`);
      fetchDocuments();
    } catch (err) {
      setGenerateMessage(`Error: ${err instanceof Error ? err.message : 'Failed to delete document'}`);
    } finally {
      setDeleting(null);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 mt-4">Loading documents...</p>
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="text-center py-12">
        <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
        <p className="text-slate-400">No transaction documents found</p>
        <p className="text-slate-500 text-sm mt-2">Documents are generated when transactions are approved</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={handleGenerateAll}
          disabled={generating}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:opacity-50 text-white px-6 py-3 rounded-lg flex items-center gap-2 transition-all shadow-lg"
        >
          <RefreshCw size={20} className={generating ? 'animate-spin' : ''} />
          {generating ? 'Generating...' : 'Generate All PDFs'}
        </button>

        <button
          onClick={() => setShowScanner(true)}
          className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white px-6 py-3 rounded-lg flex items-center gap-2 transition-all shadow-lg hover:shadow-emerald-500/30"
        >
          <QrCode size={20} />
          Scan QR Code
        </button>
      </div>

      {generateMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500 text-emerald-400 px-4 py-3 rounded-lg">
          {generateMessage}
        </div>
      )}

      <QRScanner isOpen={showScanner} onClose={() => setShowScanner(false)} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="bg-slate-900/50 border border-slate-700 rounded-lg p-5 hover:border-emerald-500/50 transition-all hover:shadow-lg hover:shadow-emerald-500/10"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="bg-emerald-500/10 p-3 rounded-lg">
                <FileText className="w-6 h-6 text-emerald-400" />
              </div>
              <span className="text-xs font-mono text-slate-500">
                {doc.document_number}
              </span>
            </div>

            <h3 className="text-white font-semibold mb-2">
              {doc.document_type === 'debit_note' ? 'Debit Note' :
               doc.document_type === 'transaction_record' ? 'Transaction Record' : 'Document'}
            </h3>

            <div className="space-y-2 mb-4">
              <div className="flex items-center gap-2 text-sm">
                <DollarSign className="w-4 h-4 text-slate-500" />
                <span className="text-slate-300">
                  {doc.swift_transactions.currency} {parseFloat(doc.swift_transactions.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <Calendar className="w-4 h-4 text-slate-500" />
                <span className="text-slate-400">
                  {new Date(doc.generated_at).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                  })}
                </span>
              </div>

              <div className="text-sm">
                <p className="text-slate-500">Reference</p>
                <p className="text-slate-300 font-mono text-xs">
                  {doc.swift_transactions.reference_number}
                </p>
              </div>

              <div className="text-sm">
                <p className="text-slate-500">Beneficiary</p>
                <p className="text-slate-300 text-xs">
                  {doc.swift_transactions.receiver_name}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => downloadDocument(doc)}
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-medium py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => handleRegeneratePdf(doc.swift_transactions.reference_number)}
                  disabled={regenerating === doc.swift_transactions.reference_number}
                  className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCw className={`w-4 h-4 ${regenerating === doc.swift_transactions.reference_number ? 'animate-spin' : ''}`} />
                  Regenerate
                </button>
                <button
                  onClick={() => handleDeleteDocument(doc.id, doc.swift_transactions.reference_number)}
                  disabled={deleting === doc.id}
                  className="flex-1 bg-red-500 hover:bg-red-600 disabled:bg-red-700 disabled:opacity-50 text-white font-medium py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
