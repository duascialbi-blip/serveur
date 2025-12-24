import React, { useState, useEffect, useRef } from 'react';
import { X, Terminal, Lock, User } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { generateSwiftMT103PDF, generateSwiftMT103PDFData } from '../lib/pdfGenerator';
import { processTransfer, getServerBalance } from './TransactionProcessor';
import { generateDebitNotePDF } from '../lib/debitNotePdfGenerator';
import { generateTransactionRecordPDF } from '../lib/transactionRecordPdfGenerator';

interface TerminalModalProps {
  isOpen: boolean;
  onClose: () => void;
  server: {
    id: string;
    name: string;
    ip_address: string;
    port: number;
  };
  credential: {
    id: string;
    username: string;
    auth_type: string;
  } | null;
}

export function TerminalModal({ isOpen, onClose, server, credential }: TerminalModalProps) {
  const [output, setOutput] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authFailed, setAuthFailed] = useState(false);
  const [currentDir, setCurrentDir] = useState('~');
  const [swiftStep, setSwiftStep] = useState<number>(0);
  const [swiftData, setSwiftData] = useState<{
    fromAccount?: string;
    toAccount?: string;
    messageType?: string;
    amount?: string;
    currency?: string;
    description?: string;
    beneficiaryName?: string;
  }>({});
  const [serverBalance, setServerBalance] = useState<number>(0);
  const [serverCurrency, setServerCurrency] = useState<string>('EUR');
  const [isProcessing, setIsProcessing] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const terminalRef = useRef<HTMLDivElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Mock file system structure for demonstration
  const mockFileSystem: Record<string, string[]> = {
    '~': ['documents', 'downloads', 'scripts', '.config', 'data'],
    '~/documents': ['report.pdf', 'notes.txt', 'presentation.pptx'],
    '~/downloads': ['archive.zip', 'dataset.csv'],
    '~/scripts': ['backup.sh', 'monitor.py', 'deploy.js'],
    '~/data': ['transactions.db', 'logs', 'config.json'],
    '~/data/logs': ['access.log', 'error.log', 'audit.log'],
  };

  const getBankFromIBAN = (iban: string): string => {
    const countryCode = iban.substring(0, 2).toUpperCase();
    const bankCode = iban.substring(4, 8);

    const bankMappings: Record<string, Record<string, string>> = {
      'DE': {
        '3704': 'Deutsche Bank AG',
        '5007': 'Commerzbank AG',
        '2004': 'BayernLB',
        '3705': 'Dresdner Bank AG',
        '1005': 'DZ Bank AG',
        '6005': 'Baden-Württembergische Bank',
        'default': 'German Commercial Bank'
      },
      'FR': {
        '2004': 'BNP Paribas',
        '3000': 'Société Générale',
        '1027': 'Crédit Agricole',
        'default': 'French Banking Corporation'
      },
      'IT': {
        '0300': 'UniCredit',
        '0200': 'Intesa Sanpaolo',
        'default': 'Italian Financial Institution'
      },
      'ES': {
        '2100': 'Banco Santander',
        '0049': 'Banco Bilbao Vizcaya Argentaria',
        'default': 'Spanish Banking Group'
      },
      'NL': {
        'ABNA': 'ABN AMRO Bank',
        'INGB': 'ING Bank',
        'RABO': 'Rabobank',
        'default': 'Netherlands Banking Institution'
      },
      'CH': {
        '0023': 'UBS Switzerland AG',
        '0076': 'Credit Suisse',
        'default': 'Swiss Banking Corporation'
      },
      'US': {
        '3320': 'Bank of America',
        '2600': 'JPMorgan Chase',
        '0210': 'Citibank',
        'default': 'American Financial Institution'
      },
      'GB': {
        '2004': 'Lloyds Bank',
        '4002': 'NatWest',
        'default': 'UK Banking Corporation'
      }
    };

    const countryBanks = bankMappings[countryCode];
    if (countryBanks) {
      return countryBanks[bankCode] || countryBanks['default'];
    }

    return `International Bank (${countryCode})`;
  };

  useEffect(() => {
    if (isOpen && !isConnected && !isAuthenticating) {
      initiateConnection();
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      const fetchProfile = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();
          if (data) {
            setUserProfile(data);
          }
        }
      };
      fetchProfile();
    }
  }, [isOpen]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setOutput([]);
      setInput('');
      setIsConnected(false);
      setIsAuthenticating(false);
      setPasswordInput('');
      setAuthFailed(false);
      setCurrentDir('~');
    }
  }, [isOpen]);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [output]);

  useEffect(() => {
    if (isAuthenticating && passwordRef.current) {
      passwordRef.current.focus();
    }
  }, [isAuthenticating]);

  useEffect(() => {
    if (isConnected) {
      loadServerBalance();
    }
  }, [isConnected]);

  const loadServerBalance = async () => {
    const balanceData = await getServerBalance(server.id);
    if (balanceData) {
      setServerBalance(balanceData.balance);
      setServerCurrency(balanceData.currency);
    }
  };

  const initiateConnection = () => {
    const connectionMessages = [
      `Connecting to ${server.ip_address}:${server.port}...`,
      `Connected to ${server.name}`,
      ``
    ];

    let index = 0;
    const interval = setInterval(() => {
      if (index < connectionMessages.length) {
        setOutput(prev => [...prev, connectionMessages[index]]);
        index++;
      } else {
        setIsAuthenticating(true);
        setOutput(prev => [...prev, `${credential?.username || 'user'}@${server.ip_address}'s password: `]);
        clearInterval(interval);
      }
    }, 300);
  };

  const processSwiftTransaction = async (data: typeof swiftData) => {
    const { toAccount, messageType, amount, currency, description, beneficiaryName } = data;
    setIsProcessing(true);

    const beneficiaryBank = getBankFromIBAN(toAccount || '');

    const loadingMessages = [
      '',
      '+===================================================================+',
      '|           INITIATING SECURE TRANSFER PROCESS                     |',
      '+===================================================================+',
      '',
      '[▓▓▓░░░░░░░] Validating digital certificate...',
      '[▓▓▓▓▓░░░░░] Certificate verification: PASSED ✓',
      '[▓▓▓▓▓▓▓░░░] Generating secure session token...',
      '[▓▓▓▓▓▓▓▓▓░] Authenticating with SWIFT network...',
      '[▓▓▓▓▓▓▓▓▓▓] Authentication: COMPLETE ✓',
      '',
      '[⚡] Processing transfer request...',
      ''
    ];

    for (const msg of loadingMessages) {
      await new Promise(resolve => setTimeout(resolve, 400));
      setOutput(prev => [...prev, msg]);
    }

    const transferResult = await processTransfer({
      serverId: server.id,
      toAccount: toAccount || '',
      amount: amount || '0',
      currency: currency || serverCurrency,
      description: description || ''
    });

    if (!transferResult.success) {
      setOutput(prev => [...prev,
        '+===================================================================+',
        '|                    TRANSFER FAILED                               |',
        '+===================================================================+',
        '',
        `Error: ${transferResult.error}`,
        '',
        `${credential?.username || 'user'}@${server.name}:~$ `
      ]);
      setIsProcessing(false);
      return;
    }

    await loadServerBalance();

    const fromAcc = 'DE89370400440532013000';
    const dateStr = new Date().toISOString().slice(0,10).replace(/-/g, '');
    const timeStr = new Date().getTime().toString().slice(-8);
    const uniqueId = Math.random().toString(36).substr(2, 6).toUpperCase();
    const refNum = `FT${dateStr}${timeStr}${uniqueId}`;
    const msgId = `MSG-${dateStr}-DEUT-INTL-${timeStr}-${uniqueId}`;
    const pmtInfId = `PmtInf-${dateStr}-DEUT-${timeStr.slice(-5)}`;
    const instrId = `INSTR-DEUT-${dateStr}-${timeStr.slice(-4)}${uniqueId.slice(0,2)}`;
    const e2eId = `E2E-${dateStr}-DEUT-${timeStr}${uniqueId}`;
    const trnRef = `TRN-INTL-SWIFT-${dateStr}-${timeStr}-${uniqueId}`;
    const sessionToken = `0x${Math.random().toString(16).substr(2, 8).toUpperCase()}${Math.random().toString(16).substr(2, 4).toUpperCase()}-CCN${Math.floor(Math.random()*100)}-STRICTMODE`;
    const routeSig = `RSIG-${Math.random().toString(16).substr(2, 4).toUpperCase()}-${Math.random().toString(16).substr(2, 4).toUpperCase()}-${Math.random().toString(16).substr(2, 4).toUpperCase()}-${Math.random().toString(16).substr(2, 12).toUpperCase()}`;

    // Generate PDFs and save to database
    setTimeout(async () => {
      const pdfPayload = {
        messageId: msgId,
        pmtInfId: pmtInfId,
        instrId: instrId,
        e2eId: e2eId,
        trnRef: trnRef,
        refNum: refNum,
        fromAccount: fromAcc,
        toAccount: toAccount || '',
        amount: amount || '',
        currency: currency || serverCurrency,
        description: description || '',
        sessionToken: sessionToken,
        routeSig: routeSig,
        timestamp: new Date().toLocaleString('en-GB', { timeZone: 'Europe/London' }) + ' GMT',
        senderInstitution: 'Deutsche Bank AG',
        senderName: 'Deutsche Bank Corporate Treasury',
        senderBic: 'DEUTDEFFXXX',
        senderAddress: 'Taunusanlage 12, 60325 Frankfurt am Main, Germany',
        receiverName: beneficiaryName || 'Beneficiary',
        receiverBic: 'VALIDATED'
      };

      // Generate PDF data for database storage
      const { pdfBase64 } = await generateSwiftMT103PDFData(pdfPayload);

      // Save transaction to database
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: newTx } = await supabase.from('swift_transactions').insert({
            user_id: user.id,
            server_id: server.id,
            reference_number: refNum,
            message_id: msgId,
            trn_number: trnRef,
            sender_name: pdfPayload.senderName,
            sender_account: fromAcc,
            sender_bic: pdfPayload.senderBic,
            receiver_name: pdfPayload.receiverName,
            receiver_account: toAccount || '',
            receiver_bic: pdfPayload.receiverBic,
            receiver_bank: pdfPayload.receiverBank,
            receiver_swift: pdfPayload.receiverBic,
            amount: parseFloat(amount || '0'),
            currency: currency || serverCurrency,
            description: description || '',
            message_type: messageType || 'MT103',
            status: 'PENDING',
            pdf_data: pdfBase64,
            created_at: new Date().toISOString()
          }).select().single();

          if (newTx) {
            try {
              const pdfBlob = await generateTransactionRecordPDF(
                {
                  ...newTx,
                  status: 'PENDING'
                },
                { name: server.name, ip_address: server.ip_address },
                userProfile
              );

              const reader = new FileReader();
              reader.readAsDataURL(pdfBlob);
              reader.onloadend = async () => {
                const base64data = reader.result as string;
                const docNumber = `TR${Date.now().toString().slice(-9)}`;

                await supabase.from('transaction_documents').insert({
                  transaction_id: newTx.id,
                  document_type: 'transaction_record',
                  document_number: docNumber,
                  pdf_data: base64data,
                  generated_by: user.id,
                  server_id: server.id,
                  metadata: {
                    reference_number: refNum,
                    amount: newTx.amount,
                    currency: newTx.currency,
                    status: 'PENDING'
                  }
                });
              };
            } catch (pdfError) {
              console.error('PDF generation error:', pdfError);
            }
          }
        }
      } catch (err) {
        console.error('Failed to save transaction:', err);
      }

      // Download first PDF copy
      generateSwiftMT103PDF(pdfPayload);

      // Download second PDF copy after 1 second
      setTimeout(() => {
        generateSwiftMT103PDF(pdfPayload);
      }, 1000);
    }, 2000);

    const response = `
═══════════════════════════════════════════════════════════════════════════════
SYSTEM HEADER – INTERNATIONAL SWIFT CLEARING MODULE (ISCM v7.4)
-------------------------------------------------------------------------------
Engine Build..................: ISCM-Core/7.4.2214-LTS
Protocol Layer................: SEPA-XFER INTL Framework 4.9
Security Envelope.............: TLS 1.3 / AES-256-GCM / Forward Secrecy Active
Payload Integrity.............: SHA3-512 Hash Verification – PASS
Transport Channel.............: EU-CENTRAL NODE → INTL NODE (Priority Route)
Settlement Pipeline...........: High-Priority / T+0 Track
Validation Matrix.............: AML/KYB Tier-4 (Automated Ruleset: PASS)
Timestamp (System)............: ${new Date().toLocaleString('en-GB', { timeZone: 'Europe/London' })} GMT
Execution Node................: EU-CENTRAL/FRA-01
Session Token................: ${sessionToken}
Authorization Stack...........: MFA Token + Digital Certificate Verified
Payload Type..................: INTL-${currency}-SCT (Single Credit Transfer)
Compilation Status............: CLEAN – No anomalies detected
-------------------------------------------------------------------------------
TRANSACTION REFERENCE NUMBERS (TRN BLOCK) — *LIVE TRANSACTION*
-------------------------------------------------------------------------------
Message ID (MSGID)............: ${msgId}
Payment Information ID........: ${pmtInfId}
Instruction ID (InstrID)......: ${instrId}
EndToEnd ID (E2EID)...........: ${e2eId}
Transaction Reference No......: ${trnRef}
Clearing Reference (ClrSysRef): CLRSYS-${dateStr}-DEUT-SAE-${Math.floor(Math.random()*9000+1000)}
Batch ID......................: BATCH-SWIFT-INTL-${dateStr}-${Math.floor(Math.random()*90+10)}
Routing Signature.............: ${routeSig}
Integrity Token...............: ITK-DEUT-${dateStr.slice(2)}-${Math.floor(Math.random()*9000+1000)}A-VALOK
-------------------------------------------------------------------------------

+===============================================================================+
|                      SWIFT ${messageType} - PAYMENT INSTRUCTION                        |
+===============================================================================+

+- SENDER BLOCK ----------------------------------------------------------------+
| Institution...............: Deutsche Bank AG                                  |
| BIC/SWIFT Code............: DEUTDEFFXXX                                       |
| Account Number............: ${fromAcc}                              |
| Account Holder............: Deutsche Bank Corporate Treasury                  |
| Address...................: Frankfurt am Main, Germany                        |
| Compliance Status.........: TIER-1 CLEARED                                    |
| Balance Before Transfer...: €${serverBalance.toLocaleString('de-DE', { minimumFractionDigits: 2 })} EUR |
| Balance After Transfer....: €${transferResult.newBalance?.toLocaleString('de-DE', { minimumFractionDigits: 2 })} EUR |
+-------------------------------------------------------------------------------+

+- BENEFICIARY BLOCK -----------------------------------------------------------+
| Beneficiary Name..........: ${beneficiaryName || 'N/A'}                        |
| Account Number............: ${toAccount}                            |
| BIC Code (Destination)....: [VALIDATED]                                       |
| Beneficiary Bank..........: ${beneficiaryBank}                               |
+-------------------------------------------------------------------------------+

+- PAYMENT DETAILS -------------------------------------------------------------+
| Transaction Reference.....: ${refNum}                                    |
| Amount....................: €${parseFloat(amount || '0').toLocaleString('de-DE', { minimumFractionDigits: 2 })} ${currency}                                             |
| Value Date................: ${new Date().toISOString().slice(0,10)}                                         |
| Currency Code.............: ${currency}                                                         |
| Payment Description.......: ${(description || '').substring(0, 50)}                |
| Charge Bearer.............: OUR (All charges borne by sender)                 |
| Priority Level............: HIGH / URGENT                                     |
+-------------------------------------------------------------------------------+

-------------------------------------------------------------------------------
PROCESSING PIPELINE - REAL-TIME STATUS
-------------------------------------------------------------------------------
[████████████████████████░░░] Stage 1/6: Pre-validation
[✓] Timestamp: ${new Date().toLocaleTimeString()} - Account validation PASSED
[✓] Timestamp: ${new Date(Date.now()+1000).toLocaleTimeString()} - Balance verification PASSED (Sufficient funds)
[✓] Timestamp: ${new Date(Date.now()+2000).toLocaleTimeString()} - AML screening PASSED
[✓] Timestamp: ${new Date(Date.now()+3000).toLocaleTimeString()} - Sanction list check PASSED
[✓] Timestamp: ${new Date(Date.now()+4000).toLocaleTimeString()} - Beneficiary validation COMPLETE

[████████████████████████░░░] Stage 2/6: Message Generation
[✓] Timestamp: ${new Date(Date.now()+5000).toLocaleTimeString()} - ${messageType} format generation COMPLETE
[✓] Timestamp: ${new Date(Date.now()+6000).toLocaleTimeString()} - SWIFT field mapping COMPLETE
[✓] Timestamp: ${new Date(Date.now()+7000).toLocaleTimeString()} - Message integrity hash GENERATED

[████████████████████████░░░] Stage 3/6: Security & Encryption
[✓] Timestamp: ${new Date(Date.now()+8000).toLocaleTimeString()} - TLS 1.3 channel ESTABLISHED
[✓] Timestamp: ${new Date(Date.now()+9000).toLocaleTimeString()} - AES-256-GCM encryption APPLIED
[✓] Timestamp: ${new Date(Date.now()+10000).toLocaleTimeString()} - Digital signature VERIFIED

[████████████████████████░░░] Stage 4/6: Network Routing
[✓] Timestamp: ${new Date(Date.now()+11000).toLocaleTimeString()} - SWIFT network gateway CONNECTED
[✓] Timestamp: ${new Date(Date.now()+12000).toLocaleTimeString()} - Optimal route calculation COMPLETE
[✓] Timestamp: ${new Date(Date.now()+13000).toLocaleTimeString()} - Message queued for transmission

[████████████████████████░░░] Stage 5/6: Transmission
[✓] Timestamp: ${new Date(Date.now()+14000).toLocaleTimeString()} - Message TRANSMITTED to SWIFT network
[✓] Timestamp: ${new Date(Date.now()+15000).toLocaleTimeString()} - Acknowledgment received from network node
[✓] Timestamp: ${new Date(Date.now()+16000).toLocaleTimeString()} - Forwarded to correspondent bank

[████████████████████████░░░] Stage 6/6: Settlement Confirmation
[✓] Timestamp: ${new Date(Date.now()+17000).toLocaleTimeString()} - Correspondent bank acknowledgment RECEIVED
[✓] Timestamp: ${new Date(Date.now()+18000).toLocaleTimeString()} - Transaction queued for settlement
[✓] Timestamp: ${new Date(Date.now()+19000).toLocaleTimeString()} - Settlement confirmation PENDING
-------------------------------------------------------------------------------

+===============================================================================+
|                         TRANSACTION SUCCESSFUL                                |
+===============================================================================+

Transaction Status............: ACCEPTED FOR PROCESSING ✓
Payment Amount................: €${parseFloat(amount || '0').toLocaleString('de-DE', { minimumFractionDigits: 2 })} ${currency}
Amount Deducted...............: €${parseFloat(amount || '0').toLocaleString('de-DE', { minimumFractionDigits: 2 })} ${currency}
New Available Balance.........: €${transferResult.newBalance?.toLocaleString('de-DE', { minimumFractionDigits: 2 })} ${currency}
Transaction Reference.........: ${refNum}
SWIFT Message ID..............: ${msgId}
Transaction TRN...............: ${trnRef}
Estimated Settlement..........: 1-2 business days (T+1/T+2)
Next Status Update............: ${new Date(Date.now()+3600000).toLocaleTimeString()} GMT

═══════════════════════════════════════════════════════════════════════════════
Use 'swift status ${refNum}' to track this transaction
Use 'swift pdf ${refNum}' to re-download transaction confirmation

PDF CONFIRMATION: Generating SWIFT ${messageType} documents...
2 PDF copies will download automatically (2 seconds apart).
═══════════════════════════════════════════════════════════════════════════════
`;

    const newPromptPath = currentDir === '~' ? '~' : currentDir;
    setOutput(prev => [...prev, '', response, '', `${credential?.username || 'user'}@${server.name}:${newPromptPath}$ `]);
    setIsProcessing(false);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim() || !credential) return;

    try {
      const { data, error } = await supabase
        .from('server_credentials')
        .select('encrypted_password')
        .eq('id', credential.id)
        .single();

      if (error) throw error;

      if (data.encrypted_password === passwordInput) {
        setOutput(prev => [...prev, '', '']);

        // Run simulated system scan after authentication
        const scanMessages = [
          `Welcome to ${server.name}`,
          `Last login: ${new Date().toLocaleString()}`,
          '',
          'Initializing advanced system reconnaissance...',
          '',
          '+=========================================================+',
          '|        ADVANCED SYSTEM RECONNAISSANCE REPORT           |',
          '+=========================================================+',
          '',
          '+- SYSTEM INFORMATION ------------------------------------+',
          '[✓] Gathering system details...',
          `    Hostname: ${server.name}`,
          `    OS: Linux ${server.name} 5.15.0-125-generic #135-Ubuntu`,
          '    Kernel: 5.15.0-125-generic',
          '    Architecture: x86_64',
          '    CPU: Intel(R) Xeon(R) CPU E5-2686 v4 @ 2.30GHz (8 cores)',
          '    Uptime: 45 days, 12:34:56',
          '    Load Average: 0.52, 0.48, 0.45',
          '    System Time: ' + new Date().toLocaleString(),
          '+---------------------------------------------------------+',
          '',
          '+- NETWORK CONFIGURATION ---------------------------------+',
          '[✓] Analyzing network topology...',
          `    Primary IP: ${server.ip_address}`,
          '    Secondary IP: 10.0.1.24',
          '    MAC Address: 02:42:ac:11:00:02',
          '    Gateway: 193.150.166.1',
          '    Subnet Mask: 255.255.255.0',
          '    DNS Servers: 8.8.8.8, 8.8.4.4, 1.1.1.1',
          '    Network Speed: 1000 Mbps',
          '',
          '[✓] Port scan results...',
          '    ├- 22/tcp   OPEN    SSH (OpenSSH 8.9p1)',
          '    ├- 80/tcp   OPEN    HTTP (nginx 1.18.0)',
          '    ├- 443/tcp  OPEN    HTTPS (nginx 1.18.0)',
          '    ├- 3306/tcp OPEN    MySQL (8.0.35)',
          '    ├- 5432/tcp CLOSED  PostgreSQL',
          '    +- 8080/tcp OPEN    HTTP-Proxy',
          '',
          '[✓] Active connections...',
          '    Total: 47 | Established: 12 | Listening: 8',
          '+---------------------------------------------------------+',
          '',
          '+- RUNNING SERVICES & PROCESSES --------------------------+',
          '[✓] Service enumeration...',
          '    ├- sshd         (active)   - Remote access daemon',
          '    ├- nginx        (active)   - Web server',
          '    ├- mysql        (active)   - Database server',
          '    ├- docker       (active)   - Container runtime',
          '    ├- php-fpm      (active)   - PHP processor',
          '    ├- redis        (active)   - Cache server',
          '    ├- cron         (active)   - Task scheduler',
          '    +- systemd      (active)   - System manager',
          '',
          '[✓] Process analysis...',
          '    Total Processes: 142',
          '    Running: 3 | Sleeping: 135 | Stopped: 4',
          '    Top CPU: nginx (12.3%), mysql (8.7%), docker (5.2%)',
          '+---------------------------------------------------------+',
          '',
          '+- STORAGE & FILESYSTEM ----------------------------------+',
          '[✓] Disk usage analysis...',
          '    ├- /dev/sda1 mounted on /',
          '    |  Total: 100GB | Used: 45GB (45%) | Free: 55GB',
          '    |  Inodes: 6553600 | Used: 234567 (3.6%)',
          '    ├- /dev/sda2 mounted on /data',
          '    |  Total: 500GB | Used: 250GB (50%) | Free: 250GB',
          '    |  Inodes: 32768000 | Used: 1234567 (3.8%)',
          '    +- /dev/sda3 mounted on /backup',
          '       Total: 200GB | Used: 89GB (44%) | Free: 111GB',
          '       Inodes: 13107200 | Used: 456789 (3.5%)',
          '',
          '[✓] Filesystem type: ext4',
          '    Mount options: rw,relatime,errors=remount-ro',
          '+---------------------------------------------------------+',
          '',
          '+- MEMORY & PERFORMANCE ----------------------------------+',
          '[✓] Memory status...',
          '    Total RAM: 16GB',
          '    Used: 8.2GB (51.2%)',
          '    Free: 5.1GB (31.9%)',
          '    Cached: 2.7GB (16.9%)',
          '    Swap: 4GB (1.2GB used)',
          '',
          '[✓] Performance metrics...',
          '    CPU Usage: 24% (avg across 8 cores)',
          '    I/O Wait: 2.3%',
          '    Context Switches: 15,234/sec',
          '    Interrupts: 8,432/sec',
          '+---------------------------------------------------------+',
          '',
          '+- USER & SECURITY INFORMATION ---------------------------+',
          '[✓] Active user sessions...',
          `    ├- ${credential.username} (pts/0) - Current session`,
          '    ├- root (tty1) - Console login',
          '    +- www-data (system) - Web server user',
          '',
          '[✓] User accounts enumeration...',
          '    Total users: 15 | System: 12 | Regular: 3',
          '',
          '[✓] Last login attempts...',
          '    ├- ' + credential.username + ' - Success (current)',
          '    ├- admin - Failed (2 hours ago)',
          '    +- root - Success (3 days ago)',
          '',
          '[✓] Sudo privileges detected for: ' + credential.username,
          '+---------------------------------------------------------+',
          '',
          '+- LOG FILES & AUDIT TRAIL -------------------------------+',
          '[✓] Recent log entries found...',
          '    ├- /var/log/auth.log       (45 entries, last: 2 min ago)',
          '    ├- /var/log/syslog         (1,234 entries, last: 30 sec ago)',
          '    ├- /var/log/nginx/access   (8,901 entries, last: 5 sec ago)',
          '    ├- /var/log/nginx/error    (23 entries, last: 2 hours ago)',
          '    ├- /var/log/mysql/error    (8 entries, last: 1 day ago)',
          '    +- /var/log/kern.log       (456 entries, last: 1 min ago)',
          '',
          '[✓] Log rotation: Active (daily, 7 day retention)',
          '+---------------------------------------------------------+',
          '',
          '+- DIRECTORY STRUCTURE -----------------------------------+',
          '[✓] File system mapping...',
          '    Home: /home/' + credential.username,
          '    ├- Documents/     (3 files, 245KB)',
          '    ├- Downloads/     (empty)',
          '    ├- Scripts/       (5 files, 12KB)',
          '    |  ├- backup.sh',
          '    |  ├- monitor.py',
          '    |  +- deploy.sh',
          '    ├- .ssh/          (2 files)',
          '    |  ├- id_rsa',
          '    |  ├- id_rsa.pub',
          '    |  +- authorized_keys',
          '    +- Data/          (2 files + 1 directory, 1.2GB)',
          '        ├- database_backup.sql',
          '        ├- config.json',
          '        +- archives/  (45 files)',
          '',
          '[✓] Web directories:',
          '    /var/www/html/    (23 files, 4.5MB)',
          '    /var/www/api/     (67 files, 2.1MB)',
          '+---------------------------------------------------------+',
          '',
          '+- INSTALLED SOFTWARE ------------------------------------+',
          '[✓] Detecting installed packages...',
          '    ├- nginx 1.18.0',
          '    ├- MySQL 8.0.35',
          '    ├- PHP 8.1.2',
          '    ├- Python 3.10.6',
          '    ├- Node.js 18.16.0',
          '    ├- Docker 24.0.5',
          '    ├- Git 2.34.1',
          '    ├- Redis 7.0.12',
          '    +- OpenSSH 8.9p1',
          '',
          '[✓] Package manager: apt (2,341 packages installed)',
          '+---------------------------------------------------------+',
          '',
          '+- SECURITY ASSESSMENT -----------------------------------+',
          '[✓] Basic security scan...',
          '    ├- Firewall: ACTIVE (ufw)',
          '    ├- SELinux: DISABLED',
          '    ├- AppArmor: ENABLED',
          '    ├- Fail2Ban: ACTIVE (3 jails)',
          '    +- Unattended Upgrades: ENABLED',
          '',
          '[✓] SSH Configuration:',
          '    ├- Password Auth: Enabled',
          '    ├- Root Login: Disabled',
          '    ├- Port: 22',
          '    +- Key Auth: Enabled',
          '+---------------------------------------------------------+',
          '',
          '+=========================================================+',
          '|  SCAN COMPLETE - System fully mapped & operational     |',
          '+=========================================================+',
          '',
          '═══════════════════════════════════════════════════════════════════════════════',
          'SYSTEM HEADER – INTERNATIONAL SWIFT CLEARING MODULE (ISCM v7.4) GLOBAL SWIFT',
          '-------------------------------------------------------------------------------',
          'Engine Build..................: ISCM-Core/7.4.2214-LTS',
          'Protocol Layer................: SEPA-XFER INTL Framework 4.9',
          'Security Envelope.............: TLS 1.3 / AES-256-GCM / Forward Secrecy Active',
          'Payload Integrity.............: SHA3-512 Hash Verification – PASS',
          'Transport Channel.............: DIRECT US NODE → EU NODE (Low-Latency Route)',
          'Settlement Pipeline...........: High-Priority / T+0 Track',
          'Validation Matrix.............: AML/KYB Tier-4 (Automated Ruleset: PASS)',
          `Timestamp (System)............: ${new Date().toLocaleString('en-GB', { timeZone: 'Europe/London' })} GMT`,
          'Execution Node................: US-EAST/DCX-07',
          `Session Token................: 0x${Math.random().toString(16).substr(2, 8).toUpperCase()}${Math.random().toString(16).substr(2, 4).toUpperCase()}-CCN${Math.floor(Math.random()*100)}-STRICTMODE`,
          'Authorization Stack...........: MFA Token + Privileged Operator Signature',
          'Payload Type..................: INTL-USD-SCT (Single Credit Transfer)',
          'Compilation Status............: CLEAN – No anomalies detected',
          '-------------------------------------------------------------------------------',
          'TRANSACTION REFERENCE NUMBERS (TRN BLOCK) — *SYSTEM READY*',
          '-------------------------------------------------------------------------------',
          `Message ID (MSGID)............: MSG-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-DEUT-INTL-${Math.floor(Math.random()*900000+100000)}`,
          `Payment Information ID........: PmtInf-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-DEUT-${Math.floor(Math.random()*90000+10000)}`,
          `Instruction ID (InstrID)......: INSTR-DEUT-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-${Math.floor(Math.random()*9000+1000)}A`,
          `EndToEnd ID (E2EID)...........: E2E-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-DEUT-${Math.floor(Math.random()*9000000000+1000000000)}`,
          `Transaction Reference No......: TRN-INTL-SWIFT-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-${Math.floor(Math.random()*90000000+10000000)}`,
          `Clearing Reference (ClrSysRef): CLRSYS-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-DEUT-SAE-${Math.floor(Math.random()*9000+1000)}`,
          `Batch ID......................: BATCH-SWIFT-INTL-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-${Math.floor(Math.random()*90+10)}`,
          `Routing Signature.............: RSIG-${Math.random().toString(16).substr(2, 4).toUpperCase()}-${Math.random().toString(16).substr(2, 4).toUpperCase()}-${Math.random().toString(16).substr(2, 4).toUpperCase()}-${Math.random().toString(16).substr(2, 12).toUpperCase()}`,
          `Integrity Token...............: ITK-DEUT-${new Date().toISOString().slice(0,10).replace(/-/g, '').slice(2)}-${Math.floor(Math.random()*9000+1000)}A-VALOK`,
          '-------------------------------------------------------------------------------',
          'CLOUD ALLOCATION REPORT – ALLIANCE CONSOLE v4.8.22',
          '-------------------------------------------------------------------------------',
          'Status........................: OPERATIONAL',
          'Cloud Node....................: CLD-N07-USEAST',
          'Cloud Location................: DATA STORAGE ARRAY #07 – US EAST COAST',
          'Transfer Payload..............: 32.69 MILLION USD',
          'Payload Status................: SUCCESSFULLY UPLOADED',
          `Timestamp (Local).............: ${new Date().toISOString().slice(0,19).replace('T', ' ')}`,
          'Processing Engine.............: ALLIANCE_SECURE_PIPE v7.2',
          'Verification Level............: TIER-4 / ENHANCED',
          '-------------------------------------------------------------------------------',
          'SENDER DATA BLOCK',
          '-------------------------------------------------------------------------------',
          'Institution Name..............: Deutsche Bank AG',
          'Institution Address...........: Frankfurt am Main – Germany',
          'BIC/SWIFT Code................: DEUTDEFFXXX',
          'Account Number................: DE89370400440532013000',
          'Account Holder................: Deutsche Bank Corporate Treasury',
          'Available Balance.............: Loading...',
          'Account Status................: ACTIVE / VERIFIED',
          'Compliance Status.............: TIER-1 CLEARED',
          'Risk Assessment...............: LOW RISK / APPROVED',
          '-------------------------------------------------------------------------------',
          'SWIFT ALLIANCE GATEWAY – READY FOR OPERATIONS',
          '-------------------------------------------------------------------------------',
          'System Status.................: ✓ ALL SYSTEMS OPERATIONAL',
          'Network Connectivity..........: ✓ SWIFT NETWORK CONNECTED',
          'Security Validation...........: ✓ MULTI-FACTOR AUTH VERIFIED',
          'Database Synchronization......: ✓ REAL-TIME SYNC ACTIVE',
          'Transaction Processing........: ✓ ENABLED (HIGH-PRIORITY MODE)',
          'Message Queue.................: 0 pending / 47 processed today',
          `Session Expiry................: ${new Date(Date.now() + 3600000).toLocaleTimeString('en-GB')} GMT (60 minutes)`,
          '═══════════════════════════════════════════════════════════════════════════════',
          '',
          'Type "help" for available commands.',
          '',
          `${credential.username}@${server.name}:~$ `
        ];

        let scanIndex = 0;
        const scanInterval = setInterval(() => {
          if (scanIndex < scanMessages.length) {
            setOutput(prev => [...prev, scanMessages[scanIndex]]);
            scanIndex++;
          } else {
            clearInterval(scanInterval);
            setIsAuthenticating(false);
            setIsConnected(true);
            setPasswordInput('');
            setAuthFailed(false);
          }
        }, 150);

        return;
      } else {
        setOutput(prev => [...prev, '', 'Permission denied, please try again.', '', `${credential.username}@${server.ip_address}'s password: `]);
        setPasswordInput('');
        setAuthFailed(true);
      }
    } catch (error) {
      console.error('Error validating password:', error);
      setOutput(prev => [...prev, '', 'Authentication error. Please try again.', '']);
      setIsAuthenticating(false);
      setTimeout(() => onClose(), 2000);
    }
  };

  const handleCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const cmd = input.trim();
    const promptPath = currentDir === '~' ? '~' : currentDir;

    // Handle interactive SWIFT send flow
    if (swiftStep > 0) {
      // Check for cancellation commands
      const cancelCommands = ['cancel', 'exit', 'annuler', 'quit', 'stop'];
      if (cancelCommands.includes(cmd.toLowerCase())) {
        setOutput(prev => [...prev, cmd, '', '+===================================================================+', '|              TRANSACTION CANCELLED                               |', '+===================================================================+', '', 'Transaction has been cancelled by user.', '', `${credential?.username || 'user'}@${server.name}:${promptPath}$ `]);
        setSwiftStep(0);
        setSwiftData({});
        setInput('');
        return;
      }

      setOutput(prev => [...prev, cmd]);

      if (swiftStep === 1) {
        // Step 1: Destination IBAN
        setSwiftData(prev => ({ ...prev, toAccount: cmd }));
        setOutput(prev => [...prev, '', 'Enter beneficiary name (recipient): ']);
        setSwiftStep(2);
        setInput('');
        return;
      } else if (swiftStep === 2) {
        // Step 2: Beneficiary Name
        setSwiftData(prev => ({ ...prev, beneficiaryName: cmd }));
        setOutput(prev => [...prev, '', 'Enter message type (MT103/MT202): ']);
        setSwiftStep(3);
        setInput('');
        return;
      } else if (swiftStep === 3) {
        // Step 3: Message Type
        if (cmd.toUpperCase() !== 'MT103' && cmd.toUpperCase() !== 'MT202') {
          setOutput(prev => [...prev, 'Invalid message type. Please enter MT103 or MT202: ']);
          setInput('');
          return;
        }
        setSwiftData(prev => ({ ...prev, messageType: cmd.toUpperCase() }));
        setOutput(prev => [...prev, '', `Enter amount in ${serverCurrency} (e.g., 1000000): `]);
        setSwiftStep(4);
        setInput('');
        return;
      } else if (swiftStep === 4) {
        // Step 4: Amount (EUR is default)
        const amount = cmd.trim();
        if (!amount || isNaN(parseFloat(amount))) {
          setOutput(prev => [...prev, 'Invalid amount. Please enter a numeric value: ']);
          setInput('');
          return;
        }

        setSwiftData(prev => ({ ...prev, amount, currency: serverCurrency }));
        setOutput(prev => [...prev, '', 'Enter payment description: ']);
        setSwiftStep(5);
        setInput('');
        return;
      } else if (swiftStep === 5) {
        // Step 5: Description - Process transaction
        const description = cmd;
        setSwiftData(prev => ({ ...prev, description }));

        // Process the complete transaction
        processSwiftTransaction({ ...swiftData, description });

        // Reset SWIFT flow
        setSwiftStep(0);
        setSwiftData({});
        setInput('');
        return;
      }
    }

    setOutput(prev => [...prev, `${credential?.username || 'user'}@${server.name}:${promptPath}$ ${cmd}`]);

    setTimeout(async () => {
      let response = '';
      const parts = cmd.split(' ');
      const command = parts[0];
      const args = parts.slice(1);

      if (command === 'help') {
        response = `Available commands:

SYSTEM COMMANDS:
  ls [dir]       - List directory contents
  cd <dir>       - Change directory
  pwd            - Print working directory
  cat <file>     - Display file contents
  tree           - Show directory tree
  whoami         - Print current user
  hostname       - Show server hostname
  uname -a       - System information
  date           - Show current date/time
  history        - Command history
  clear          - Clear terminal
  exit           - Close connection

DASHBOARD & CONTROL COMMANDS:
  dashboard              - Show server control dashboard
  messages               - View all server messages
  messages read <id>     - Mark message as read
  tx approve <ref>       - Approve pending transaction
  tx block <ref>         - Block/reject transaction
  tx refund <ref>        - Process transaction refund
  tx pending             - Show all pending transactions
  tx generate <ref>      - Generate PDF for any transaction
  tx generate-all        - Generate PDFs for all transactions
  documents              - List all transaction documents
  documents download <ref> - Download document by reference

SWIFT ALLIANCE GATEWAY COMMANDS:
  swift balance          - Show all account balances
  swift accounts         - List all bank accounts
  swift transactions     - Recent transaction history
  swift send <account> <amount> <currency> <to_account> <desc>
                        - Send SWIFT MT103 payment
  swift mt103           - View MT103 message format
  swift mt202           - View MT202 message format
  swift status <ref>    - Check transaction status
  swift pdf <ref>       - Download transaction PDF
  swift verify          - Verify SWIFT connection
  cancel / annuler      - Cancel ongoing transaction`;
      } else if (command === 'ls') {
        const targetDir = args.length > 0 ? args[0] : currentDir;
        const fullPath = targetDir.startsWith('~') ? targetDir : `${currentDir}/${targetDir}`;
        const files = mockFileSystem[fullPath];
        if (files) {
          response = files.join('  ');
        } else {
          response = `ls: cannot access '${targetDir}': No such file or directory`;
        }
      } else if (command === 'cd') {
        if (args.length === 0) {
          setCurrentDir('~');
          response = '';
        } else {
          const targetDir = args[0] === '..'
            ? currentDir.split('/').slice(0, -1).join('/') || '~'
            : args[0].startsWith('~') ? args[0] : `${currentDir}/${args[0]}`;
          if (mockFileSystem[targetDir]) {
            setCurrentDir(targetDir);
            response = '';
          } else {
            response = `cd: ${args[0]}: No such file or directory`;
          }
        }
      } else if (command === 'pwd') {
        response = currentDir === '~' ? `/home/${credential?.username || 'user'}` : `/home/${credential?.username || 'user'}${currentDir.substring(1)}`;
      } else if (command === 'cat') {
        if (args.length === 0) {
          response = 'cat: missing file operand';
        } else {
          const filename = args[0];
          response = ` Contents of ${filename}:\n\n[File contents protected by system security]\nAccess level: READ-ONLY\n\nContact system administrator for full access permissions.`;
        }
      } else if (command === 'tree') {
        response = `${currentDir}/
├-- documents/
|   ├-- report.pdf
|   ├-- notes.txt
|   +-- presentation.pptx
├-- downloads/
|   ├-- archive.zip
|   +-- dataset.csv
├-- scripts/
|   ├-- backup.sh
|   ├-- monitor.py
|   +-- deploy.js
+-- data/
    ├-- transactions.db
    ├-- config.json
    +-- logs/
        ├-- access.log
        ├-- error.log
        +-- audit.log`;
      } else if (command === 'find') {
        response = `~/documents/notes.txt
~/scripts/backup.sh
~/data/config.json
~/data/logs/access.log

 Sample search results`;
      } else if (command === 'whoami') {
        response = credential?.username || 'user';
      } else if (command === 'hostname') {
        response = server.name;
      } else if (command === 'uname') {
        response = `Linux ${server.name} 5.15.0-generic #99-Ubuntu SMP x86_64 GNU/Linux`;
      } else if (command === 'df') {
        response = `Filesystem      Size  Used Avail Use% Mounted on
/dev/sda1       100G   45G   50G  48% /
tmpfs           8.0G  1.2G  6.8G  15% /tmp
/dev/sdb1       500G  250G  225G  53% /data`;
      } else if (command === 'free') {
        response = `              total        used        free      shared
Mem:           16Gi       8.2Gi       5.1Gi       1.2Gi
Swap:          4.0Gi       512Mi       3.5Gi`;
      } else if (command === 'ps') {
        response = `USER       PID %CPU %MEM    VSZ   RSS COMMAND
root         1  0.1  0.2  16940  8324 /sbin/init
${credential?.username || 'user'}  1234  0.5  1.5  45620 23456 -bash
${credential?.username || 'user'}  1235  0.0  0.8  12340  8192 sshd`;
      } else if (command === 'netstat') {
        response = `Active Internet connections
Proto  Local Address          Foreign Address        State
tcp    0.0.0.0:22             0.0.0.0:*              LISTEN
tcp    0.0.0.0:443            0.0.0.0:*              LISTEN
tcp    ${server.ip_address}:443    established`;
      } else if (command === 'ifconfig') {
        response = `eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>
      inet ${server.ip_address}  netmask 255.255.255.0
      ether 00:1a:2b:3c:4d:5e
      RX packets 1234567  bytes 987654321
      TX packets 987654  bytes 123456789`;
      } else if (command === 'date') {
        response = new Date().toString();
      } else if (command === 'history') {
        response = `1  ls
2  pwd
3  whoami
4  help
5  ${cmd}

 Command history`;
      } else if (command === 'clear') {
        setOutput([`${credential?.username || 'user'}@${server.name}:${promptPath}$ `]);
        setInput('');
        return;
      } else if (command === 'swift') {
        const swiftCmd = args[0];
        if (swiftCmd === 'balance') {
          response = `
+===================================================================+
|           SWIFT ALLIANCE GATEWAY - ACCOUNT BALANCES              |
+===================================================================+

Account: DE89370400440532013000 (EUR)
Holder:  Deutsche Bank Corporate Treasury
Balance: €${serverBalance.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EUR
Status:  ACTIVE ✓
SWIFT:   DEUTDEFFXXX
IBAN:    DE89370400440532013000

═══════════════════════════════════════════════════════════════════
CURRENT AVAILABLE BALANCE: €${serverBalance.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EUR
═══════════════════════════════════════════════════════════════════

Last updated: ${new Date().toLocaleString()}
Currency: ${serverCurrency}`;
        } else if (swiftCmd === 'accounts') {
          // Fetch accounts from database
          const { data: accounts } = await supabase
            .from('bank_accounts')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: true });

          if (!accounts || accounts.length === 0) {
            response = 'No bank accounts found.';
          } else {
            let accountsList = '';
            let totalBalance = 0;
            const currency = accounts[0].currency || 'EUR';

            accounts.forEach((account, index) => {
              const balance = parseFloat(account.balance || '0');
              totalBalance += balance;

              accountsList += `
+- ACCOUNT #${index + 1} ------------------------------------------------------+
| Number:  ${account.account_number}                                    |
| Holder:  ${account.account_holder}                         |
| Type:    ${account.account_type}                                         |
| Balance: €${balance.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${account.currency}                                        |
| SWIFT:   ${account.swift_code}                                              |
| IBAN:    ${account.iban}                                |
| Status:  [${account.status.toUpperCase()}]                                                 |
+-------------------------------------------------------------------+
`;
            });

            response = `
+===================================================================+
|              SWIFT ALLIANCE GATEWAY - BANK ACCOUNTS              |
+===================================================================+
${accountsList}
Total Accounts: ${accounts.length} | Total Balance: €${totalBalance.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}

 Use 'swift send' to initiate SWIFT payments`;
          }
        } else if (swiftCmd === 'transactions') {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: transactions, error } = await supabase
                .from('swift_transactions')
                .select('*')
                .eq('user_id', user.id)
                .eq('server_id', server.id)
                .order('created_at', { ascending: false });

              if (error) {
                response = `Error loading transactions: ${error.message}`;
              } else if (!transactions || transactions.length === 0) {
                response = `
+===================================================================+
|          SWIFT ALLIANCE GATEWAY - TRANSACTION HISTORY            |
+===================================================================+

No transactions found for this server.

Use 'swift send' to create new transactions`;
              } else {
                let transactionList = '';
                let totalAmount = 0;

                transactions.forEach((tx, index) => {
                  const amount = parseFloat(tx.amount);
                  totalAmount += amount;

                  const statusDisplay = tx.status === 'PENDING' ? 'AWAITING AUTHORIZATION' :
                                       tx.status === 'APPROVED' ? 'AUTHORIZED & PROCESSED' :
                                       tx.status === 'BLOCKED' ? 'TRANSACTION DECLINED' :
                                       tx.status === 'REFUNDED' ? 'FUNDS REIMBURSED' :
                                       tx.status === 'COMPLETED' ? 'SETTLEMENT COMPLETE' : tx.status;

                  const statusBadge = tx.status === 'PENDING' ? '[⏳ PENDING]' :
                                     tx.status === 'APPROVED' ? '[✓ APPROVED]' :
                                     tx.status === 'BLOCKED' ? '[✗ BLOCKED]' :
                                     tx.status === 'REFUNDED' ? '[↩ REFUNDED]' :
                                     tx.status === 'COMPLETED' ? '[● SETTLED]' : `[${tx.status}]`;

                  const txDate = new Date(tx.created_at);
                  const dateFormatted = txDate.toLocaleDateString('en-GB');
                  const timeFormatted = txDate.toLocaleTimeString('en-GB');

                  transactionList += `
+===================================================================+
| TRANSACTION RECORD #${(index + 1).toString().padStart(4, '0')}                                  |
+===================================================================+
| TRANSACTION IDENTIFIERS                                          |
+-------------------------------------------------------------------+
| Reference Number......: ${tx.reference_number.padEnd(37)} |
| TRN Reference.........: ${tx.trn_number.substring(0, 37).padEnd(37)} |
| Message Type..........: ${tx.message_type.padEnd(37)} |
| Transaction Code......: ${tx.sender_bic.padEnd(37)} |
+-------------------------------------------------------------------+
| FINANCIAL DETAILS                                                |
+-------------------------------------------------------------------+
| Transaction Amount....: ${tx.currency} ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).padEnd(29)} |
| Currency Code.........: ${tx.currency.padEnd(37)} |
| Transaction Type......: DEBIT - International Wire Transfer      |
| Charge Bearer.........: OUR (All fees covered by sender)         |
+-------------------------------------------------------------------+
| BENEFICIARY INFORMATION                                          |
+-------------------------------------------------------------------+
| Account Number........: ${tx.receiver_account.padEnd(37)} |
| Beneficiary Name......: ${tx.receiver_name.substring(0, 37).padEnd(37)} |
| Beneficiary BIC.......: ${(tx.receiver_bic || 'VALIDATED').padEnd(37)} |
+-------------------------------------------------------------------+
| PAYMENT DETAILS                                                  |
+-------------------------------------------------------------------+
| Purpose...............: ${tx.description.substring(0, 37).padEnd(37)} |
| Execution Date........: ${dateFormatted.padEnd(37)} |
| Execution Time........: ${timeFormatted.padEnd(37)} |
| Value Date............: ${dateFormatted.padEnd(37)} |
+-------------------------------------------------------------------+
| STATUS & AUTHORIZATION                                           |
+-------------------------------------------------------------------+
| Status................: ${statusBadge.padEnd(37)} |
| Status Description....: ${statusDisplay.padEnd(37)} |${tx.approved_by ? `
| Authorized By.........: ${tx.approved_by.substring(0, 37).padEnd(37)} |
| Authorization Time....: ${new Date(tx.approved_at).toLocaleString('en-GB').padEnd(37)} |` : ''}${tx.blocked_by ? `
| Declined By...........: ${tx.blocked_by.substring(0, 37).padEnd(37)} |
| Decline Time..........: ${new Date(tx.blocked_at).toLocaleString('en-GB').padEnd(37)} |` : ''}${tx.refunded_by ? `
| Refunded By...........: ${tx.refunded_by.substring(0, 37).padEnd(37)} |
| Refund Time...........: ${new Date(tx.refunded_at).toLocaleString('en-GB').padEnd(37)} |` : ''}
+-------------------------------------------------------------------+
| COMPLIANCE & SECURITY                                            |
+-------------------------------------------------------------------+
| AML Screening.........: PASSED [OK]                              |
| Sanctions Check.......: CLEARED [OK]                             |
| KYC Verification......: VALIDATED [OK]                           |
| Security Level........: TIER-4 ENHANCED                          |
+-------------------------------------------------------------------+
| AVAILABLE ACTIONS                                                |
+-------------------------------------------------------------------+
| > swift pdf ${tx.reference_number.padEnd(38)} |${tx.status === 'PENDING' ? `
| > tx approve ${tx.reference_number.padEnd(35)} |
| > tx block ${tx.reference_number.padEnd(37)} |` : ''}${tx.status === 'APPROVED' || tx.status === 'COMPLETED' ? `
| > tx refund ${tx.reference_number.padEnd(36)} |` : ''}
+===================================================================+
`;
                });

                response = `
+===================================================================+
|          SWIFT ALLIANCE GATEWAY - TRANSACTION HISTORY            |
+===================================================================+
${transactionList}
Total Transactions: ${transactions.length} | Total Amount: ${transactions[0]?.currency || 'EUR'} ${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}

Use 'swift send' to create new transactions
Use 'swift pdf <ref>' to download transaction confirmation`;
              }
            }
          } catch (err) {
            response = `Error: ${err instanceof Error ? err.message : 'Failed to load transactions'}`;
          }
        } else if (swiftCmd === 'send') {
          // Start interactive SWIFT send flow
          setSwiftStep(1);
          setSwiftData({ fromAccount: 'DE89370400440532013000' });
          response = `
+===================================================================+
|           SWIFT ALLIANCE GATEWAY - INITIATE PAYMENT              |
+===================================================================+

Initiating secure SWIFT payment transfer...

Source Account: DE89370400440532013000 (Deutsche Bank Corporate Treasury)
Available Balance: €${serverBalance.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${serverCurrency}

Please provide the following information:

Enter destination IBAN: `;
          setInput('');
          const newPromptPath = currentDir === '~' ? '~' : currentDir;
          setOutput(prev => [...prev, response]);
          return;
        } else if (swiftCmd === 'mt103') {
          response = `
+===================================================================+
|               SWIFT MT103 MESSAGE FORMAT EXAMPLE                 |
+===================================================================+

{1:F01DEUTDEFFXXXX0000000000}
{2:I103BNPAFRPPXXXXN}
{4:
:20:FT20251203123456
:23B:CRED
:32A:251203EUR15000000,00
:50K:/DE89370400440532013000
DEUTSCHE BANK AG
FRANKFURT AM MAIN
GERMANY
:59:/FR1420041010050500013M02606
BNP PARIBAS
PARIS, FRANCE
:70:PAYMENT FOR COMMERCIAL TRANSACTION
INVOICE REF: INV-2025-1234
:71A:OUR
-}

Field Descriptions:
  :20  - Transaction Reference
  :23B - Bank Operation Code
  :32A - Value Date, Currency, Amount
  :50K - Ordering Customer
  :59  - Beneficiary Customer
  :70  - Remittance Information
  :71A - Details of Charges

 Standard SWIFT MT103 format for customer payments`;
        } else if (swiftCmd === 'mt202') {
          response = `
+===================================================================+
|               SWIFT MT202 MESSAGE FORMAT EXAMPLE                 |
+===================================================================+

{1:F01DEUTDEFFXXXX0000000000}
{2:I202COBADEFFXXXXN}
{4:
:20:FT20251203789012
:21:NONREF
:32A:251203EUR25000000,00
:52A:DEUTDEFFXXX
:58A:COBADEFFXXX
:72:/INS/COVER FOR MT103
/REF/FT20251203123456
-}

Field Descriptions:
  :20  - Transaction Reference
  :21  - Related Reference
  :32A - Value Date, Currency, Amount
  :52A - Ordering Institution
  :58A - Beneficiary Institution
  :72  - Sender to Receiver Information

 MT202 used for bank-to-bank transfers`;
        } else if (swiftCmd === 'status') {
          if (args.length < 2) {
            response = `Usage: swift status <reference_number>

Example: swift status FT20251203123456`;
          } else {
            const ref = args[1];
            response = `
+===================================================================+
|             SWIFT TRANSACTION STATUS INQUIRY                     |
+===================================================================+

Reference: ${ref}

[✓] Transaction found in SWIFT network

Status Timeline:
  ${new Date(Date.now() - 120000).toLocaleTimeString()} - Payment initiated
  ${new Date(Date.now() - 90000).toLocaleTimeString()}  - Message validated
  ${new Date(Date.now() - 60000).toLocaleTimeString()}  - Routed to correspondent bank
  ${new Date(Date.now() - 30000).toLocaleTimeString()}  - Confirmation received
  ${new Date().toLocaleTimeString()}  - Transaction completed

Current Status: [COMPLETED] ✓
Settlement Date: ${new Date().toLocaleDateString()}`;
          }
        } else if (swiftCmd === 'verify') {
          response = `
+===================================================================+
|          SWIFT ALLIANCE GATEWAY CONNECTION VERIFICATION          |
+===================================================================+

[✓] Verifying SWIFT network connectivity...
[✓] Checking BIC code registration: DEUTDEFFXXX
[✓] Validating security certificates...
[✓] Testing message routing...
[✓] Confirming correspondent bank relationships...
[✓] Verifying account authorization...

+===================================================================+
|              CONNECTION VERIFIED - ALL SYSTEMS OPERATIONAL       |
+===================================================================+

SWIFT Network:    Connected ✓
BIC Code:         DEUTDEFFXXX
Member Status:    Active
Last Heartbeat:   ${new Date().toLocaleString()}
Messages Today:   47 sent, 52 received
Network Latency:  23ms`;
        } else if (swiftCmd === 'pdf') {
          if (args.length < 2) {
            response = 'Usage: swift pdf <reference_number>';
          } else {
            const ref = args[1];
            try {
              const { data: { user } } = await supabase.auth.getUser();
              if (user) {
                const { data: transaction, error } = await supabase
                  .from('swift_transactions')
                  .select('*')
                  .eq('user_id', user.id)
                  .eq('reference_number', ref)
                  .maybeSingle();

                if (error || !transaction) {
                  response = `Transaction not found: ${ref}\n\nPlease verify the reference number and try again.`;
                } else {
                  response = `
+===================================================================+
|           TRANSACTION RECORD DOCUMENT GENERATION                 |
+===================================================================+

Reference Number: ${transaction.reference_number}
Sender: ${transaction.sender_name}
Receiver: ${transaction.receiver_name}
Amount: ${transaction.currency} ${parseFloat(transaction.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
Date: ${new Date(transaction.created_at).toLocaleDateString()}
Status: ${transaction.status}

[✓] Generating transaction record PDF...
[✓] Verifying document integrity...
[✓] Saving to database...
[✓] Preparing download...

Transaction record will download automatically...`;

                  // Generate Transaction Record PDF
                  setTimeout(async () => {
                    try {
                      const pdfBlob = await generateTransactionRecordPDF(
                        {
                          reference_number: transaction.reference_number,
                          trn_reference: transaction.trn_number || `TRN-INTL-SWIFT-${new Date(transaction.created_at).toISOString().split('T')[0].replace(/-/g, '')}-${Math.floor(Math.random() * 90000000) + 10000000}`,
                          message_type: transaction.message_type,
                          amount: transaction.amount,
                          currency: transaction.currency,
                          receiver_account: transaction.receiver_account,
                          receiver_name: transaction.receiver_name,
                          description: transaction.description,
                          created_at: transaction.created_at,
                          approved_at: transaction.approved_at,
                          approved_by: transaction.approved_by,
                          status: transaction.status,
                          sender_account: transaction.sender_account,
                          receiver_swift: transaction.receiver_swift || transaction.receiver_bic || 'DEUTDEFFXXX',
                          receiver_bank: transaction.receiver_bank || 'International Bank'
                        },
                        { name: server.name, ip_address: server.ip_address },
                        userProfile
                      );

                      // Convert to base64 for storage
                      const reader = new FileReader();
                      reader.readAsDataURL(pdfBlob);
                      reader.onloadend = async () => {
                        const base64data = reader.result as string;
                        const docNumber = `TR${Date.now().toString().slice(-9)}`;

                        // Check if document already exists
                        const { data: existingDoc } = await supabase
                          .from('transaction_documents')
                          .select('id')
                          .eq('transaction_id', transaction.id)
                          .eq('document_type', 'transaction_record')
                          .maybeSingle();

                        if (!existingDoc) {
                          // Save to database
                          await supabase.from('transaction_documents').insert({
                            transaction_id: transaction.id,
                            document_type: 'transaction_record',
                            document_number: docNumber,
                            pdf_data: base64data,
                            generated_by: user.id,
                            server_id: server.id,
                            metadata: {
                              reference_number: transaction.reference_number,
                              amount: transaction.amount,
                              currency: transaction.currency,
                              generated_via: 'swift_pdf_command'
                            }
                          });
                        }
                      };

                      // Download the PDF
                      const link = document.createElement('a');
                      link.href = URL.createObjectURL(pdfBlob);
                      link.download = `Transaction_Record_${transaction.reference_number}.pdf`;
                      link.click();
                    } catch (pdfError) {
                      console.error('PDF generation error:', pdfError);
                    }
                  }, 1500);
                }
              }
            } catch (err) {
              response = `Error retrieving transaction: ${err instanceof Error ? err.message : 'Unknown error'}`;
            }
          }
        } else {
          response = `SWIFT command not recognized: ${swiftCmd}

Available SWIFT commands:
  swift balance       - View account balances
  swift accounts      - List all accounts
  swift transactions  - View transaction history
  swift send          - Send payment (MT103)
  swift mt103         - View MT103 format
  swift mt202         - View MT202 format
  swift status <ref>  - Check transaction status
  swift pdf <ref>     - Download transaction PDF
  swift verify        - Verify SWIFT connection

Type 'help' for all available commands.`;
        }
      } else if (command === 'dashboard') {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const { data: pendingTxs } = await supabase
              .from('swift_transactions')
              .select('*')
              .eq('user_id', user.id)
              .eq('server_id', server.id)
              .eq('status', 'PENDING')
              .order('created_at', { ascending: false })
              .limit(10);

            const { data: allTxs } = await supabase
              .from('swift_transactions')
              .select('status, amount, currency')
              .eq('user_id', user.id)
              .eq('server_id', server.id);

            const { data: messages } = await supabase
              .from('server_messages')
              .select('*')
              .eq('user_id', user.id)
              .eq('server_id', server.id)
              .eq('is_read', false)
              .order('created_at', { ascending: false })
              .limit(5);

            const pendingCount = pendingTxs?.length || 0;
            const messageCount = messages?.length || 0;

            const stats = {
              total: allTxs?.length || 0,
              pending: allTxs?.filter(tx => tx.status === 'PENDING').length || 0,
              approved: allTxs?.filter(tx => tx.status === 'APPROVED').length || 0,
              blocked: allTxs?.filter(tx => tx.status === 'BLOCKED').length || 0,
              refunded: allTxs?.filter(tx => tx.status === 'REFUNDED').length || 0
            };

            let txList = '';
            if (pendingTxs && pendingTxs.length > 0) {
              pendingTxs.forEach((tx, idx) => {
                const txAmount = parseFloat(tx.amount);
                const txTime = new Date(tx.created_at).toLocaleString('en-GB', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });
                txList += `| ${(idx + 1).toString().padStart(2)}. ${tx.reference_number.padEnd(21)} ${tx.currency} ${txAmount.toLocaleString('en-US', { minimumFractionDigits: 2 }).padStart(14)} |
|     To: ${tx.receiver_name.substring(0, 56).padEnd(56)} |
|     > tx approve ${tx.reference_number}  |  tx block ${tx.reference_number}${' '.repeat(Math.max(0, 8))} |
`;
              });
            } else {
              txList = '';
            }

            let msgList = '';
            if (messages && messages.length > 0) {
              messages.forEach((msg, idx) => {
                const msgTime = new Date(msg.created_at).toLocaleString('en-GB', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit'
                });
                msgList += `| ${(idx + 1).toString().padStart(2)}. [${msg.message_type.padEnd(11)}] ${msg.title.substring(0, 39).padEnd(39)} |
|     ${msg.message.substring(0, 61).padEnd(61)} |
|     > messages read ${msg.id}${' '.repeat(Math.max(0, 23 - msg.id.length))} |
`;
              });
            } else {
              msgList = '';
            }

            const currentTime = new Date().toLocaleString('en-GB', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit'
            });

            response = `
+===================================================================+
|                  SECURE SERVER CONTROL PANEL                     |
|                   ${server.name.substring(0, 36).padEnd(36)}         |
+===================================================================+
| SYSTEM INFORMATION                                               |
+-------------------------------------------------------------------+
| Server Identifier.....: ${server.name.substring(0, 37).padEnd(37)} |
| Network Address.......: ${(server.ip_address + ':' + server.port).padEnd(37)} |
| System Status.........: OPERATIONAL [OK]                         |
| Session Time..........: ${currentTime.padEnd(37)} |
| Security Level........: TIER-4 ENHANCED                          |
+-------------------------------------------------------------------+
| FINANCIAL OVERVIEW                                               |
+-------------------------------------------------------------------+
| Available Balance.....: ${serverCurrency} ${serverBalance.toLocaleString('en-US', { minimumFractionDigits: 2 }).padEnd(27)} |
| Currency..............: ${serverCurrency.padEnd(37)} |
| Account Status........: ACTIVE & VERIFIED [OK]                   |
| Last Balance Update...: ${currentTime.substring(0, 37).padEnd(37)} |
+-------------------------------------------------------------------+
| TRANSACTION ANALYTICS                                            |
+-------------------------------------------------------------------+
| Total Transactions....: ${stats.total.toString().padStart(3).padEnd(37)} |
| [PEND] Pending Auth...: ${stats.pending.toString().padStart(3).padEnd(37)} |
| [APRV] Approved.......: ${stats.approved.toString().padStart(3).padEnd(37)} |
| [BLCK] Declined.......: ${stats.blocked.toString().padStart(3).padEnd(37)} |
| [RFND] Refunded.......: ${stats.refunded.toString().padStart(3).padEnd(37)} |
+===================================================================+
| PENDING AUTHORIZATIONS (${pendingCount.toString().padStart(2)})                                  |
+===================================================================+
${txList || '| No transactions awaiting authorization                       |\n'}+===================================================================+
| SYSTEM NOTIFICATIONS (${messageCount.toString().padStart(2)})                                     |
+===================================================================+
${msgList || '| No unread notifications                                      |\n'}+===================================================================+
| AVAILABLE COMMAND OPERATIONS                                     |
+-------------------------------------------------------------------+
| Transaction Management:                                          |
|   > tx pending        View all pending authorizations            |
|   > tx approve <ref>  Authorize pending transaction              |
|   > tx block <ref>    Decline/block transaction                  |
|   > tx refund <ref>   Process transaction refund                 |
|                                                                  |
| Communication:                                                   |
|   > messages          View all system notifications              |
|   > messages read <id> Mark notification as read                 |
|                                                                  |
| SWIFT Operations:                                                |
|   > swift send         Initiate new wire transfer                |
|   > swift transactions View complete transaction history         |
|   > swift balance      Display account balances                  |
+===================================================================+`;
          }
        } catch (err) {
          response = `Error loading dashboard: ${err instanceof Error ? err.message : 'Unknown error'}`;
        }
      } else if (command === 'messages') {
        if (args[0] === 'read' && args[1]) {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { error } = await supabase
                .from('server_messages')
                .update({ is_read: true })
                .eq('id', args[1])
                .eq('user_id', user.id);

              if (error) {
                response = `Error marking message as read: ${error.message}`;
              } else {
                response = `Message ${args[1]} marked as read.`;
              }
            }
          } catch (err) {
            response = `Error: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        } else {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: messages } = await supabase
                .from('server_messages')
                .select('*')
                .eq('user_id', user.id)
                .eq('server_id', server.id)
                .order('created_at', { ascending: false })
                .limit(20);

              if (!messages || messages.length === 0) {
                response = `
+===================================================================+
|                    SERVER MESSAGES                               |
+===================================================================+

No messages found for this server.`;
              } else {
                let msgList = '';
                messages.forEach((msg, idx) => {
                  const readStatus = msg.is_read ? '[READ]' : '[NEW]';
                  const msgNum = `MESSAGE #${idx + 1} ${readStatus}`;
                  const msgDate = new Date(msg.created_at).toLocaleString();
                  msgList += `
+===================================================================+
| ${msgNum.padEnd(65)} |
+-------------------------------------------------------------------+
| Type: ${msg.message_type.padEnd(58)} |
| Title: ${msg.title.substring(0, 57).padEnd(57)} |
| Date: ${msgDate.padEnd(58)} |
+-------------------------------------------------------------------+
| ${msg.message.substring(0, 65).padEnd(65)} |
${msg.message.length > 65 ? `| ${msg.message.substring(65, 130).padEnd(65)} |\n` : ''}+-------------------------------------------------------------------+
| ACTIONS                                                           |
+-------------------------------------------------------------------+
| > messages read ${msg.id.padEnd(44)} |
+===================================================================+
`;
                });

                response = `
+===================================================================+
|                    SERVER MESSAGES (${messages.length})                          |
+===================================================================+
${msgList}
Use 'messages read <id>' to mark a message as read`;
              }
            }
          } catch (err) {
            response = `Error loading messages: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        }
      } else if (command === 'documents') {
        if (args[0] === 'download' && args[1]) {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: doc, error } = await supabase
                .from('transaction_documents')
                .select(`
                  *,
                  swift_transactions!inner(
                    reference_number,
                    receiver_name,
                    amount,
                    currency
                  )
                `)
                .eq('swift_transactions.reference_number', args[1])
                .maybeSingle();

              if (error || !doc) {
                response = `Document not found for reference: ${args[1]}`;
              } else {
                const link = document.createElement('a');
                link.href = doc.pdf_data;
                link.download = `${doc.document_type}_${doc.document_number}.pdf`;
                link.click();

                response = `
+===================================================================+
|              DOCUMENT DOWNLOAD INITIATED                         |
+===================================================================+

Document Number: ${doc.document_number}
Reference: ${args[1]}
Amount: ${doc.swift_transactions.currency} ${parseFloat(doc.swift_transactions.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
Generated: ${new Date(doc.generated_at).toLocaleString()}

The PDF document is being downloaded to your browser.`;
              }
            }
          } catch (err) {
            response = `Error downloading document: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        } else {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: documents } = await supabase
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
                .order('generated_at', { ascending: false })
                .limit(20);

              if (!documents || documents.length === 0) {
                response = `
+===================================================================+
|                  TRANSACTION DOCUMENTS                           |
+===================================================================+

No documents found. Documents are generated when transactions are approved.`;
              } else {
                let docList = '';
                documents.forEach((doc, idx) => {
                  const amount = parseFloat(doc.swift_transactions.amount).toLocaleString('en-US', { minimumFractionDigits: 2 });
                  const genDate = new Date(doc.generated_at).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  });
                  const docNum = `DOCUMENT #${idx + 1}`;
                  const docType = doc.document_type === 'debit_note' ? 'Debit Note' :
                                 doc.document_type === 'transaction_record' ? 'Transaction Record' : 'Document';

                  docList += `
+===================================================================+
| ${docNum.padEnd(65)} |
+-------------------------------------------------------------------+
| Type: ${docType.padEnd(58)} |
| Doc Number: ${doc.document_number.padEnd(52)} |
| Reference: ${doc.swift_transactions.reference_number.padEnd(53)} |
| Amount: ${(doc.swift_transactions.currency + ' ' + amount).padEnd(56)} |
| Beneficiary: ${doc.swift_transactions.receiver_name.substring(0, 49).padEnd(49)} |
| Generated: ${genDate.padEnd(53)} |
+-------------------------------------------------------------------+
| ACTIONS                                                           |
+-------------------------------------------------------------------+
| > documents download ${doc.swift_transactions.reference_number.padEnd(31)} |
+===================================================================+
`;
                });

                response = `
+===================================================================+
|              TRANSACTION DOCUMENTS (${documents.length})                         |
+===================================================================+
${docList}
Use 'documents download <ref>' to download a specific document`;
              }
            }
          } catch (err) {
            response = `Error loading documents: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        }
      } else if (command === 'tx') {
        const txCmd = args[0];
        if (txCmd === 'pending') {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: pendingTxs } = await supabase
                .from('swift_transactions')
                .select('*')
                .eq('user_id', user.id)
                .eq('server_id', server.id)
                .eq('status', 'PENDING')
                .order('created_at', { ascending: false });

              if (!pendingTxs || pendingTxs.length === 0) {
                response = `
+===================================================================+
|                  PENDING TRANSACTIONS                            |
+===================================================================+

No pending transactions.`;
              } else {
                let txList = '';
                pendingTxs.forEach((tx, idx) => {
                  const amount = parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 });
                  const txDate = new Date(tx.created_at).toLocaleString();
                  const txNum = `TRANSACTION #${idx + 1}`;
                  txList += `
+===================================================================+
| ${txNum.padEnd(65)} |
+-------------------------------------------------------------------+
| Reference: ${tx.reference_number.padEnd(50)} |
| Type: ${tx.message_type.padEnd(56)} |
| Amount: ${(tx.currency + ' ' + amount).padEnd(53)} |
| To: ${tx.receiver_name.substring(0, 56).padEnd(56)} |
| Account: ${tx.receiver_account.padEnd(52)} |
| Description: ${tx.description.substring(0, 50).padEnd(50)} |
| Date: ${txDate.padEnd(55)} |
| Status: [${tx.status}]${' '.repeat(54 - tx.status.length)} |
+-------------------------------------------------------------------+
| ACTIONS                                                           |
+-------------------------------------------------------------------+
| > tx approve ${tx.reference_number.padEnd(35)} - Approve      |
| > tx block ${tx.reference_number.padEnd(37)} - Block        |
+===================================================================+
`;
                });

                response = `
+===================================================================+
|              PENDING TRANSACTIONS (${pendingTxs.length})                          |
+===================================================================+
${txList}`;
              }
            }
          } catch (err) {
            response = `Error loading pending transactions: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        } else if (txCmd === 'approve' && args[1]) {
          const ref = args[1];
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: tx, error: fetchError } = await supabase
                .from('swift_transactions')
                .select('*')
                .eq('user_id', user.id)
                .eq('reference_number', ref)
                .maybeSingle();

              if (fetchError || !tx) {
                response = `Transaction not found: ${ref}`;
              } else if (tx.status !== 'PENDING') {
                response = `Transaction ${ref} cannot be approved. Current status: ${tx.status}`;
              } else {
                const { error: updateError } = await supabase
                  .from('swift_transactions')
                  .update({
                    status: 'APPROVED',
                    approved_at: new Date().toISOString(),
                    approved_by: credential?.username || 'user',
                    status_notes: `Approved via server dashboard by ${credential?.username || 'user'}`
                  })
                  .eq('id', tx.id);

                if (updateError) {
                  response = `Error approving transaction: ${updateError.message}`;
                } else {
                  try {
                    const { data: serverData } = await supabase
                      .from('servers')
                      .select('balance, currency')
                      .eq('id', server.id)
                      .maybeSingle();

                    const currentBalance = serverData ? parseFloat(serverData.balance) : 0;
                    const txAmount = parseFloat(tx.amount);
                    const previousBalance = currentBalance + txAmount;

                    const pdfBlob = await generateDebitNotePDF(
                      {
                        reference_number: tx.reference_number,
                        amount: tx.amount,
                        currency: tx.currency,
                        sender_account: tx.sender_account,
                        receiver_account: tx.receiver_account,
                        receiver_name: tx.receiver_name,
                        receiver_bank: tx.receiver_bank || 'International Bank',
                        receiver_swift: tx.receiver_swift || 'WIREINHBBXXX',
                        description: tx.description,
                        message_type: tx.message_type,
                        created_at: tx.created_at,
                        approved_at: new Date().toISOString()
                      },
                      { name: server.name, ip_address: server.ip_address },
                      currentBalance,
                      previousBalance
                    );

                    const reader = new FileReader();
                    reader.readAsDataURL(pdfBlob);
                    reader.onloadend = async () => {
                      const base64data = reader.result as string;
                      const docNumber = `DN${Date.now().toString().slice(-9)}`;

                      await supabase.from('transaction_documents').insert({
                        transaction_id: tx.id,
                        document_type: 'debit_note',
                        document_number: docNumber,
                        pdf_data: base64data,
                        generated_by: user.id,
                        server_id: server.id,
                        metadata: {
                          reference_number: ref,
                          amount: tx.amount,
                          currency: tx.currency,
                          approved_by: credential?.username || 'user'
                        }
                      });
                    };
                  } catch (pdfError) {
                    console.error('PDF generation error:', pdfError);
                  }

                  await supabase.from('server_messages').insert({
                    server_id: server.id,
                    user_id: user.id,
                    message_type: 'TRANSACTION',
                    title: 'Transaction Approved',
                    message: `Transaction ${ref} has been approved and will be processed. Amount: ${tx.currency} ${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}. Debit note generated.`,
                    metadata: { transaction_id: tx.id, reference_number: ref }
                  });

                  response = `
+===================================================================+
|              TRANSACTION APPROVED                                |
+===================================================================+

Reference: ${ref}
Amount: ${tx.currency} ${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
To: ${tx.receiver_name}
Status: APPROVED ✓
Approved by: ${credential?.username || 'user'}
Approved at: ${new Date().toLocaleString()}

Debit note has been generated and is available for download.
The transaction will now be processed through the SWIFT network.`;
                }
              }
            }
          } catch (err) {
            response = `Error approving transaction: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        } else if (txCmd === 'block' && args[1]) {
          const ref = args[1];
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: tx, error: fetchError } = await supabase
                .from('swift_transactions')
                .select('*')
                .eq('user_id', user.id)
                .eq('reference_number', ref)
                .maybeSingle();

              if (fetchError || !tx) {
                response = `Transaction not found: ${ref}`;
              } else if (tx.status !== 'PENDING') {
                response = `Transaction ${ref} cannot be blocked. Current status: ${tx.status}`;
              } else {
                const { error: updateError } = await supabase
                  .from('swift_transactions')
                  .update({
                    status: 'BLOCKED',
                    blocked_at: new Date().toISOString(),
                    blocked_by: credential?.username || 'user',
                    status_notes: `Blocked via server dashboard by ${credential?.username || 'user'}`
                  })
                  .eq('id', tx.id);

                if (updateError) {
                  response = `Error blocking transaction: ${updateError.message}`;
                } else {
                  const refundAmount = parseFloat(tx.amount);
                  const { data: serverData } = await supabase
                    .from('servers')
                    .select('balance')
                    .eq('id', server.id)
                    .maybeSingle();

                  if (serverData) {
                    const newBalance = parseFloat(serverData.balance) + refundAmount;
                    await supabase
                      .from('servers')
                      .update({
                        balance: newBalance,
                        balance_last_updated: new Date().toISOString()
                      })
                      .eq('id', server.id);

                    await loadServerBalance();
                  }

                  try {
                    const { data: serverData } = await supabase
                      .from('servers')
                      .select('balance, currency')
                      .eq('id', server.id)
                      .maybeSingle();

                    const pdfBlob = await generateTransactionRecordPDF(
                      {
                        ...tx,
                        status: 'BLOCKED',
                        blocked_at: new Date().toISOString(),
                        blocked_by: credential?.username || 'user'
                      },
                      { name: server.name, ip_address: server.ip_address },
                      userProfile
                    );

                    const reader = new FileReader();
                    reader.readAsDataURL(pdfBlob);
                    reader.onloadend = async () => {
                      const base64data = reader.result as string;
                      const docNumber = `TR${Date.now().toString().slice(-9)}`;

                      await supabase.from('transaction_documents').insert({
                        transaction_id: tx.id,
                        document_type: 'transaction_record',
                        document_number: docNumber,
                        pdf_data: base64data,
                        generated_by: user.id,
                        server_id: server.id,
                        metadata: {
                          reference_number: ref,
                          amount: tx.amount,
                          currency: tx.currency,
                          blocked_by: credential?.username || 'user'
                        }
                      });
                    };
                  } catch (pdfError) {
                    console.error('PDF generation error:', pdfError);
                  }

                  await supabase.from('server_messages').insert({
                    server_id: server.id,
                    user_id: user.id,
                    message_type: 'ALERT',
                    title: 'Transaction Blocked',
                    message: `Transaction ${ref} has been blocked and funds returned. Amount: ${tx.currency} ${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}. Transaction record generated.`,
                    metadata: { transaction_id: tx.id, reference_number: ref }
                  });

                  response = `
+===================================================================+
|              TRANSACTION BLOCKED                                 |
+===================================================================+

Reference: ${ref}
Amount: ${tx.currency} ${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
To: ${tx.receiver_name}
Status: BLOCKED ✗
Blocked by: ${credential?.username || 'user'}
Blocked at: ${new Date().toLocaleString()}

The transaction has been rejected and funds have been returned to your account.
Transaction record document has been generated.
New Balance: €${(await getServerBalance(server.id))?.balance.toLocaleString('de-DE', { minimumFractionDigits: 2 })} ${serverCurrency}`;
                }
              }
            }
          } catch (err) {
            response = `Error blocking transaction: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        } else if (txCmd === 'refund' && args[1]) {
          const ref = args[1];
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: tx, error: fetchError } = await supabase
                .from('swift_transactions')
                .select('*')
                .eq('user_id', user.id)
                .eq('reference_number', ref)
                .maybeSingle();

              if (fetchError || !tx) {
                response = `Transaction not found: ${ref}`;
              } else if (tx.status === 'REFUNDED') {
                response = `Transaction ${ref} has already been refunded.`;
              } else if (tx.status === 'BLOCKED') {
                response = `Transaction ${ref} is blocked. Funds already returned.`;
              } else {
                const { error: updateError } = await supabase
                  .from('swift_transactions')
                  .update({
                    status: 'REFUNDED',
                    refunded_at: new Date().toISOString(),
                    refunded_by: credential?.username || 'user',
                    status_notes: `Refunded via server dashboard by ${credential?.username || 'user'}`
                  })
                  .eq('id', tx.id);

                if (updateError) {
                  response = `Error processing refund: ${updateError.message}`;
                } else {
                  const refundAmount = parseFloat(tx.amount);
                  const { data: serverData } = await supabase
                    .from('servers')
                    .select('balance')
                    .eq('id', server.id)
                    .maybeSingle();

                  if (serverData) {
                    const newBalance = parseFloat(serverData.balance) + refundAmount;
                    await supabase
                      .from('servers')
                      .update({
                        balance: newBalance,
                        balance_last_updated: new Date().toISOString()
                      })
                      .eq('id', server.id);

                    await loadServerBalance();
                  }

                  try {
                    const { data: serverData } = await supabase
                      .from('servers')
                      .select('balance, currency')
                      .eq('id', server.id)
                      .maybeSingle();

                    const currentBalance = serverData ? parseFloat(serverData.balance) : 0;
                    const pdfBlob = await generateTransactionRecordPDF(
                      {
                        ...tx,
                        status: 'REFUNDED',
                        refunded_at: new Date().toISOString(),
                        refunded_by: credential?.username || 'user'
                      },
                      { name: server.name, ip_address: server.ip_address },
                      userProfile
                    );

                    const reader = new FileReader();
                    reader.readAsDataURL(pdfBlob);
                    reader.onloadend = async () => {
                      const base64data = reader.result as string;
                      const docNumber = `TR${Date.now().toString().slice(-9)}`;

                      await supabase.from('transaction_documents').insert({
                        transaction_id: tx.id,
                        document_type: 'transaction_record',
                        document_number: docNumber,
                        pdf_data: base64data,
                        generated_by: user.id,
                        server_id: server.id,
                        metadata: {
                          reference_number: ref,
                          amount: tx.amount,
                          currency: tx.currency,
                          refunded_by: credential?.username || 'user'
                        }
                      });
                    };
                  } catch (pdfError) {
                    console.error('PDF generation error:', pdfError);
                  }

                  await supabase.from('server_messages').insert({
                    server_id: server.id,
                    user_id: user.id,
                    message_type: 'TRANSACTION',
                    title: 'Transaction Refunded',
                    message: `Transaction ${ref} has been refunded. Amount: ${tx.currency} ${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}. Transaction record generated.`,
                    metadata: { transaction_id: tx.id, reference_number: ref }
                  });

                  response = `
+===================================================================+
|              TRANSACTION REFUNDED                                |
+===================================================================+

Reference: ${ref}
Amount: ${tx.currency} ${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
Original To: ${tx.receiver_name}
Status: REFUNDED ↩
Refunded by: ${credential?.username || 'user'}
Refunded at: ${new Date().toLocaleString()}

The transaction has been refunded and funds have been returned to your account.
Transaction record document has been generated.
New Balance: €${(await getServerBalance(server.id))?.balance.toLocaleString('de-DE', { minimumFractionDigits: 2 })} ${serverCurrency}`;
                }
              }
            }
          } catch (err) {
            response = `Error processing refund: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        } else if (txCmd === 'generate' && parts[2]) {
          const ref = parts[2].toUpperCase();
          try {
            const { data: tx } = await supabase
              .from('swift_transactions')
              .select('*')
              .eq('reference_number', ref)
              .maybeSingle();

            if (!tx) {
              response = `Transaction ${ref} not found.`;
            } else {
              try {
                const { data: serverData } = await supabase
                  .from('servers')
                  .select('balance, currency')
                  .eq('id', server.id)
                  .maybeSingle();

                const pdfBlob = await generateTransactionRecordPDF(
                  tx,
                  { name: server.name, ip_address: server.ip_address },
                  userProfile
                );

                const reader = new FileReader();
                reader.readAsDataURL(pdfBlob);
                reader.onloadend = async () => {
                  const base64data = reader.result as string;
                  const docNumber = `TR${Date.now().toString().slice(-9)}`;

                  await supabase.from('transaction_documents').insert({
                    transaction_id: tx.id,
                    document_type: 'transaction_record',
                    document_number: docNumber,
                    pdf_data: base64data,
                    generated_by: user.id,
                    server_id: server.id,
                    metadata: {
                      reference_number: ref,
                      amount: tx.amount,
                      currency: tx.currency,
                      generated_by: credential?.username || 'user'
                    }
                  });
                };

                response = `
+===================================================================+
|            TRANSACTION RECORD GENERATED                          |
+===================================================================+

Reference: ${ref}
Amount: ${tx.currency} ${parseFloat(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
Status: ${tx.status}
Document Number: TR${Date.now().toString().slice(-9)}

The transaction record PDF has been generated and is available in the Documents section.
It contains a QR code with all transaction details and a barcode for verification.`;
              } catch (pdfError) {
                response = `Error generating PDF: ${pdfError instanceof Error ? pdfError.message : 'Unknown error'}`;
              }
            }
          } catch (err) {
            response = `Error: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        } else if (txCmd === 'generate-all') {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const { data: allTxs } = await supabase
                .from('swift_transactions')
                .select('*')
                .eq('user_id', user.id)
                .eq('server_id', server.id)
                .order('created_at', { ascending: false });

              if (!allTxs || allTxs.length === 0) {
                response = `No transactions found.`;
              } else {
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
                      { name: server.name, ip_address: server.ip_address }
                    );

                    const reader = new FileReader();
                    reader.readAsDataURL(pdfBlob);
                    await new Promise<void>((resolve) => {
                      reader.onloadend = async () => {
                        const base64data = reader.result as string;
                        const docNumber = `TR${Date.now().toString().slice(-9)}${Math.floor(Math.random() * 1000)}`;

                        await supabase.from('transaction_documents').insert({
                          transaction_id: tx.id,
                          document_type: 'transaction_record',
                          document_number: docNumber,
                          pdf_data: base64data,
                          generated_by: user.id,
                          server_id: server.id,
                          metadata: {
                            reference_number: tx.reference_number,
                            amount: tx.amount,
                            currency: tx.currency,
                            status: tx.status
                          }
                        });
                        resolve();
                      };
                    });

                    generatedCount++;
                    await new Promise(resolve => setTimeout(resolve, 100));
                  } catch (pdfError) {
                    console.error(`PDF generation error for ${tx.reference_number}:`, pdfError);
                    errorCount++;
                  }
                }

                response = `
+===================================================================+
|          BULK PDF GENERATION COMPLETE                            |
+===================================================================+

Total transactions: ${allTxs.length}
PDFs generated: ${generatedCount}
Already existed: ${skippedCount}
Errors: ${errorCount}

All transaction record PDFs have been generated and are available
in the Documents section. Each contains a QR code with transaction
details and a barcode for verification.`;
              }
            }
          } catch (err) {
            response = `Error: ${err instanceof Error ? err.message : 'Unknown error'}`;
          }
        } else {
          response = `Transaction command not recognized: ${txCmd}

Available transaction commands:
  tx pending           - Show all pending transactions
  tx approve <ref>     - Approve a pending transaction
  tx block <ref>       - Block/reject a transaction
  tx refund <ref>      - Process a refund for a transaction
  tx generate <ref>    - Generate PDF document for any transaction
  tx generate-all      - Generate PDFs for all transactions (missing ones)

Type 'help' for all available commands.`;
        }
      } else if (command === 'exit') {
        setOutput(prev => [...prev, 'Connection closed.']);
        setTimeout(() => {
          onClose();
          setOutput([]);
          setIsConnected(false);
          setCurrentDir('~');
        }, 1000);
        setInput('');
        return;
      } else {
        response = `bash: ${command}: command not found\nType 'help' to see available commands.`;
      }

      const newPromptPath = currentDir === '~' ? '~' : currentDir;
      setOutput(prev => [...prev, response, '', `${credential?.username || 'user'}@${server.name}:${newPromptPath}$ `]);
      setInput('');
    }, 100);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 rounded-xl border border-slate-700 shadow-2xl w-full max-w-4xl max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-lg flex items-center justify-center">
              <Terminal className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">{server.name}</h3>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {credential?.username || 'unknown'}
                </span>
                <span>@</span>
                <span>{server.ip_address}:{server.port}</span>
                <span className="flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  {credential?.auth_type || 'none'}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          ref={terminalRef}
          className="flex-1 p-4 font-mono text-sm text-emerald-400 bg-black/50 overflow-y-auto"
        >
          {output.map((line, index) => (
            <div key={index} className="whitespace-pre-wrap">
              {line}
            </div>
          ))}
          {isAuthenticating && (
            <form onSubmit={handlePasswordSubmit} className="inline">
              <input
                ref={passwordRef}
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="bg-transparent border-none outline-none text-emerald-400 w-full"
                autoFocus
              />
            </form>
          )}
          {isConnected && (
            <form onSubmit={handleCommand} className="inline">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="bg-transparent border-none outline-none text-emerald-400 w-full"
                autoFocus
                placeholder="Type 'help' for available commands..."
              />
            </form>
          )}
        </div>

        <div className="p-3 border-t border-slate-700 bg-slate-800/50">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center gap-4">
              <span className={`flex items-center gap-1 ${isConnected ? 'text-emerald-400' : isAuthenticating ? 'text-amber-400' : 'text-slate-400'}`}>
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-400' : isAuthenticating ? 'bg-amber-400' : 'bg-slate-400'} animate-pulse`}></div>
                {isConnected ? 'Connected' : isAuthenticating ? 'Authenticating...' : 'Connecting...'}
              </span>
              <span>Secure Shell (SSH)</span>
            </div>
            <span>{isConnected ? "Type 'exit' to close connection" : isAuthenticating ? 'Enter password to authenticate' : 'Establishing connection...'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
