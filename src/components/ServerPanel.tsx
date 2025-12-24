import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { TerminalModal } from './TerminalModal';
import { AddServerForm } from './AddServerForm';
import { EditServerForm } from './EditServerForm';
import {
  Server,
  Activity,
  Globe,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Wrench,
  LogIn,
  Terminal,
  Key,
  Plus,
  Edit,
  Link as LinkIcon
} from 'lucide-react';

function ServerDomains({ serverId }: { serverId: string }) {
  const [domains, setDomains] = useState<Array<{ domain_name: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDomains();
  }, [serverId]);

  const fetchDomains = async () => {
    try {
      const { data, error } = await supabase
        .from('domains')
        .select('domain_name')
        .eq('server_id', serverId)
        .eq('is_active', true)
        .limit(3);

      if (error) throw error;
      setDomains(data || []);
    } catch (error) {
      console.error('Error fetching domains:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || domains.length === 0) return null;

  return (
    <div className="flex items-center gap-2 text-xs text-slate-500">
      <LinkIcon className="w-3 h-3" />
      <span>
        {domains.map(d => d.domain_name).join(', ')}
        {domains.length >= 3 && '...'}
      </span>
    </div>
  );
}

interface ServerData {
  id: string;
  name: string;
  ip_address: string;
  location: string;
  server_type: string;
  status: string;
  port: number;
  protocol: string;
  last_connected: string | null;
  is_active: boolean;
  created_at: string;
}

interface Credential {
  id: string;
  username: string;
  auth_type: string;
}

interface Connection {
  id: string;
  server: { name: string; ip_address: string } | null;
  connected_at: string;
  disconnected_at: string | null;
  connection_type: string;
  status: string;
}

export function ServerPanel() {
  const { profile, logAudit } = useAuth();
  const [servers, setServers] = useState<ServerData[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [credentials, setCredentials] = useState<Record<string, Credential>>({});
  const [loading, setLoading] = useState(true);
  const [selectedServer, setSelectedServer] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<string>('');
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [activeServer, setActiveServer] = useState<ServerData | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingServerId, setEditingServerId] = useState<string | null>(null);

  useEffect(() => {
    fetchServers();
    fetchConnections();
    fetchCredentials();
  }, [profile]);

  const fetchServers = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('servers')
        .select('*')
        .eq('institution_id', profile.institution_id)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setServers(data || []);
    } catch (error) {
      console.error('Error fetching servers:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchConnections = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('server_connections')
        .select(`
          *,
          server:server_id(name, ip_address)
        `)
        .eq('user_id', profile.id)
        .order('connected_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setConnections(data || []);
    } catch (error) {
      console.error('Error fetching connections:', error);
    }
  };

  const fetchCredentials = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('server_credentials')
        .select('id, server_id, username, auth_type')
        .eq('is_active', true);

      if (error) throw error;

      const credMap: Record<string, Credential> = {};
      data?.forEach(cred => {
        credMap[cred.server_id] = {
          id: cred.id,
          username: cred.username,
          auth_type: cred.auth_type
        };
      });
      setCredentials(credMap);
    } catch (error) {
      console.error('Error fetching credentials:', error);
    }
  };

  const handleConnect = async (server: ServerData) => {
    if (!profile) return;

    const credential = credentials[server.id];
    if (!credential) {
      setConnectionStatus('No credentials configured for this server');
      setTimeout(() => setConnectionStatus(''), 3000);
      return;
    }

    setSelectedServer(server.id);
    setConnectionStatus('Establishing secure connection...');

    try {
      const { data, error } = await supabase
        .from('server_connections')
        .insert({
          server_id: server.id,
          user_id: profile.id,
          connection_type: profile.role === 'admin' ? 'admin' : 'monitor',
          status: 'active',
        })
        .select()
        .single();

      if (error) throw error;

      await supabase
        .from('servers')
        .update({
          last_connected: new Date().toISOString(),
          status: 'online'
        })
        .eq('id', server.id);

      await logAudit('server_connect', 'server', server.id, {
        server_name: server.name,
        server_ip: server.ip_address,
        connection_id: data.id
      });

      setConnectionStatus('');
      setSelectedServer(null);
      setActiveServer(server);
      setTerminalOpen(true);

      fetchServers();
      fetchConnections();
    } catch (error: any) {
      console.error('Error connecting to server:', error);
      setConnectionStatus(`Connection failed: ${error.message}`);
      setTimeout(() => {
        setConnectionStatus('');
        setSelectedServer(null);
      }, 3000);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
        return <CheckCircle className="w-5 h-5 text-emerald-400" />;
      case 'offline':
        return <XCircle className="w-5 h-5 text-slate-400" />;
      case 'maintenance':
        return <Wrench className="w-5 h-5 text-amber-400" />;
      case 'error':
        return <AlertTriangle className="w-5 h-5 text-red-400" />;
      default:
        return <Activity className="w-5 h-5 text-slate-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'bg-emerald-900/30 text-emerald-400 border-emerald-500/30';
      case 'offline':
        return 'bg-slate-900/30 text-slate-400 border-slate-500/30';
      case 'maintenance':
        return 'bg-amber-900/30 text-amber-400 border-amber-500/30';
      case 'error':
        return 'bg-red-900/30 text-red-400 border-red-500/30';
      default:
        return 'bg-slate-900/30 text-slate-400 border-slate-500/30';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'gateway':
        return 'bg-blue-900/30 text-blue-400 border-blue-500/30';
      case 'processing':
        return 'bg-purple-900/30 text-purple-400 border-purple-500/30';
      case 'backup':
        return 'bg-orange-900/30 text-orange-400 border-orange-500/30';
      case 'archive':
        return 'bg-teal-900/30 text-teal-400 border-teal-500/30';
      default:
        return 'bg-slate-900/30 text-slate-400 border-slate-500/30';
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 mt-4">Loading servers...</p>
      </div>
    );
  }

  return (
    <>
      {showAddForm && (
        <AddServerForm
          onClose={() => setShowAddForm(false)}
          onSuccess={() => {
            fetchServers();
            fetchCredentials();
          }}
        />
      )}
      {editingServerId && (
        <EditServerForm
          serverId={editingServerId}
          onClose={() => setEditingServerId(null)}
          onSuccess={() => {
            fetchServers();
            fetchCredentials();
          }}
        />
      )}
      <TerminalModal
        isOpen={terminalOpen}
        onClose={() => {
          setTerminalOpen(false);
          setActiveServer(null);
        }}
        server={activeServer ? {
          id: activeServer.id,
          name: activeServer.name,
          ip_address: activeServer.ip_address,
          port: activeServer.port
        } : { id: '', name: '', ip_address: '', port: 22 }}
        credential={activeServer ? credentials[activeServer.id] : null}
      />
      <div className="space-y-6">
      <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-lg">
        <div className="border-b border-slate-700 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Server className="w-6 h-6 text-emerald-400" />
              <h2 className="text-xl font-bold text-white">Server Infrastructure</h2>
            </div>
            <button
              onClick={() => setShowAddForm(true)}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-medium rounded-lg transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Server
            </button>
          </div>
        </div>

        <div className="p-6">
          {connectionStatus && (
            <div className="mb-6 p-4 bg-slate-900/50 border border-emerald-500/50 rounded-lg text-emerald-400">
              <p className="text-sm">{connectionStatus}</p>
            </div>
          )}

          {servers.length === 0 ? (
            <div className="text-center py-12">
              <Server className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No servers configured</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {servers.map((server) => (
                <div
                  key={server.id}
                  className="bg-slate-900/50 border border-slate-700 rounded-lg p-5 hover:border-emerald-500/50 transition-all"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-lg font-semibold text-white">{server.name}</h3>
                        <span className={`px-2 py-1 rounded-md text-xs font-medium border flex items-center gap-1 ${getStatusColor(server.status)}`}>
                          {getStatusIcon(server.status)}
                          {server.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
                        <Terminal className="w-4 h-4" />
                        <span className="font-mono">{server.ip_address}:{server.port}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
                        <Globe className="w-4 h-4" />
                        <span>{server.location}</span>
                      </div>
                      <ServerDomains serverId={server.id} />
                    </div>
                    <span className={`px-3 py-1 rounded-md text-xs font-medium border ${getTypeColor(server.server_type)}`}>
                      {server.server_type}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-700">
                    <div className="text-xs text-slate-500">
                      {server.last_connected ? (
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Last: {new Date(server.last_connected).toLocaleString()}
                        </div>
                      ) : (
                        <span>Never connected</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {credentials[server.id] && (
                        <div className="flex items-center gap-1 text-xs text-slate-400">
                          <Key className="w-3 h-3" />
                          {credentials[server.id].username}
                        </div>
                      )}
                      <button
                        onClick={() => setEditingServerId(server.id)}
                        className="px-3 py-2 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-all flex items-center gap-2"
                      >
                        <Edit className="w-4 h-4" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleConnect(server)}
                        disabled={selectedServer === server.id || !credentials[server.id]}
                        className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        <Terminal className="w-4 h-4" />
                        {credentials[server.id] ? 'Connect' : 'No Credentials'}
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-700">
                    <p className="text-xs text-slate-500">
                      Protocol: <span className="text-slate-400 font-mono">{server.protocol}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-lg">
        <div className="border-b border-slate-700 p-6">
          <h3 className="text-lg font-bold text-white">Recent Connections</h3>
        </div>

        <div className="p-6">
          {connections.length === 0 ? (
            <div className="text-center py-8">
              <Activity className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">No connection history</p>
            </div>
          ) : (
            <div className="space-y-2">
              {connections.map((conn) => (
                <div
                  key={conn.id}
                  className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg border border-slate-700"
                >
                  <div className="flex items-center gap-3">
                    <Activity className="w-5 h-5 text-emerald-400" />
                    <div>
                      <p className="text-sm font-medium text-white">
                        {conn.server?.name || 'Unknown Server'}
                      </p>
                      <p className="text-xs text-slate-400 font-mono">
                        {conn.server?.ip_address}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">
                      {new Date(conn.connected_at).toLocaleString()}
                    </p>
                    <span className={`text-xs px-2 py-1 rounded ${
                      conn.status === 'active' ? 'bg-emerald-900/30 text-emerald-400' : 'bg-slate-700 text-slate-400'
                    }`}>
                      {conn.connection_type}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
    </>
  );
}
