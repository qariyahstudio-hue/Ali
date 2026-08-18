import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  KeyRound,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Lock,
  Eye,
  EyeOff,
  RefreshCw,
  FolderGit2,
  Activity,
  History,
  ShieldCheck,
  Check,
  X,
  Loader2,
  Sparkles,
  Zap,
  TrendingUp,
} from 'lucide-react';
import { GeminiApiKey, KeyValidationStatus, QuotaErrorLog, ApiKeyManagerStats } from '../types';
import {
  getApiKeys,
  addApiKey,
  updateApiKey,
  deleteApiKey,
  setActiveApiKey,
  validateGeminiApiKey,
  maskApiKey,
  getQuotaHistory,
  clearQuotaHistory,
  getApiKeyStats,
  getUniqueProjects,
  getSavedActiveProject,
  saveActiveProject,
} from '../services/apiKeyService';

interface ApiKeyManagerProps {
  onKeyChanged?: () => void;
}

export const ApiKeyManager: React.FC<ApiKeyManagerProps> = ({ onKeyChanged }) => {
  const [keys, setKeys] = useState<GeminiApiKey[]>([]);
  const [stats, setStats] = useState<ApiKeyManagerStats>(getApiKeyStats());
  const [quotaLogs, setQuotaLogs] = useState<QuotaErrorLog[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('ALL');
  const [showLogsModal, setShowLogsModal] = useState<boolean>(false);

  // Add / Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingKeyId, setEditingKeyId] = useState<string | null>(null);
  const [formName, setFormName] = useState<string>('');
  const [formProject, setFormProject] = useState<string>('');
  const [formKey, setFormKey] = useState<string>('');
  const [formSetActive, setFormSetActive] = useState<boolean>(true);
  const [isValidatingForm, setIsValidatingForm] = useState<boolean>(false);
  const [formValidationResult, setFormValidationResult] = useState<{
    status: KeyValidationStatus;
    message: string;
  } | null>(null);

  // In-list testing state per key
  const [testingKeyId, setTestingKeyId] = useState<string | null>(null);
  // Unmask temporary preview per key
  const [revealedKeyIds, setRevealedKeyIds] = useState<Set<string>>(new Set());

  // Delete confirmation state
  const [deletingKeyId, setDeletingKeyId] = useState<string | null>(null);

  // Load keys & logs on mount
  const refreshData = () => {
    const loadedKeys = getApiKeys();
    setKeys(loadedKeys);
    setStats(getApiKeyStats());
    setQuotaLogs(getQuotaHistory());
    if (onKeyChanged) onKeyChanged();
  };

  useEffect(() => {
    refreshData();
    setSelectedProject(getSavedActiveProject());
  }, []);

  const handleProjectFilter = (proj: string) => {
    setSelectedProject(proj);
    saveActiveProject(proj);
  };

  // Toggle mask/unmask
  const toggleRevealKey = (id: string) => {
    setRevealedKeyIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    setEditingKeyId(null);
    setFormName('');
    setFormProject(selectedProject !== 'ALL' ? selectedProject : 'Chimp Studio Project');
    setFormKey('');
    setFormSetActive(keys.length === 0);
    setFormValidationResult(null);
    setIsFormOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (keyItem: GeminiApiKey) => {
    setEditingKeyId(keyItem.id);
    setFormName(keyItem.name);
    setFormProject(keyItem.projectName);
    setFormKey(keyItem.key);
    setFormSetActive(keyItem.isActive);
    setFormValidationResult(
      keyItem.status !== 'untested'
        ? { status: keyItem.status, message: keyItem.statusMessage || '' }
        : null
    );
    setIsFormOpen(true);
  };

  // Test form key on demand
  const handleTestFormKey = async () => {
    if (!formKey.trim()) return;
    setIsValidatingForm(true);
    setFormValidationResult(null);
    try {
      const result = await validateGeminiApiKey(formKey.trim());
      setFormValidationResult(result);
    } catch (err: any) {
      setFormValidationResult({
        status: 'invalid',
        message: err.message || 'Validation failed',
      });
    } finally {
      setIsValidatingForm(false);
    }
  };

  // Save Form
  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKey.trim()) return;

    let finalStatus: KeyValidationStatus = formValidationResult?.status || 'untested';
    let finalMessage = formValidationResult?.message || 'Ready';

    // If never validated, quickly validate before saving
    if (!formValidationResult) {
      setIsValidatingForm(true);
      try {
        const testRes = await validateGeminiApiKey(formKey.trim());
        finalStatus = testRes.status;
        finalMessage = testRes.message;
      } catch (e) {
        finalStatus = 'untested';
      } finally {
        setIsValidatingForm(false);
      }
    }

    if (editingKeyId) {
      updateApiKey(editingKeyId, {
        name: formName.trim() || 'Gemini API Key',
        projectName: formProject.trim() || 'Default Project',
        key: formKey.trim(),
        status: finalStatus,
        statusMessage: finalMessage,
        isActive: formSetActive,
      });
    } else {
      const created = addApiKey(
        formName.trim() || `Key ${keys.length + 1}`,
        formProject.trim() || 'Default Project',
        formKey.trim(),
        formSetActive
      );
      if (finalStatus !== 'untested') {
        updateApiKey(created.id, {
          status: finalStatus,
          statusMessage: finalMessage,
        });
      }
    }

    setIsFormOpen(false);
    refreshData();
  };

  // Test an individual key from the list
  const handleTestKeyInList = async (keyItem: GeminiApiKey) => {
    setTestingKeyId(keyItem.id);
    try {
      const result = await validateGeminiApiKey(keyItem.key);
      updateApiKey(keyItem.id, {
        status: result.status,
        statusMessage: result.message,
        lastTestedAt: Date.now(),
      });
      refreshData();
    } catch (err: any) {
      updateApiKey(keyItem.id, {
        status: 'invalid',
        statusMessage: err.message || 'Validation failed',
        lastTestedAt: Date.now(),
      });
      refreshData();
    } finally {
      setTestingKeyId(null);
    }
  };

  // Activate a key
  const handleActivateKey = (id: string) => {
    setActiveApiKey(id);
    refreshData();
  };

  // Delete a key
  const handleDeleteKey = (id: string) => {
    deleteApiKey(id);
    setDeletingKeyId(null);
    refreshData();
  };

  const uniqueProjects = getUniqueProjects();
  const filteredKeys =
    selectedProject === 'ALL'
      ? keys
      : keys.filter((k) => k.projectName === selectedProject);

  const getStatusBadge = (status: KeyValidationStatus, isTesting: boolean) => {
    if (isTesting) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 rounded-xl text-[10px] font-black uppercase tracking-wider">
          <Loader2 size={11} className="animate-spin" />
          Testing...
        </span>
      );
    }

    switch (status) {
      case 'valid':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-xl text-[10px] font-black uppercase tracking-wider">
            <CheckCircle2 size={11} />
            Valid
          </span>
        );
      case 'quota_exceeded':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-xl text-[10px] font-black uppercase tracking-wider">
            <AlertTriangle size={11} />
            Quota Exceeded (429)
          </span>
        );
      case 'permission_denied':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-500/10 border border-purple-500/30 text-purple-400 rounded-xl text-[10px] font-black uppercase tracking-wider">
            <Lock size={11} />
            Permission Denied
          </span>
        );
      case 'invalid':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl text-[10px] font-black uppercase tracking-wider">
            <AlertCircle size={11} />
            Invalid Key
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/10 text-slate-400 rounded-xl text-[10px] font-black uppercase tracking-wider">
            Untested
          </span>
        );
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Key Usage Dashboard Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-5 bg-black/40 border border-white/10 rounded-2xl space-y-1 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Active Key</span>
            <Sparkles size={14} className="text-yellow-400" />
          </div>
          <p className="text-sm font-black text-white truncate">
            {stats.activeKeyName || 'None Set'}
          </p>
          <p className="text-[10px] text-yellow-400/80 font-mono truncate">
            {stats.activeProjectName || 'No Project'}
          </p>
        </div>

        <div className="p-5 bg-black/40 border border-white/10 rounded-2xl space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Keys in Vault</span>
            <KeyRound size={14} className="text-emerald-400" />
          </div>
          <p className="text-xl font-black text-white">{stats.totalKeys}</p>
          <p className="text-[10px] text-emerald-400 font-medium">
            {stats.validKeys} valid • {stats.exhaustedKeys} exhausted
          </p>
        </div>

        <div className="p-5 bg-black/40 border border-white/10 rounded-2xl space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">API Requests</span>
            <TrendingUp size={14} className="text-cyan-400" />
          </div>
          <p className="text-xl font-black text-white">{stats.totalRequests}</p>
          <p className="text-[10px] text-cyan-400 font-medium">
            {stats.successfulRequests} success ({stats.totalRequests > 0 ? Math.round((stats.successfulRequests / stats.totalRequests) * 100) : 100}%)
          </p>
        </div>

        <div className="p-5 bg-black/40 border border-white/10 rounded-2xl space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Auto Failover</span>
            <Activity size={14} className="text-amber-400" />
          </div>
          <p className="text-xl font-black text-amber-400">{quotaLogs.length}</p>
          <button
            type="button"
            onClick={() => setShowLogsModal(true)}
            className="text-[10px] text-amber-400/80 hover:text-amber-300 font-black underline"
          >
            View Rotation Log
          </button>
        </div>
      </div>

      {/* Project Switcher & Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mr-2">
            <FolderGit2 size={13} className="text-yellow-400" /> Projects:
          </span>
          <button
            type="button"
            onClick={() => handleProjectFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
              selectedProject === 'ALL'
                ? 'bg-yellow-500 text-slate-950 shadow-md shadow-yellow-500/20'
                : 'bg-white/5 text-slate-400 hover:text-white border border-white/5'
            }`}
          >
            All Projects ({keys.length})
          </button>
          {uniqueProjects.map((proj) => (
            <button
              key={proj}
              type="button"
              onClick={() => handleProjectFilter(proj)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                selectedProject === proj
                  ? 'bg-yellow-500 text-slate-950 shadow-md shadow-yellow-500/20'
                  : 'bg-white/5 text-slate-400 hover:text-white border border-white/5'
              }`}
            >
              {proj} ({keys.filter((k) => k.projectName === proj).length})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-yellow-500/20 transition-all hover:scale-105 active:scale-95 shrink-0"
        >
          <Plus size={15} />
          Add Gemini API Key
        </button>
      </div>

      {/* Keys List */}
      <div className="space-y-3">
        {filteredKeys.length === 0 ? (
          <div className="p-12 text-center bg-black/30 border border-dashed border-white/10 rounded-3xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-slate-500">
              <KeyRound size={20} />
            </div>
            <p className="text-sm font-bold text-slate-300">
              No Gemini API Keys found {selectedProject !== 'ALL' ? `for project "${selectedProject}"` : ''}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Add your Google AI Studio Gemini API keys to unlock parallel reel generation and automatic 429 quota rotation failover.
            </p>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="px-6 py-2.5 bg-yellow-500 text-slate-950 font-black text-xs uppercase rounded-xl inline-flex items-center gap-2 hover:bg-yellow-400"
            >
              <Plus size={14} /> Add First Key
            </button>
          </div>
        ) : (
          filteredKeys.map((keyItem) => {
            const isRevealed = revealedKeyIds.has(keyItem.id);
            const isTesting = testingKeyId === keyItem.id;

            return (
              <motion.div
                key={keyItem.id}
                layout
                className={`p-5 rounded-3xl border transition-all ${
                  keyItem.isActive
                    ? 'bg-yellow-500/[0.04] border-yellow-500/30 shadow-xl shadow-yellow-500/5'
                    : 'bg-black/40 border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {/* Left Key Info */}
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-black text-white flex items-center gap-2 truncate">
                        {keyItem.name}
                        {keyItem.isActive && (
                          <span className="px-2 py-0.5 bg-yellow-500 text-slate-950 text-[9px] font-black rounded-lg uppercase tracking-wider">
                            Active Key
                          </span>
                        )}
                      </h4>
                      <span className="px-2.5 py-0.5 bg-white/5 border border-white/10 text-slate-400 text-[10px] font-mono rounded-lg">
                        {keyItem.projectName}
                      </span>
                      {getStatusBadge(keyItem.status, isTesting)}
                    </div>

                    {/* Masked Key Display */}
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2 px-3 py-1 bg-black/60 border border-white/10 rounded-xl">
                        <Lock size={12} className="text-slate-500" />
                        <span className="text-xs font-mono text-slate-300 select-all">
                          {isRevealed ? keyItem.key : maskApiKey(keyItem.key)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleRevealKey(keyItem.id)}
                        className="p-1 text-slate-500 hover:text-white transition-colors"
                        title={isRevealed ? 'Mask key' : 'Show full key'}
                      >
                        {isRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>

                    {/* Status Message or Error Detail */}
                    {keyItem.statusMessage && (
                      <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                        {keyItem.statusMessage}
                        {keyItem.lastError && (
                          <span className="text-rose-400/80 font-mono">({keyItem.lastError})</span>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
                    {!keyItem.isActive && (
                      <button
                        type="button"
                        onClick={() => handleActivateKey(keyItem.id)}
                        className="px-3.5 py-2 bg-white/5 hover:bg-yellow-500 hover:text-slate-950 text-slate-300 font-black text-xs uppercase rounded-xl border border-white/10 transition-all flex items-center gap-1.5"
                      >
                        <Check size={13} />
                        Activate
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleTestKeyInList(keyItem)}
                      disabled={isTesting}
                      className="px-3 py-2 bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs rounded-xl border border-white/10 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                      title="Test API Key Connectivity"
                    >
                      <RefreshCw size={12} className={isTesting ? 'animate-spin' : ''} />
                      Test Key
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(keyItem)}
                      className="p-2 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-xl border border-white/10 transition-colors"
                      title="Edit Key Details"
                    >
                      <Edit2 size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingKeyId(keyItem.id)}
                      className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl border border-rose-500/20 transition-colors"
                      title="Delete Key"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Delete Confirmation Inline Banner */}
                {deletingKeyId === keyItem.id && (
                  <div className="mt-4 pt-4 border-t border-rose-500/20 flex items-center justify-between gap-4">
                    <p className="text-xs text-rose-300 font-medium">
                      Are you sure you want to delete this API Key?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteKey(keyItem.id)}
                        className="px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white text-xs font-black rounded-lg"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingKeyId(null)}
                        className="px-3 py-1.5 bg-white/10 text-slate-300 text-xs font-bold rounded-lg hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })
        )}
      </div>

      {/* Auto Key Failover Information Card */}
      <div className="p-6 bg-slate-950/70 border border-white/10 rounded-3xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-wider">
            <Zap size={14} className="text-yellow-400" />
            <span>Automatic 429 Failover & Key Rotation</span>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
            When generation exceeds Gemini's free tier rate limit (<code className="text-yellow-300 font-mono">429 RESOURCE_EXHAUSTED</code>),
            Chimp Studio automatically rotates to the next available working key in your vault and seamlessly retries without interrupting your production.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowLogsModal(true)}
          className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-xl text-xs font-black uppercase border border-white/10 transition-colors flex items-center gap-2 shrink-0"
        >
          <History size={14} />
          Rotation History ({quotaLogs.length})
        </button>
      </div>

      {/* ADD / EDIT MODAL */}
      <AnimatePresence>
        {isFormOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-slate-900 border border-white/10 rounded-[2.5rem] w-full max-w-xl overflow-hidden shadow-2xl relative flex flex-col"
            >
              <div className="flex items-center justify-between px-8 py-6 border-b border-white/10 bg-slate-950/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-400">
                    <KeyRound size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white uppercase tracking-tight">
                      {editingKeyId ? 'Edit Gemini API Key' : 'Add Gemini API Key'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Store securely and configure project association
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveForm} className="p-8 space-y-6">
                {/* Key Label / Name */}
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-300 uppercase tracking-wider">
                    Key Custom Name / Label
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Main Production Studio Key, Personal Backup Key"
                    className="w-full px-4 py-3 bg-black/50 border border-white/10 rounded-2xl text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-yellow-500"
                  />
                </div>

                {/* Google Cloud / AI Studio Project Name */}
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-300 uppercase tracking-wider">
                    Project Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formProject}
                    onChange={(e) => setFormProject(e.target.value)}
                    placeholder="e.g. chimp-studio, viral-engine-prod"
                    className="w-full px-4 py-3 bg-black/50 border border-white/10 rounded-2xl text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-yellow-500"
                  />
                </div>

                {/* Gemini API Key */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-slate-300 uppercase tracking-wider">
                      Gemini API Key (AI Studio)
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">Starts with AIzaSy...</span>
                  </div>
                  <input
                    type="password"
                    required
                    value={formKey}
                    onChange={(e) => {
                      setFormKey(e.target.value);
                      setFormValidationResult(null);
                    }}
                    placeholder="Paste your Gemini API key"
                    className="w-full px-4 py-3 bg-black/50 border border-white/10 rounded-2xl text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-yellow-500"
                  />
                </div>

                {/* Test Key & Validation Feedback */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleTestFormKey}
                    disabled={!formKey.trim() || isValidatingForm}
                    className="px-4 py-2 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-slate-300 font-black text-xs uppercase rounded-xl border border-white/10 transition-colors flex items-center gap-2"
                  >
                    {isValidatingForm ? (
                      <Loader2 size={13} className="animate-spin text-yellow-400" />
                    ) : (
                      <ShieldCheck size={13} className="text-emerald-400" />
                    )}
                    {isValidatingForm ? 'Testing...' : 'Test Key Before Saving'}
                  </button>

                  <label className="flex items-center gap-2 cursor-pointer text-xs font-black text-slate-300 select-none">
                    <input
                      type="checkbox"
                      checked={formSetActive}
                      onChange={(e) => setFormSetActive(e.target.checked)}
                      className="w-4 h-4 rounded border-white/20 bg-black/50 text-yellow-500 focus:ring-0"
                    />
                    <span>Set as Active Key</span>
                  </label>
                </div>

                {/* Validation Result Box */}
                {formValidationResult && (
                  <div
                    className={`p-4 rounded-2xl border text-xs flex items-start gap-3 ${
                      formValidationResult.status === 'valid'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : formValidationResult.status === 'quota_exceeded'
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    {formValidationResult.status === 'valid' ? (
                      <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                    ) : formValidationResult.status === 'quota_exceeded' ? (
                      <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-bold">{formValidationResult.message}</p>
                    </div>
                  </div>
                )}

                {/* Submit / Cancel Buttons */}
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white font-bold text-xs uppercase rounded-xl transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!formKey.trim() || isValidatingForm}
                    className="px-6 py-2.5 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-yellow-500/20 transition-all"
                  >
                    {editingKeyId ? 'Save Changes' : 'Add Key to Vault'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ROTATION & QUOTA ERROR HISTORY MODAL */}
      <AnimatePresence>
        {showLogsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-slate-900 border border-white/10 rounded-[2.5rem] w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl relative"
            >
              <div className="flex items-center justify-between px-8 py-6 border-b border-white/10 bg-slate-950/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <History size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white uppercase tracking-tight">
                      Auto-Failover & Quota Error History
                    </h3>
                    <p className="text-xs text-slate-400">
                      Audit log of 429 quota exhaustion and automatic key rotations
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLogsModal(false)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-8 space-y-4 overflow-y-auto flex-1 custom-scrollbar">
                {quotaLogs.length === 0 ? (
                  <div className="p-10 text-center text-slate-500 space-y-2">
                    <CheckCircle2 size={32} className="mx-auto text-emerald-400 opacity-60" />
                    <p className="text-xs font-bold text-slate-400">No quota errors or failovers recorded yet.</p>
                    <p className="text-[11px] text-slate-600">All Gemini API requests have operated smoothly.</p>
                  </div>
                ) : (
                  quotaLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 bg-black/40 border border-white/10 rounded-2xl space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono text-slate-500">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-black text-[9px] uppercase tracking-wider ${
                            log.errorType === 'quota_exceeded'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}
                        >
                          {log.errorType.replace('_', ' ')}
                        </span>
                      </div>

                      <p className="text-white font-medium">
                        Key <strong className="text-yellow-400">{log.keyName}</strong> (Project: {log.projectName}) encountered an error.
                      </p>

                      <p className="text-slate-400 font-mono text-[11px] bg-black/50 p-2 rounded-lg truncate">
                        {log.message}
                      </p>

                      {log.rotatedToKeyName && (
                        <div className="flex items-center gap-2 text-emerald-400 font-bold text-[11px] pt-1">
                          <Zap size={12} />
                          <span>Automatically rotated to active key: <strong>{log.rotatedToKeyName}</strong></span>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {quotaLogs.length > 0 && (
                <div className="p-4 border-t border-white/10 bg-slate-950 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      clearQuotaHistory();
                      setQuotaLogs([]);
                    }}
                    className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl text-xs font-bold transition-colors"
                  >
                    Clear Error Logs
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
