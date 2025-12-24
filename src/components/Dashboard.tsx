import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { ServerPanel } from './ServerPanel';
import { DomainInventory } from './DomainInventory';
import { InfrastructureDocs } from './InfrastructureDocs';
import { TransactionDocuments } from './TransactionDocuments';
import { Profile } from './Profile';
import {
  Send,
  Inbox,
  Shield,
  TrendingUp,
  Users,
  LogOut,
  Building2,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  Server,
  Globe,
  FileText,
  User
} from 'lucide-react';

interface Message {
  id: string;
  message_type: string;
  reference_number: string;
  amount: number | null;
  currency: string;
  status: string;
  created_at: string;
  sender_institution: { name: string; bic_code: string } | null;
  receiver_institution: { name: string; bic_code: string } | null;
}

interface Stats {
  totalMessages: number;
  sentMessages: number;
  receivedMessages: number;
  pendingMessages: number;
}

export function Dashboard() {
  const { profile, signOut, logAudit } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalMessages: 0,
    sentMessages: 0,
    receivedMessages: 0,
    pendingMessages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'inbox' | 'sent' | 'servers' | 'domains' | 'documents' | 'docs' | 'profile'>('inbox');

  useEffect(() => {
    fetchMessages();
    fetchStats();
  }, [profile, activeTab]);

  const fetchMessages = async () => {
    if (!profile) return;

    setLoading(true);
    try {
      const query = supabase
        .from('messages')
        .select(`
          *,
          sender_institution:sender_institution_id(name, bic_code),
          receiver_institution:receiver_institution_id(name, bic_code)
        `)
        .order('created_at', { ascending: false })
        .limit(20);

      if (activeTab === 'inbox') {
        query.eq('receiver_institution_id', profile.institution_id);
      } else {
        query.eq('sender_institution_id', profile.institution_id);
      }

      const { data, error } = await query;

      if (error) throw error;
      setMessages(data || []);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    if (!profile) return;

    try {
      const { data: sent } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('sender_institution_id', profile.institution_id);

      const { data: received } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('receiver_institution_id', profile.institution_id);

      const { data: pending } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('sender_institution_id', profile.institution_id)
        .eq('status', 'pending');

      setStats({
        totalMessages: (sent?.length || 0) + (received?.length || 0),
        sentMessages: sent?.length || 0,
        receivedMessages: received?.length || 0,
        pendingMessages: pending?.length || 0,
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleSignOut = async () => {
    await logAudit('logout', 'user', profile?.id);
    await signOut();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent':
        return <CheckCircle className="w-4 h-4 text-emerald-400" />;
      case 'received':
        return <CheckCircle className="w-4 h-4 text-teal-400" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-amber-400" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-400" />;
      default:
        return <AlertCircle className="w-4 h-4 text-slate-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'sent':
        return 'bg-emerald-900/30 text-emerald-400 border-emerald-500/30';
      case 'received':
        return 'bg-teal-900/30 text-teal-400 border-teal-500/30';
      case 'pending':
        return 'bg-amber-900/30 text-amber-400 border-amber-500/30';
      case 'failed':
        return 'bg-red-900/30 text-red-400 border-red-500/30';
      default:
        return 'bg-slate-900/30 text-slate-400 border-slate-500/30';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <nav className="bg-slate-800/50 border-b border-slate-700 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center shadow-lg">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">SWIFT Global Network</h1>
                <p className="text-xs text-slate-400">Secure Financial Messaging Platform</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-medium text-white">{profile?.full_name}</p>
                <p className="text-xs text-slate-400 capitalize">{profile?.role}</p>
              </div>
              <button
                onClick={handleSignOut}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-all"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <Building2 className="w-8 h-8 text-emerald-400" />
              <span className="text-2xl font-bold text-white">{stats.totalMessages}</span>
            </div>
            <p className="text-slate-400 text-sm">Total Messages</p>
          </div>

          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <Send className="w-8 h-8 text-teal-400" />
              <span className="text-2xl font-bold text-white">{stats.sentMessages}</span>
            </div>
            <p className="text-slate-400 text-sm">Sent Messages</p>
          </div>

          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <Inbox className="w-8 h-8 text-blue-400" />
              <span className="text-2xl font-bold text-white">{stats.receivedMessages}</span>
            </div>
            <p className="text-slate-400 text-sm">Received Messages</p>
          </div>

          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <Clock className="w-8 h-8 text-amber-400" />
              <span className="text-2xl font-bold text-white">{stats.pendingMessages}</span>
            </div>
            <p className="text-slate-400 text-sm">Pending</p>
          </div>
        </div>

        <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-lg">
          <div className="border-b border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">
                {activeTab === 'servers' ? 'Server Management' :
                 activeTab === 'domains' ? 'Domain Inventory' :
                 activeTab === 'documents' ? 'Transaction Documents' :
                 activeTab === 'docs' ? 'Documentation' :
                 activeTab === 'profile' ? 'Profile Settings' : 'Messages'}
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab('inbox')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    activeTab === 'inbox'
                      ? 'bg-emerald-500 text-white shadow-lg'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <Inbox className="w-4 h-4 inline mr-2" />
                  Inbox
                </button>
                <button
                  onClick={() => setActiveTab('sent')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    activeTab === 'sent'
                      ? 'bg-emerald-500 text-white shadow-lg'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <Send className="w-4 h-4 inline mr-2" />
                  Sent
                </button>
                <button
                  onClick={() => setActiveTab('servers')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    activeTab === 'servers'
                      ? 'bg-emerald-500 text-white shadow-lg'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <Server className="w-4 h-4 inline mr-2" />
                  Servers
                </button>
                <button
                  onClick={() => setActiveTab('domains')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    activeTab === 'domains'
                      ? 'bg-emerald-500 text-white shadow-lg'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <Globe className="w-4 h-4 inline mr-2" />
                  Domains
                </button>
                <button
                  onClick={() => setActiveTab('documents')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    activeTab === 'documents'
                      ? 'bg-emerald-500 text-white shadow-lg'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <FileText className="w-4 h-4 inline mr-2" />
                  Documents
                </button>
                <button
                  onClick={() => setActiveTab('docs')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    activeTab === 'docs'
                      ? 'bg-emerald-500 text-white shadow-lg'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <FileText className="w-4 h-4 inline mr-2" />
                  Docs
                </button>
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    activeTab === 'profile'
                      ? 'bg-emerald-500 text-white shadow-lg'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  <User className="w-4 h-4 inline mr-2" />
                  Profile
                </button>
              </div>
            </div>
          </div>

          <div className="p-6">
            {activeTab === 'servers' ? (
              <ServerPanel />
            ) : activeTab === 'domains' ? (
              <DomainInventory />
            ) : activeTab === 'documents' ? (
              <TransactionDocuments />
            ) : activeTab === 'docs' ? (
              <InfrastructureDocs />
            ) : activeTab === 'profile' ? (
              <Profile />
            ) : loading ? (
              <div className="text-center py-12">
                <div className="inline-block w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-slate-400 mt-4">Loading messages...</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-12">
                <Inbox className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                <p className="text-slate-400">No messages found</p>
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className="bg-slate-900/50 border border-slate-700 rounded-lg p-4 hover:border-emerald-500/50 transition-all"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="font-mono text-sm font-semibold text-emerald-400">
                            {message.message_type}
                          </span>
                          <span className="text-xs text-slate-500">
                            {message.reference_number}
                          </span>
                          <span className={`px-2 py-1 rounded-md text-xs font-medium border flex items-center gap-1 ${getStatusColor(message.status)}`}>
                            {getStatusIcon(message.status)}
                            {message.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-slate-500">From</p>
                            <p className="text-white font-medium">
                              {message.sender_institution?.name || 'Unknown'}
                            </p>
                            <p className="text-xs text-slate-400">
                              {message.sender_institution?.bic_code}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">To</p>
                            <p className="text-white font-medium">
                              {message.receiver_institution?.name || 'Unknown'}
                            </p>
                            <p className="text-xs text-slate-400">
                              {message.receiver_institution?.bic_code}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        {message.amount && (
                          <p className="text-lg font-bold text-white">
                            {message.currency} {message.amount.toLocaleString()}
                          </p>
                        )}
                        <p className="text-xs text-slate-500">
                          {new Date(message.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
