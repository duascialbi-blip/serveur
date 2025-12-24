import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  FileText,
  Plus,
  Edit,
  Trash2,
  Search,
  Tag,
  Eye,
  EyeOff,
  Server,
  Globe,
  Clock,
  User
} from 'lucide-react';

interface Doc {
  id: string;
  title: string;
  doc_type: string;
  content: string;
  tags: string[];
  related_server_id: string | null;
  related_domain_id: string | null;
  is_published: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  last_reviewed_at: string | null;
  created_by: string | null;
  server?: { name: string } | null;
  domain?: { domain_name: string } | null;
  creator?: { full_name: string } | null;
}

interface ServerOption {
  id: string;
  name: string;
}

interface DomainOption {
  id: string;
  domain_name: string;
}

export function InfrastructureDocs() {
  const { profile, logAudit } = useAuth();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [servers, setServers] = useState<ServerOption[]>([]);
  const [domains, setDomains] = useState<DomainOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingDoc, setViewingDoc] = useState<Doc | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [formData, setFormData] = useState({
    title: '',
    doc_type: 'setup',
    content: '',
    tags: '',
    related_server_id: '',
    related_domain_id: '',
    is_published: true
  });

  useEffect(() => {
    fetchDocs();
    fetchServers();
    fetchDomains();
  }, [profile]);

  const fetchDocs = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('infrastructure_docs')
        .select(`
          *,
          server:related_server_id(name),
          domain:related_domain_id(domain_name),
          creator:created_by(full_name)
        `)
        .eq('institution_id', profile.institution_id)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setDocs(data || []);
    } catch (error) {
      console.error('Error fetching docs:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchServers = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('servers')
        .select('id, name')
        .eq('institution_id', profile.institution_id)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setServers(data || []);
    } catch (error) {
      console.error('Error fetching servers:', error);
    }
  };

  const fetchDomains = async () => {
    if (!profile) return;

    try {
      const { data, error } = await supabase
        .from('domains')
        .select('id, domain_name')
        .eq('is_active', true)
        .order('domain_name');

      if (error) throw error;
      setDomains(data || []);
    } catch (error) {
      console.error('Error fetching domains:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    try {
      const tags = formData.tags
        .split(',')
        .map(t => t.trim())
        .filter(t => t.length > 0);

      const payload = {
        institution_id: profile.institution_id,
        title: formData.title,
        doc_type: formData.doc_type,
        content: formData.content,
        tags,
        related_server_id: formData.related_server_id || null,
        related_domain_id: formData.related_domain_id || null,
        is_published: formData.is_published,
        created_by: profile.id
      };

      if (editingId) {
        const currentDoc = docs.find(d => d.id === editingId);
        const { error } = await supabase
          .from('infrastructure_docs')
          .update({
            ...payload,
            version: (currentDoc?.version || 1) + 1
          })
          .eq('id', editingId);

        if (error) throw error;

        await logAudit('doc_update', 'document', editingId, {
          title: formData.title
        });
      } else {
        const { error } = await supabase
          .from('infrastructure_docs')
          .insert(payload);

        if (error) throw error;

        await logAudit('doc_create', 'document', null, {
          title: formData.title
        });
      }

      resetForm();
      fetchDocs();
    } catch (error: any) {
      console.error('Error saving document:', error);
      alert(error.message);
    }
  };

  const handleEdit = (doc: Doc) => {
    setEditingId(doc.id);
    setFormData({
      title: doc.title,
      doc_type: doc.doc_type,
      content: doc.content,
      tags: doc.tags.join(', '),
      related_server_id: doc.related_server_id || '',
      related_domain_id: doc.related_domain_id || '',
      is_published: doc.is_published
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete document "${title}"?`)) return;

    try {
      const { error } = await supabase
        .from('infrastructure_docs')
        .delete()
        .eq('id', id);

      if (error) throw error;

      await logAudit('doc_delete', 'document', id, { title });
      fetchDocs();
    } catch (error: any) {
      console.error('Error deleting document:', error);
      alert(error.message);
    }
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      title: '',
      doc_type: 'setup',
      content: '',
      tags: '',
      related_server_id: '',
      related_domain_id: '',
      is_published: true
    });
  };

  const getDocTypeColor = (type: string) => {
    switch (type) {
      case 'setup':
        return 'bg-blue-900/30 text-blue-400 border-blue-500/30';
      case 'troubleshooting':
        return 'bg-amber-900/30 text-amber-400 border-amber-500/30';
      case 'architecture':
        return 'bg-purple-900/30 text-purple-400 border-purple-500/30';
      case 'runbook':
        return 'bg-emerald-900/30 text-emerald-400 border-emerald-500/30';
      case 'policy':
        return 'bg-red-900/30 text-red-400 border-red-500/30';
      default:
        return 'bg-slate-900/30 text-slate-400 border-slate-500/30';
    }
  };

  const filteredDocs = docs.filter(doc => {
    const matchesSearch = doc.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesType = filterType === 'all' || doc.doc_type === filterType;
    return matchesSearch && matchesType;
  });

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 mt-4">Loading documentation...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {viewingDoc && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-6">
          <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="border-b border-slate-700 p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h2 className="text-2xl font-bold text-white">{viewingDoc.title}</h2>
                    <span className={`px-2 py-1 rounded-md text-xs font-medium border ${getDocTypeColor(viewingDoc.doc_type)}`}>
                      {viewingDoc.doc_type}
                    </span>
                    {viewingDoc.is_published ? (
                      <Eye className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <EyeOff className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-sm text-slate-400">
                    <span>Version {viewingDoc.version}</span>
                    <span>•</span>
                    <span>Updated {new Date(viewingDoc.updated_at).toLocaleDateString()}</span>
                    {viewingDoc.creator && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {viewingDoc.creator.full_name}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setViewingDoc(null)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  <span className="text-2xl">×</span>
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              {viewingDoc.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {viewingDoc.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-1 bg-slate-700 text-slate-300 rounded-md text-xs flex items-center gap-1"
                    >
                      <Tag className="w-3 h-3" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              {(viewingDoc.server || viewingDoc.domain) && (
                <div className="flex gap-4 mb-4 text-sm">
                  {viewingDoc.server && (
                    <div className="flex items-center gap-2 text-slate-400">
                      <Server className="w-4 h-4" />
                      {viewingDoc.server.name}
                    </div>
                  )}
                  {viewingDoc.domain && (
                    <div className="flex items-center gap-2 text-slate-400">
                      <Globe className="w-4 h-4" />
                      {viewingDoc.domain.domain_name}
                    </div>
                  )}
                </div>
              )}
              <div className="prose prose-invert max-w-none">
                <pre className="whitespace-pre-wrap text-slate-300 font-sans">{viewingDoc.content}</pre>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-lg">
        <div className="border-b border-slate-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <FileText className="w-6 h-6 text-emerald-400" />
              <h2 className="text-xl font-bold text-white">Infrastructure Documentation</h2>
            </div>
            {!showForm && (
              <button
                onClick={() => setShowForm(true)}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-medium rounded-lg transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                New Document
              </button>
            )}
          </div>
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search documentation..."
                className="w-full pl-10 pr-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Types</option>
              <option value="setup">Setup</option>
              <option value="troubleshooting">Troubleshooting</option>
              <option value="architecture">Architecture</option>
              <option value="runbook">Runbook</option>
              <option value="policy">Policy</option>
            </select>
          </div>
        </div>

        <div className="p-6">
          {showForm && (
            <form onSubmit={handleSubmit} className="mb-6 bg-slate-900/50 border border-slate-700 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-white mb-4">
                {editingId ? 'Edit Document' : 'Create New Document'}
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Server Setup Guide"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Document Type
                    </label>
                    <select
                      value={formData.doc_type}
                      onChange={(e) => setFormData({ ...formData, doc_type: e.target.value })}
                      className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="setup">Setup</option>
                      <option value="troubleshooting">Troubleshooting</option>
                      <option value="architecture">Architecture</option>
                      <option value="runbook">Runbook</option>
                      <option value="policy">Policy</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Related Server
                    </label>
                    <select
                      value={formData.related_server_id}
                      onChange={(e) => setFormData({ ...formData, related_server_id: e.target.value })}
                      className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">None</option>
                      {servers.map((server) => (
                        <option key={server.id} value={server.id}>
                          {server.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Related Domain
                    </label>
                    <select
                      value={formData.related_domain_id}
                      onChange={(e) => setFormData({ ...formData, related_domain_id: e.target.value })}
                      className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">None</option>
                      {domains.map((domain) => (
                        <option key={domain.id} value={domain.id}>
                          {domain.domain_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formData.tags}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="nginx, ssl, deployment"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Content *
                  </label>
                  <textarea
                    required
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    rows={10}
                    className="w-full px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono text-sm"
                    placeholder="# Server Setup

1. Install dependencies
2. Configure settings
3. Start services"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.is_published}
                      onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                      className="w-4 h-4 text-emerald-500 bg-slate-800 border-slate-600 rounded focus:ring-emerald-500"
                    />
                    <span className="text-sm text-slate-300">Published (visible to all team members)</span>
                  </label>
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

          {filteredDocs.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400">
                {searchTerm || filterType !== 'all' ? 'No documents match your search' : 'No documentation yet'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-slate-900/50 border border-slate-700 rounded-lg p-5 hover:border-emerald-500/50 transition-all cursor-pointer"
                  onClick={() => setViewingDoc(doc)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold text-white">{doc.title}</h3>
                        <span className={`px-2 py-1 rounded-md text-xs font-medium border ${getDocTypeColor(doc.doc_type)}`}>
                          {doc.doc_type}
                        </span>
                        {doc.is_published ? (
                          <Eye className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <EyeOff className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                      <p className="text-sm text-slate-400 mb-3 line-clamp-2">
                        {doc.content.substring(0, 150)}...
                      </p>
                      <div className="flex items-center gap-4 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Updated {new Date(doc.updated_at).toLocaleDateString()}
                        </span>
                        <span>Version {doc.version}</span>
                        {doc.server && (
                          <span className="flex items-center gap-1">
                            <Server className="w-3 h-3" />
                            {doc.server.name}
                          </span>
                        )}
                        {doc.domain && (
                          <span className="flex items-center gap-1">
                            <Globe className="w-3 h-3" />
                            {doc.domain.domain_name}
                          </span>
                        )}
                      </div>
                      {doc.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                          {doc.tags.map((tag, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-1 bg-slate-700/50 text-slate-400 rounded-md text-xs flex items-center gap-1"
                            >
                              <Tag className="w-3 h-3" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 ml-4" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleEdit(doc)}
                        className="p-2 text-blue-400 hover:bg-blue-900/30 rounded-lg transition-all"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(doc.id, doc.title)}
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
