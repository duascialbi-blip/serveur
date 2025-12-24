import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Server, X, AlertCircle, Save } from 'lucide-react';

interface EditServerFormProps {
  serverId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function EditServerForm({ serverId, onClose, onSuccess }: EditServerFormProps) {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [loadingData, setLoadingData] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    ip_address: '',
    port: 22,
    location: '',
    server_type: 'gateway',
    protocol: 'SSH',
    username: '',
    password: '',
    auth_type: 'password'
  });

  useEffect(() => {
    loadServerData();
  }, [serverId]);

  const loadServerData = async () => {
    try {
      const { data: server, error: serverError } = await supabase
        .from('servers')
        .select('*')
        .eq('id', serverId)
        .single();

      if (serverError) throw serverError;

      const { data: credential, error: credError } = await supabase
        .from('server_credentials')
        .select('username, auth_type')
        .eq('server_id', serverId)
        .eq('is_active', true)
        .maybeSingle();

      if (credError) throw credError;

      setFormData({
        name: server.name,
        ip_address: server.ip_address,
        port: server.port,
        location: server.location,
        server_type: server.server_type,
        protocol: server.protocol,
        username: credential?.username || '',
        password: '',
        auth_type: credential?.auth_type || 'password'
      });
    } catch (err: any) {
      setError(err.message || 'Failed to load server data');
    } finally {
      setLoadingData(false);
    }
  };

  const validateUsername = (username: string): boolean => {
    const bannedUsernames = ['root', 'admin', 'administrator', 'sudo', 'superuser'];
    return !bannedUsernames.includes(username.toLowerCase().trim());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    if (!validateUsername(formData.username)) {
      setError('Security Policy: Cannot use privileged accounts (root, admin, administrator, sudo). Please use a service account username.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { error: serverError } = await supabase
        .from('servers')
        .update({
          name: formData.name,
          ip_address: formData.ip_address,
          port: formData.port,
          location: formData.location,
          server_type: formData.server_type,
          protocol: formData.protocol
        })
        .eq('id', serverId);

      if (serverError) throw serverError;

      const updateData: any = {
        username: formData.username,
        auth_type: formData.auth_type
      };

      if (formData.password) {
        updateData.encrypted_password = formData.password;
      }

      const { error: credError } = await supabase
        .from('server_credentials')
        .update(updateData)
        .eq('server_id', serverId)
        .eq('is_active', true);

      if (credError) throw credError;

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update server');
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
        <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-2xl p-8">
          <div className="inline-block w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-400 mt-4">Loading server data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
              <Server className="w-5 h-5 text-blue-400" />
            </div>
            <h3 className="text-xl font-bold text-white">Edit Server</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2 p-4 bg-red-900/20 border border-red-500/50 rounded-lg text-red-400">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Server Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="My Server"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                IP Address
              </label>
              <input
                type="text"
                value={formData.ip_address}
                onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })}
                required
                className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="192.168.1.100"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Port
              </label>
              <input
                type="number"
                value={formData.port}
                onChange={(e) => setFormData({ ...formData, port: parseInt(e.target.value) })}
                required
                className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Location
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                required
                className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="New York, USA"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Server Type
              </label>
              <select
                value={formData.server_type}
                onChange={(e) => setFormData({ ...formData, server_type: e.target.value })}
                className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="gateway">Gateway</option>
                <option value="processing">Processing</option>
                <option value="backup">Backup</option>
                <option value="archive">Archive</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Secure Protocol
              </label>
              <select
                value={formData.protocol}
                onChange={(e) => setFormData({ ...formData, protocol: e.target.value })}
                className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="SSH">SSH (Secure Shell)</option>
                <option value="SFTP">SFTP (SSH File Transfer)</option>
                <option value="HTTPS">HTTPS (Secure HTTP)</option>
                <option value="TLS">TLS (Transport Layer Security)</option>
              </select>
              <p className="text-xs text-slate-500 mt-1">Only secure encrypted protocols allowed</p>
            </div>
          </div>

          <div className="border-t border-slate-700 pt-6">
            <h4 className="text-lg font-semibold text-white mb-4">Authentication</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Service Account Username
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  required
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="swift_operator"
                />
                <p className="text-xs text-slate-500 mt-1">No privileged accounts (root, admin, sudo)</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Leave blank to keep current"
                />
                <p className="text-xs text-slate-500 mt-1">Leave blank to keep existing password</p>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 bg-slate-700 text-white font-medium rounded-lg hover:bg-slate-600 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-blue-700 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <>Saving Changes...</>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
