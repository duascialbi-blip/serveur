import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  Globe,
  Plus,
  Edit,
  Trash2,
  Shield,
  Clock,
  AlertTriangle,
  CheckCircle,
  Server,
  ExternalLink
} from 'lucide-react';

interface Domain {
  id: string;
  server_id: string | null;
  domain_name: string;
  domain_type: string;
  is_active: boolean;
  ssl_enabled: boolean;
  ssl_expires_at: string | null;
  dns_provider: string | null;
  registrar: string | null;
  registered_at: string | null;
  expires_at: string | null;
  notes: string | null;
  created_at: string;
  server?: { name: string; ip_address: string } | null;
}

interface ServerOption {
  id: string;
  name: string;
  ip_address: string;
}

export function DomainInventory() {
  const { profile, logAudit } = useAuth();
  const [domains, setDomains] = useState<Domain[]>([]);
  const [servers, setServers] = useState<ServerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    server_id: '',
    domain_name: '',
    domain_type: 'primary',
    is_active: true,
    ssl_enabled: false,
    ssl_expires_at: '',
    dns_provider: '',
    registrar: '',
    registered_at: '',
    expires_at: '',
    notes: ''
  });

  useEffect(() => {
    fetchDomains();
    fetchServers();
  }, [profile]);

  const fetchDomains = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('domains')
        .select(`
          *,
          server:server_id(name, ip_address)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDomains(data || []);
    } catch (error) {
      console.error('Error fetching domains:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchServers = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('servers')
        .select('id, name, ip_address')
        .eq('institution_id', profile.institution_id)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setServers(data || []);
    } catch (error) {
      console.error('Error fetching servers:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    try {
      const payload = {
        ...formData,
        server_id: formData.server_id || null,
        ssl_expires_at: formData.ssl_expires_at || null,
        dns_provider: formData.dns_provider || null,
        registrar: formData.registrar || null,
        registered_at: formData.registered_at || null,
        expires_at: formData.expires_at || null,
        notes: formData.notes || null,
        created_by: profile.id
      };

      if (editingId) {
        const { error } = await supabase
          .from('domains')
          .update(payload)
          .eq('id', editingId);

        if (error) throw error;

        await logAudit('domain_update', 'domain', editingId, {
          domain_name: formData.domain_name
        });
      } else {
        const { error } = await supabase
          .from('domains')
          .insert(payload);

        if (error) throw error;

        await logAudit('domain_create', 'domain', null, {
          domain_name: formData.domain_name
        });
      }

      resetForm();
      fetchDomains();
    } catch (error: any) {
      console.error('Error saving domain:', error);
      alert(error.message);
    }
  };

  const handleEdit = (domain: Domain) => {
    setEditingId(domain.id);
    setFormData({
      server_id: domain.server_id || '',
      domain_name: domain.domain_name,
      domain_type: domain.domain_type,
      is_active: domain.is_active,
      ssl_enabled: domain.ssl_enabled,
      ssl_expires_at: domain.ssl_expires_at ? domain.ssl_expires_at.split('T')[0] : '',
      dns_provider: domain.dns_provider || '',
      registrar: domain.registrar || '',
      registered_at: domain.registered_at ? domain.registered_at.split('T')[0] : '',
      expires_at: domain.expires_at ? domain.expires_at.split('T')[0] : '',
      notes: domain.notes || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string, domainName: string) => {
    if (!confirm(`Delete domain "${domainName}"?`)) return;

    try {
      const { error } = await supabase
        .from('domains')
        .delete()
        .eq('id', id);

      if (error) throw error;

      await logAudit('domain_delete', 'domain', id, { domain_name: domainName });
      fetchDomains();
    } catch (error: any) {
      console.error('Error deleting domain:', error);
      alert(error.message);
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      server_id: '',
      domain_name: '',
      domain_type: 'primary',
      is_active: true,
      ssl_enabled: false,
      ssl_expires_at: '',
      dns_provider: '',
      registrar: '',
      registered_at: '',
      expires_at: '',
      notes: ''
    });
  };

  const isSSLExpiringSoon = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    const daysUntilExpiry = Math.floor((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return daysUntilExpiry <= 30;
  };

  const getDomainTypeColor = (type: string) => {
    switch (type) {
      case 'primary':
        return 'bg-emerald-900/30 text-emerald-400 border-emerald-500/30';
      case 'subdomain':
        return 'bg-blue-900/30 text-blue-400 border-blue-500/30';
      case 'alias':
        return 'bg-teal-900/30 text-teal-400 border-teal-500/30';
      case 'redirect':
        return 'bg-amber-900/30 text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-900/30 text-slate-400 border-slate-500/30';
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 mt-4">Loading domains...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-lg">
        <div className="border-b border-slate-700 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Globe className="w-6 h-6 text-emerald-400" />
              <h2 className="text-xl font-bold text-white">Domain Inventory</h2>
            </div>
            {!showForm && (
              <button
                onClick={() => setShowForm(true)}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-medium rounded-lg transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Domain
              </button>
            )}
          </div>
        </div>

        <div className="p-6">
          {showForm && (
            <form onSubmit={handleSubmit} className="mb-6 bg-slate-900/50 border border-slate-700 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-white mb-4">
                {editingId ? 'Edit Domain' : 'Add New Domain'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Domain Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.domain_name}
                    onChange={(e) => setFormData({ ...formData, domain_name: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Linked Server
                  </label>
                  <select
                    value={formData.server_id}
                    onChange={(e) => setFormData({ ...formData, server_id: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">None</option>
                    {servers.map((server) => (
                      <option key={server.id} value={server.id}>
                        {server.name} ({server.ip_address})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Domain Type
                  </label>
                  <select
                    value={formData.domain_type}
                    onChange={(e) => setFormData({ ...formData, domain_type: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="primary">Primary</option>
                    <option value="subdomain">Subdomain</option>
                    <option value="alias">Alias</option>
                    <option value="redirect">Redirect</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    DNS Provider
                  </label>
                  <input
                    type="text"
                    value={formData.dns_provider}
                    onChange={(e) => setFormData({ ...formData, dns_provider: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Cloudflare, Route53, etc."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Registrar
                  </label>
                  <input
                    type="text"
                    value={formData.registrar}
                    onChange={(e) => setFormData({ ...formData, registrar: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="GoDaddy, Namecheap, etc."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Domain Expires
                  </label>
                  <input
                    type="date"
                    value={formData.expires_at}
                    onChange={(e) => setFormData({ ...formData, expires_at: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    SSL Expires
                  </label>
                  <input
                    type="date"
                    value={formData.ssl_expires_at}
                    onChange={(e) => setFormData({ ...formData, ssl_expires_at: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.ssl_enabled}
                      onChange={(e) => setFormData({ ...formData, ssl_enabled: e.target.checked })}
                      className="w-4 h-4 text-emerald-500 bg-slate-800 border-slate-600 rounded focus:ring-emerald-500"
                    />
                    <span className="text-sm text-slate-300">SSL Enabled</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="w-4 h-4 text-emerald-500 bg-slate-800 border-slate-600 rounded focus:ring-emerald-500"
                    />
                    <span className="text-sm text-slate-300">Active</span>
                  </label>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Notes
                  </label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Additional notes about this domain..."
                  />
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-medium rounded-lg transition-all"
                >
                  {editingId ? 'Update' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white font-medium rounded-lg transition-all"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {domains.length === 0 ? (
            <div className="text-center py-12">
              <Globe className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">No domains configured</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {domains.map((domain) => (
                <div
                  key={domain.id}
                  className="bg-slate-900/50 border border-slate-700 rounded-lg p-5 hover:border-emerald-500/50 transition-all"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <a
                          href={`https://${domain.domain_name}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-lg font-semibold text-white hover:text-emerald-400 transition-colors flex items-center gap-2"
                        >
                          {domain.domain_name}
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <span className={`px-2 py-1 rounded-md text-xs font-medium border ${getDomainTypeColor(domain.domain_type)}`}>
                          {domain.domain_type}
                        </span>
                        {domain.is_active ? (
                          <CheckCircle className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <Clock className="w-5 h-5 text-slate-400" />
                        )}
                        {domain.ssl_enabled && (
                          <Shield className={`w-5 h-5 ${isSSLExpiringSoon(domain.ssl_expires_at) ? 'text-amber-400' : 'text-emerald-400'}`} />
                        )}
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        {domain.server && (
                          <div>
                            <p className="text-slate-500 flex items-center gap-1">
                              <Server className="w-3 h-3" />
                              Server
                            </p>
                            <p className="text-white font-medium">{domain.server.name}</p>
                            <p className="text-xs text-slate-400 font-mono">{domain.server.ip_address}</p>
                          </div>
                        )}
                        {domain.dns_provider && (
                          <div>
                            <p className="text-slate-500">DNS Provider</p>
                            <p className="text-white">{domain.dns_provider}</p>
                          </div>
                        )}
                        {domain.registrar && (
                          <div>
                            <p className="text-slate-500">Registrar</p>
                            <p className="text-white">{domain.registrar}</p>
                          </div>
                        )}
                        {domain.expires_at && (
                          <div>
                            <p className="text-slate-500">Domain Expires</p>
                            <p className="text-white">{new Date(domain.expires_at).toLocaleDateString()}</p>
                          </div>
                        )}
                        {domain.ssl_expires_at && (
                          <div>
                            <p className="text-slate-500 flex items-center gap-1">
                              <Shield className="w-3 h-3" />
                              SSL Expires
                            </p>
                            <p className={`font-medium ${isSSLExpiringSoon(domain.ssl_expires_at) ? 'text-amber-400' : 'text-white'}`}>
                              {new Date(domain.ssl_expires_at).toLocaleDateString()}
                            </p>
                            {isSSLExpiringSoon(domain.ssl_expires_at) && (
                              <p className="text-xs text-amber-400 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Expiring soon
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {domain.notes && (
                        <div className="mt-3 pt-3 border-t border-slate-700">
                          <p className="text-sm text-slate-400">{domain.notes}</p>
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 ml-4">
                      <button
                        onClick={() => handleEdit(domain)}
                        className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-lg transition-all"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(domain.id, domain.domain_name)}
                        className="p-2 text-red-400 hover:bg-red-900/30 rounded-lg transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
