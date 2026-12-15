import React, { useEffect, useState } from 'react';
import {
  PhoneCall,
  CheckCircle2,
  AlertCircle,
  Settings2,
  RefreshCw,
  Zap,
  Mic,
  Shield,
  Copy,
  ExternalLink,
  Users,
  UserCheck,
  Info,
  X,
} from 'lucide-react';
import {
  getTelephonySettings,
  updateTelephonySettings,
  getTelephonyProviders,
  saveTelephonyProviderConfig,
  testTelephonyProviderConnection,
  getTelephonyUserMappings,
  saveTelephonyUserMapping,
  TelephonySettingsData,
  TelephonyProviderConfigItem,
  TelephonyUserMappingItem,
} from '../../services/telephony.api';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import DialogFrame from '../../components/common/DialogFrame';

const TelephonySettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<TelephonySettingsData | null>(null);
  const [providers, setProviders] = useState<TelephonyProviderConfigItem[]>([]);
  const [userMappings, setUserMappings] = useState<TelephonyUserMappingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [savingMappingId, setSavingMappingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' | 'warning' } | null>(null);

  // Selected provider modal state
  const [selectedProvider, setSelectedProvider] = useState<TelephonyProviderConfigItem | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Modal Input State (Configurable Placeholder Fields for Knowlarity / Providers)
  const [enabled, setEnabled] = useState(true);
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [accountId, setAccountId] = useState('');
  const [authToken, setAuthToken] = useState('');
  const [virtualNumber, setVirtualNumber] = useState('');
  const [callerId, setCallerId] = useState('');

  // Editable mappings state
  const [editingMappings, setEditingMappings] = useState<Record<string, { agentId: string; phone: string; enabled: boolean }>>({});

  const loadData = async () => {
    setLoading(true);
    try {
      const [settingsRes, providersRes, mappingsRes] = await Promise.all([
        getTelephonySettings(),
        getTelephonyProviders(),
        getTelephonyUserMappings('KNOWLARITY'),
      ]);
      setSettings(settingsRes);
      setProviders(providersRes);
      setUserMappings(mappingsRes);

      const mappingState: Record<string, { agentId: string; phone: string; enabled: boolean }> = {};
      mappingsRes.forEach((m) => {
        mappingState[m.userId] = {
          agentId: m.providerAgentId || '',
          phone: m.providerPhoneNumber || m.userPhone || '',
          enabled: m.enabled,
        };
      });
      setEditingMappings(mappingState);
    } catch (err: any) {
      console.error('Failed to load telephony settings data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSavingSettings(true);
    try {
      const updated = await updateTelephonySettings(settings);
      setSettings(updated);
      setMessage({ text: 'Telephony settings updated successfully.', type: 'success' });
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to update settings.', type: 'error' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleOpenConfigure = (provider: TelephonyProviderConfigItem) => {
    setSelectedProvider(provider);
    setEnabled(provider.enabled);
    setApiKey('');
    setApiSecret('');
    setAccountId('');
    setAuthToken('');
    setVirtualNumber(provider.virtualNumber || '');
    setCallerId(provider.callerId || '');
    setIsConfigModalOpen(true);
  };

  const handleSaveProviderConfig = async () => {
    if (!selectedProvider) return;
    setSavingConfig(true);
    try {
      await saveTelephonyProviderConfig(selectedProvider.providerKey, {
        enabled,
        apiKey: apiKey || undefined,
        apiSecret: apiSecret || undefined,
        accountId: accountId || undefined,
        authToken: authToken || undefined,
        virtualNumber: virtualNumber || undefined,
        callerId: callerId || undefined,
      });

      setMessage({ text: `Configuration saved for ${selectedProvider.providerName}. Credentials encrypted with AES-256.`, type: 'success' });
      setIsConfigModalOpen(false);
      await loadData();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to save provider config.', type: 'error' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestConnection = async (providerKey: string) => {
    setTestingKey(providerKey);
    try {
      const res = await testTelephonyProviderConnection(providerKey);
      if (res.success) {
        setMessage({ text: `Connection test passed: ${res.message}`, type: 'success' });
      } else {
        const msgType = (res as any).code === 'PROVIDER_CONFIGURATION_INCOMPLETE' ? 'warning' : 'error';
        setMessage({ text: res.message, type: msgType });
      }
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Connection test failed.', type: 'error' });
    } finally {
      setTestingKey(null);
    }
  };

  const handleSaveUserMappingItem = async (userId: string) => {
    const item = editingMappings[userId];
    if (!item) return;
    setSavingMappingId(userId);
    try {
      await saveTelephonyUserMapping({
        providerKey: 'KNOWLARITY',
        userId,
        providerAgentId: item.agentId,
        providerPhoneNumber: item.phone,
        enabled: item.enabled,
      });
      setMessage({ text: 'User agent mapping updated successfully.', type: 'success' });
      await loadData();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.message || 'Failed to update user mapping.', type: 'error' });
    } finally {
      setSavingMappingId(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="ui-kpi-icon">
                <PhoneCall size={24} />
              </div>
              <div>
                <h1 className="ui-page-title">Telephony</h1>
                <p className="text-xs text-ink-faint">
                  Connect your preferred cloud telephony provider (BYOT Customer Account Model) for business calling and call recording.
                </p>
              </div>
            </div>
          </div>

          {settings && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-faint font-medium">Active Provider:</span>
              <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                {providers.find((p) => p.providerKey === settings.activeProvider)?.providerName || settings.activeProvider}
              </span>
            </div>
          )}
        </div>

        {/* BYOT Notice Banner */}
        <div className="bg-canvas border border-accent/40 p-4 rounded-surface flex items-start gap-3 text-xs text-emerald-900">
          <Info size={18} className="text-emerald-800 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-medium block">BYOT (Customer-Owned Account Model)</span>
            <p className="leading-relaxed">
              Your organization maintains its own Knowlarity or telephony provider account. Enter your provider API credentials below to connect your account. All credentials are encrypted using AES-256 within your isolated workspace.
            </p>
          </div>
        </div>

        {message && (
          <div
            className={`p-4 rounded-control text-xs font-medium flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-accent-faint text-emerald-800 border border-accent/40'
                : message.type === 'warning'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 size={16} />
            ) : message.type === 'warning' ? (
              <AlertCircle size={16} className="text-amber-800" />
            ) : (
              <AlertCircle size={16} />
            )}
            {message.text}
          </div>
        )}

        {/* Grid Section 1: Active Provider Selection & Recording Rules */}
        {settings && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Active Telephony Provider */}
            <div className="ui-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <Zap size={18} className="text-emerald-800" />
                  <h2 className="text-sm font-semibold text-ink">Active Telephony Provider</h2>
                </div>
                <span className="text-xs text-ink-faint">Routes all outbound calls</span>
              </div>

              <div className="space-y-3">
                {providers.map((p) => (
                  <label
                    key={p.providerKey}
                    onClick={() => setSettings({ ...settings, activeProvider: p.providerKey })}
                    className={`p-3.5 rounded-control border flex items-center justify-between cursor-pointer transition-colors ${
                      settings.activeProvider === p.providerKey
                        ? 'bg-accent-faint border-emerald-600'
                        : 'bg-white border-line hover:bg-accent-faint'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="activeProvider"
                        checked={settings.activeProvider === p.providerKey}
                        onChange={() => setSettings({ ...settings, activeProvider: p.providerKey })}
                        className="w-4 h-4 accent-emerald-700"
                      />
                      <div>
                        <span className="text-xs font-semibold text-ink block">{p.providerName}</span>
                        <span className="text-xs text-ink-soft">
                          {p.providerKey === 'DEVICE_DIALER'
                            ? 'Native device dialer / Tel: links'
                            : p.providerKey === 'KNOWLARITY'
                            ? 'Knowlarity SuperReceptionist & Click-to-Call'
                            : `${p.providerName} Cloud Telephony`}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`ui-chip border-transparent ${
                        p.enabled ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'
                      }`}
                    >
                      {p.enabled ? 'Active' : 'Disabled'}
                    </span>
                  </label>
                ))}
              </div>

              <button
                onClick={handleSaveSettings}
                disabled={savingSettings}
                className="ui-btn ui-btn-primary w-full"
              >
                {savingSettings ? 'Saving...' : 'Set Active Telephony Provider'}
              </button>
            </div>

            {/* Call Recording Preferences */}
            <div className="ui-surface p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <Mic size={18} className="text-emerald-800" />
                  <h2 className="text-sm font-semibold text-ink">Call & Recording Add-on Settings</h2>
                </div>
                <span className="text-xs text-ink-faint">Compliance & Storage</span>
              </div>

              <div className="space-y-4 text-xs text-gray-700">
                <div className="flex items-center justify-between p-3 bg-canvas rounded-control border border-line">
                  <div>
                    <span className="font-semibold text-ink block">Enable Automatic Call Recording</span>
                    <span className="text-xs text-ink-faint">Records connected calls via provider API</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.recordingEnabled}
                    onChange={(e) => setSettings({ ...settings, recordingEnabled: e.target.checked })}
                    className="w-4 h-4 accent-emerald-700 rounded"
                  />
                </div>

                <div className="space-y-2">
                  <label className="ui-label block">Recording Retention Period</label>
                  <select
                    value={settings.retentionMonths}
                    onChange={(e) => setSettings({ ...settings, retentionMonths: Number(e.target.value) })}
                    className="ui-input"
                  >
                    <option value={3}>3 Months</option>
                    <option value={6}>6 Months</option>
                    <option value={12}>12 Months</option>
                    <option value={24}>24 Months</option>
                  </select>
                </div>
              </div>

              <button
                onClick={handleSaveSettings}
                disabled={savingSettings}
                className="ui-btn ui-btn-primary w-full"
              >
                {savingSettings ? 'Saving...' : 'Save Recording Preferences'}
              </button>
            </div>
          </div>
        )}

        {/* Provider Credentials & Integration Setup */}
        <div className="ui-surface overflow-hidden space-y-4 p-6">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Shield size={18} className="text-emerald-800" />
              <h2 className="text-sm font-semibold text-ink">Provider Credentials & Integration Setup</h2>
            </div>
            <span className="text-xs text-ink-faint">Encrypted AES-256 Storage</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providers.map((p) => (
              <div key={p.providerKey} className="border border-line rounded-surface p-5 space-y-4 hover:border-gray-300 transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-ink block">{p.providerName}</span>
                    <span className="text-xs text-ink-faint">Key: {p.providerKey}</span>
                  </div>
                  <span
                    className={`ui-chip border-transparent ${
                      p.enabled ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-ink-soft'
                    }`}
                  >
                    {p.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>

                <div className="text-xs text-ink-soft space-y-1 bg-canvas p-3 rounded-control">
                  <div className="flex justify-between">
                    <span>API Key Configured:</span>
                    <strong className="text-ink">{p.hasApiKey ? '✓ Yes' : '✕ No'}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Virtual Number:</span>
                    <strong className="text-ink">{p.virtualNumber || 'Not set'}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {p.providerKey !== 'DEVICE_DIALER' && (
                    <button
                      onClick={() => handleOpenConfigure(p)}
                      className="ui-btn ui-btn-secondary"
                    >
                      <Settings2 size={14} /> Configure Credentials
                    </button>
                  )}
                  <button
                    onClick={() => handleTestConnection(p.providerKey)}
                    disabled={testingKey === p.providerKey}
                    className="ui-btn ui-btn-secondary"
                  >
                    <RefreshCw size={14} className={testingKey === p.providerKey ? 'animate-spin' : ''} />
                    {testingKey === p.providerKey ? 'Testing...' : 'Test Connection'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* User / Agent Mapping Section */}
        <div className="ui-surface overflow-hidden space-y-4 p-6">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-emerald-800" />
              <h2 className="text-sm font-semibold text-ink">User / Agent Mapping (Knowlarity)</h2>
            </div>
            <span className="text-xs text-ink-faint">Map SEEAKK Users to Knowlarity Agents</span>
          </div>

          <p className="text-xs text-ink-faint">
            Map each SEEAKK user to their corresponding Knowlarity Agent ID / Extension or agent phone number for outbound calling.
          </p>

          <div className="overflow-x-auto">
            <table className="ui-table min-w-[680px] [&_td]:bg-canvas">
              <thead>
                <tr>
                  <th className="ui-th">SEEAKK User</th>
                  <th className="ui-th">Knowlarity Agent ID / Extension</th>
                  <th className="ui-th">Agent Phone Number</th>
                  <th className="ui-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {userMappings.map((u) => {
                  const state = editingMappings[u.userId] || { agentId: '', phone: '', enabled: true };
                  return (
                    <tr key={u.userId}>
                      <td className="ui-td">
                        <span className="font-semibold text-ink block">{u.userName}</span>
                        <span className="text-xs text-ink-faint">{u.userEmail}</span>
                      </td>
                      <td className="ui-td">
                        <input
                          type="text"
                          placeholder="e.g. AGENT-101"
                          value={state.agentId}
                          onChange={(e) =>
                            setEditingMappings({
                              ...editingMappings,
                              [u.userId]: { ...state, agentId: e.target.value },
                            })
                          }
                          className="ui-input"
                        />
                      </td>
                      <td className="ui-td">
                        <input
                          type="text"
                          placeholder="+91XXXXXXXXXX"
                          value={state.phone}
                          onChange={(e) =>
                            setEditingMappings({
                              ...editingMappings,
                              [u.userId]: { ...state, phone: e.target.value },
                            })
                          }
                          className="ui-input"
                        />
                      </td>
                      <td className="ui-td text-right">
                        <button
                          onClick={() => handleSaveUserMappingItem(u.userId)}
                          disabled={savingMappingId === u.userId}
                          className="ui-btn ui-btn-secondary"
                        >
                          {savingMappingId === u.userId ? 'Saving...' : 'Save Mapping'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Configure Provider Credentials Modal */}
        {isConfigModalOpen && selectedProvider && (
          <DialogFrame
            labelledBy="telephony-config-title"
            className="flex max-w-lg flex-col overflow-hidden"
          >
            <div className=" px-6 py-4 border-b border-line flex items-center justify-between">
              <div>
                <h3 id="telephony-config-title" className="ui-section-title">Configure Provider Credentials</h3>
                <p className="text-xs text-ink-faint">{selectedProvider.providerName}</p>
              </div>
              <button
                onClick={() => setIsConfigModalOpen(false)}
                className="ui-icon-btn" aria-label="Close provider credentials"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              <div className="flex items-center justify-between p-3 bg-canvas border border-accent/40 rounded-control">
                <span className="text-xs font-semibold text-ink">Enable Provider Integration</span>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="w-4 h-4 accent-emerald-700 rounded"
                />
              </div>

              {selectedProvider.providerKey === 'KNOWLARITY' && (
                <>
                  <div>
                    <label className="ui-label block mb-1">Knowlarity Account / Customer ID</label>
                    <input
                      type="text"
                      placeholder="KNOWLARITY_PLACEHOLDER_ACCOUNT_ID"
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="ui-input"
                    />
                  </div>
                  <div>
                    <label className="ui-label block mb-1">API Key / Authorization Key</label>
                    <input
                      type="password"
                      placeholder="KNOWLARITY_PLACEHOLDER_API_KEY"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      className="ui-input"
                    />
                  </div>
                  <div>
                    <label className="ui-label block mb-1">API Secret / Auth Token</label>
                    <input
                      type="password"
                      placeholder="KNOWLARITY_PLACEHOLDER_API_SECRET"
                      value={apiSecret}
                      onChange={(e) => setApiSecret(e.target.value)}
                      className="ui-input"
                    />
                  </div>
                  <div>
                    <label className="ui-label block mb-1">Knowlarity Virtual Number</label>
                    <input
                      type="text"
                      placeholder="KNOWLARITY_PLACEHOLDER_VIRTUAL_NUMBER"
                      value={virtualNumber}
                      onChange={(e) => setVirtualNumber(e.target.value)}
                      className="ui-input"
                    />
                  </div>
                  <div>
                    <label className="ui-label block mb-1">Default Caller ID / Agent Number</label>
                    <input
                      type="text"
                      placeholder="+91XXXXXXXXXX"
                      value={callerId}
                      onChange={(e) => setCallerId(e.target.value)}
                      className="ui-input"
                    />
                  </div>
                </>
              )}

              {selectedProvider.providerKey !== 'KNOWLARITY' && (
                <>
                  <div>
                    <label className="ui-label block mb-1">API Key</label>
                    <input
                      type="password"
                      placeholder="API Key"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      className="ui-input"
                    />
                  </div>
                  <div>
                    <label className="ui-label block mb-1">Virtual Number</label>
                    <input
                      type="text"
                      placeholder="+1XXXXXXXXXX"
                      value={virtualNumber}
                      onChange={(e) => setVirtualNumber(e.target.value)}
                      className="ui-input"
                    />
                  </div>
                </>
              )}
            </div>

            <div className=" px-6 py-4 border-t border-line flex items-center justify-end gap-3">
              <button
                onClick={() => setIsConfigModalOpen(false)}
                className="ui-btn ui-btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveProviderConfig}
                disabled={savingConfig}
                className="ui-btn ui-btn-primary"
              >
                {savingConfig ? 'Saving Encrypted...' : 'Save Configuration'}
              </button>
            </div>
          </DialogFrame>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TelephonySettingsPage;
