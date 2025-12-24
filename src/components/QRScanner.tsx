import { useState } from 'react';
import { X, QrCode, ScanLine } from 'lucide-react';

interface QRScannerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function QRScanner({ isOpen, onClose }: QRScannerProps) {
  const [qrInput, setQrInput] = useState('');
  const [txData, setTxData] = useState<any>(null);
  const [error, setError] = useState('');

  const handleScan = () => {
    try {
      const data = JSON.parse(qrInput);
      setTxData(data);
      setError('');
    } catch (err) {
      setError('Invalid QR code data. Please paste valid JSON from transaction QR code.');
      setTxData(null);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'medium'
    });
  };

  const formatAmount = (amount: string, currency: string) => {
    return `${currency} ${parseFloat(amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return { text: '✓ APPROVED', color: 'text-green-400' };
      case 'PENDING':
        return { text: '⏳ PENDING', color: 'text-yellow-400' };
      case 'BLOCKED':
        return { text: '✗ BLOCKED', color: 'text-red-400' };
      case 'REFUNDED':
        return { text: '↩ REFUNDED', color: 'text-blue-400' };
      case 'COMPLETED':
        return { text: '✓ COMPLETED', color: 'text-green-400' };
      default:
        return { text: status, color: 'text-gray-400' };
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-black border-2 border-green-500 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl">
        <div className="bg-gradient-to-r from-green-900 to-blue-900 p-4 flex justify-between items-center border-b border-green-500">
          <div className="flex items-center gap-3">
            <QrCode className="text-green-400" size={24} />
            <h2 className="text-xl font-bold text-green-400 font-mono">QR CODE SCANNER</h2>
          </div>
          <button
            onClick={onClose}
            className="text-green-400 hover:text-green-300 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
          {!txData ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-green-400 mb-4">
                <ScanLine size={20} />
                <span className="font-mono text-sm">PASTE QR CODE DATA BELOW</span>
              </div>

              <textarea
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Paste QR code JSON data here..."
                className="w-full h-40 bg-gray-900 border border-green-500 text-green-400 font-mono p-4 rounded focus:outline-none focus:border-green-400 resize-none"
              />

              {error && (
                <div className="text-red-400 font-mono text-sm border border-red-500 p-3 rounded bg-red-900/20">
                  {error}
                </div>
              )}

              <button
                onClick={handleScan}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-mono py-3 rounded transition-colors"
              >
                DECODE QR CODE
              </button>
            </div>
          ) : (
            <div className="space-y-2 font-mono text-sm">
              <div className="border-2 border-green-500 bg-gray-900 p-4">
                <div className="text-green-400 text-center text-lg mb-4 border-b border-green-500 pb-2">
                  ═══════════════════════════════════════════════════════
                </div>
                <div className="text-green-400 text-center text-xl font-bold mb-2">
                  TRANSACTION VERIFICATION SYSTEM
                </div>
                <div className="text-green-400 text-center text-lg mb-4 border-b border-green-500 pb-2">
                  ═══════════════════════════════════════════════════════
                </div>

                <div className="space-y-1 text-green-400">
                  <div className="border-b border-green-700 pb-2 mb-2">
                    <div className="text-yellow-400 font-bold">TRANSACTION IDENTIFIERS</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>Reference Number............:</div>
                    <div className="text-white font-bold">{txData.ref}</div>
                    <div>TRN Reference..............:</div>
                    <div className="text-white">{txData.trn}</div>
                    <div>Message Type...............:</div>
                    <div className="text-white">{txData.type}</div>
                  </div>
                </div>

                <div className="space-y-1 text-green-400 mt-4">
                  <div className="border-b border-green-700 pb-2 mb-2">
                    <div className="text-yellow-400 font-bold">FINANCIAL DETAILS</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>Transaction Amount.........:</div>
                    <div className="text-white font-bold">{formatAmount(txData.amount, txData.currency)}</div>
                    <div>Currency Code..............:</div>
                    <div className="text-white">{txData.currency}</div>
                  </div>
                </div>

                <div className="space-y-1 text-green-400 mt-4">
                  <div className="border-b border-green-700 pb-2 mb-2">
                    <div className="text-yellow-400 font-bold">ACCOUNT INFORMATION</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>Sender Account.............:</div>
                    <div className="text-white">{txData.from}</div>
                    <div>Receiver Account...........:</div>
                    <div className="text-white">{txData.to}</div>
                    <div>Beneficiary Name...........:</div>
                    <div className="text-white">{txData.beneficiary}</div>
                    <div>Beneficiary Bank...........:</div>
                    <div className="text-white">{txData.bank || 'N/A'}</div>
                    <div>SWIFT/BIC Code.............:</div>
                    <div className="text-white">{txData.swift || 'N/A'}</div>
                  </div>
                </div>

                <div className="space-y-1 text-green-400 mt-4">
                  <div className="border-b border-green-700 pb-2 mb-2">
                    <div className="text-yellow-400 font-bold">STATUS & TIMELINE</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>Current Status.............:</div>
                    <div className={`font-bold ${getStatusDisplay(txData.status).color}`}>
                      {getStatusDisplay(txData.status).text}
                    </div>
                    <div>Created....................:</div>
                    <div className="text-white">{formatDate(txData.created)}</div>
                    {txData.approved && (
                      <>
                        <div>Approved...................:</div>
                        <div className="text-green-300">{formatDate(txData.approved)}</div>
                      </>
                    )}
                    {txData.blocked && (
                      <>
                        <div>Blocked....................:</div>
                        <div className="text-red-300">{formatDate(txData.blocked)}</div>
                      </>
                    )}
                    {txData.refunded && (
                      <>
                        <div>Refunded...................:</div>
                        <div className="text-blue-300">{formatDate(txData.refunded)}</div>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-1 text-green-400 mt-4">
                  <div className="border-b border-green-700 pb-2 mb-2">
                    <div className="text-yellow-400 font-bold">DESCRIPTION</div>
                  </div>
                  <div className="text-white">{txData.desc}</div>
                </div>

                <div className="space-y-1 text-green-400 mt-4">
                  <div className="border-b border-green-700 pb-2 mb-2">
                    <div className="text-yellow-400 font-bold">SERVER INFORMATION</div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>Server Name................:</div>
                    <div className="text-white">{txData.server}</div>
                    <div>Server IP..................:</div>
                    <div className="text-white">{txData.ip}</div>
                  </div>
                </div>

                <div className="text-green-400 text-center text-lg mt-4 border-t border-green-500 pt-4">
                  ═══════════════════════════════════════════════════════
                </div>
                <div className="text-green-400 text-center text-xs mt-2">
                  VERIFIED TRANSACTION DATA FROM QR CODE
                </div>
              </div>

              <button
                onClick={() => {
                  setTxData(null);
                  setQrInput('');
                }}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-mono py-3 rounded transition-colors mt-4"
              >
                SCAN ANOTHER QR CODE
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
