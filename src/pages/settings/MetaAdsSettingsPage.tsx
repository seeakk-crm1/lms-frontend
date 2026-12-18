import React, { useEffect, useRef, useState } from 'react';
import {
  Facebook,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Power,
  Settings2,
  Layers,
  Users,
  AlertCircle,
  Activity,
  ArrowRight,
  ShieldCheck,
  Zap,
  Plus,
  Pencil,
  Copy,
  Trash2,
  ToggleLeft,
  ToggleRight,
  FileText,
  Workflow,
  X,
  HelpCircle,
} from 'lucide-react';
import {
  getMetaStatus,
  getMetaConnections,
  getMetaPagesForConnectionWithDiagnostics,
  describeMetaPagesDiagnostics,
  type MetaPagesDiagnostics,
  getMetaPageForms,
  getMetaFormFields,
  subscribeMetaPage,
  getSeeakkLeadFields,
  getMetaAutomations,
  createMetaAutomation,
  updateMetaAutomation,
  toggleMetaAutomation,
  duplicateMetaAutomation,
  deleteMetaAutomation,
  getMetaAuthUrl,
  getMetaSyncActivity,
  retryMetaFailedImport,
  disconnectMeta,
  MetaStatusData,
  MetaFieldMappingItem,
} from '../../services/metaAds.api';
import { getLeadStages } from '../../services/leadStage.api';
import { getLeadSources } from '../../services/leadSource.api';
import { getUsers } from '../../services/users.api';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import DialogFrame from '../../components/common/DialogFrame';
import MetaLeadQualitySection from '../../components/meta/MetaLeadQualitySection';
import { sentenceCase } from '../../utils/sentenceCase';

const DEFAULT_AUTO_MAPPING: Record<string, string> = {
  full_name: 'name',
  name: 'name',
  first_name: 'name',
  last_name: 'name',
  phone_number: 'phone',
  phone: 'phone',
  mobile: 'phone',
  email: 'email',
  email_address: 'email',
  company_name: 'companyName',
  company: 'companyName',
  city: 'address',
  location: 'address',
  address: 'address',
  requirement: 'remarks',
  notes: 'remarks',
  remarks: 'remarks',
  message: 'remarks',
  budget: 'totalAmount',
  price: 'totalAmount',
  amount: 'totalAmount',
};

const MetaAdsSettingsPage: React.FC = () => {
  const [status, setStatus] = useState<MetaStatusData | null>(null);
  const [automations, setAutomations] = useState<any[]>([]);
  const [connections, setConnections] = useState<any[]>([]);
  const [syncLogs, setSyncLogs] = useState<any[]>([]);
  const [stages, setStages] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [seeakkFields, setSeeakkFields] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'automations' | 'pages' | 'activity'>('automations');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' | 'warning' } | null>(null);

  // Modal / Form State for Create & Edit Automation
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAutomationId, setEditingAutomationId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Automation Form Inputs
  const [workflowName, setWorkflowName] = useState('');
  const [selectedConnectionId, setSelectedConnectionId] = useState('');
  const [availablePages, setAvailablePages] = useState<any[]>([]);
  const [selectedPageConnectionId, setSelectedPageConnectionId] = useState('');
  const [availableForms, setAvailableForms] = useState<any[]>([]);
  const [selectedMetaFormId, setSelectedMetaFormId] = useState('');
  const [selectedFormName, setSelectedFormName] = useState('');
  const [availableMetaFields, setAvailableMetaFields] = useState<Array<{ key: string; label: string; type: string }>>([]);
  const [fetchingPages, setFetchingPages] = useState(false);
  const [pagesStatus, setPagesStatus] = useState<'idle' | 'loading' | 'loaded' | 'empty' | 'permission_error' | 'error'>('idle');
  const [pagesFeedback, setPagesFeedback] = useState<string>('');
  const [pagesDiagnostics, setPagesDiagnostics] = useState<MetaPagesDiagnostics | null>(null);
  const [fetchingForms, setFetchingForms] = useState(false);
  const [fetchingFields, setFetchingFields] = useState(false);
  const [formsStatus, setFormsStatus] = useState<'idle' | 'loading' | 'loaded' | 'empty' | 'permission_error' | 'error'>('idle');
  const [formsFeedback, setFormsFeedback] = useState<string>('');
  const [fieldsFeedback, setFieldsFeedback] = useState<string | null>(null);
  const [subscribingPageId, setSubscribingPageId] = useState<string | null>(null);

  const pagesReqSeqRef = useRef(0);
  const formsReqSeqRef = useRef(0);
  const fieldsReqSeqRef = useRef(0);
  const pagesAbortRef = useRef<AbortController | null>(null);
  const formsAbortRef = useRef<AbortController | null>(null);
  const fieldsAbortRef = useRef<AbortController | null>(null);

  // Automation Mapping & Setup State
  const [formEnabled, setFormEnabled] = useState(true);
  const [selectedStageId, setSelectedStageId] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [assignmentType, setAssignmentType] = useState<'UNASSIGNED' | 'SPECIFIC_USER' | 'ROUND_ROBIN'>('UNASSIGNED');
  const [assignmentUserId, setAssignmentUserId] = useState('');
  const [roundRobinUserIds, setRoundRobinUserIds] = useState<string[]>([]);
  const [fieldMappings, setFieldMappings] = useState<MetaFieldMappingItem[]>([]);

  const loadData = async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        getMetaStatus(),
        getMetaConnections(),
        getMetaAutomations(),
        getMetaSyncActivity(),
        getLeadStages(),
        getLeadSources(),
        getUsers({ page: 1, limit: 100 }),
        getSeeakkLeadFields(),
      ]);

      const [statusRes, connectionsRes, automationsRes, activityRes, stagesRes, sourcesRes, usersRes, leadFieldsRes] = results;

      if (statusRes.status === 'fulfilled') {
        setStatus(statusRes.value);
      } else {
        console.error('Failed to load Meta Status:', statusRes.reason);
      }

      if (connectionsRes.status === 'fulfilled') {
        setConnections(connectionsRes.value || []);
      } else {
        console.error('Failed to load Meta Connections:', connectionsRes.reason);
      }

      if (automationsRes.status === 'fulfilled') {
        setAutomations(automationsRes.value || []);
      } else {
        console.error('Failed to load Meta Automations:', automationsRes.reason);
      }

      if (activityRes.status === 'fulfilled') {
        setSyncLogs(activityRes.value || []);
      } else {
        console.error('Failed to load Meta Sync Activity:', activityRes.reason);
      }

      if (stagesRes.status === 'fulfilled') {
        const val = stagesRes.value;
        setStages(Array.isArray(val) ? val : (val as any)?.data || []);
      }

      if (sourcesRes.status === 'fulfilled') {
        const val = sourcesRes.value;
        setSources(Array.isArray(val) ? val : (val as any)?.data || []);
      }

      if (usersRes.status === 'fulfilled') {
        const val = usersRes.value;
        setUsers(Array.isArray(val?.users) ? val.users : Array.isArray(val) ? val : []);
      }

      if (leadFieldsRes.status === 'fulfilled') {
        setSeeakkFields(leadFieldsRes.value || []);
      }
    } catch (err: any) {
      console.error('Failed to load Meta Ads settings data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connectedParam = params.get('connected');
    const connectionStatus = params.get('meta_connection');
    const reason = params.get('reason') || '';

    if (connectedParam === 'true') {
      window.history.replaceState({}, '', window.location.pathname);
      void verifyPagesAfterConnect();
    } else if (connectionStatus === 'failed') {
      const reasonMessages: Record<string, string> = {
        oauth_scope_error:
          'Meta rejected the requested OAuth permissions. Check Meta App Use Cases / Facebook Login for Business Config ID and retry.',
        oauth_redirect_error:
          'Meta OAuth redirect URI / domain mismatch. Verify Valid OAuth Redirect URIs in your Meta App.',
        oauth_app_restricted:
          'Meta App rejected this Facebook account. If the Meta App is in Development mode, add this user as a Tester/Developer/Admin.',
        oauth_cancelled: 'Meta authorization was cancelled before completion.',
        oauth_denied: 'Meta authorization did not complete. Please approve Page & Lead Ads permissions and retry.',
        state_expired: 'Meta login session expired before completion. Please click Connect Meta Account again.',
        invalid_state: 'Meta OAuth callback state verification failed. Please retry connecting.',
        missing_code: 'Meta did not return an authorization code. Please retry connecting.',
        token_exchange_failed:
          'Meta authorization code exchange failed. Verify Meta App ID, App Secret, and OAuth Redirect URI on the backend.',
        app_config_error: 'Meta integration credentials are not properly configured on the backend server.',
        db_save_failed: 'Connected to Meta, but failed storing workspace credentials securely. Please retry.',
        callback_failed: 'Failed to connect Meta account. Please check backend logs and retry.',
      };
      setMessage({
        text: reasonMessages[reason] || reasonMessages.callback_failed,
        type: 'error',
      });
      window.history.replaceState({}, '', window.location.pathname);
    }

    void loadData();
  }, []);

  // After OAuth, only report success when at least one Page was actually saved.
  const verifyPagesAfterConnect = async () => {
    try {
      const conns = await getMetaConnections();
      const results = await Promise.all(
        (Array.isArray(conns) ? conns : []).map((c: any) => getMetaPagesForConnectionWithDiagnostics(String(c.id))),
      );
      const savedPages = results.reduce((sum, r) => sum + r.pages.length, 0);
      if (savedPages > 0) {
        setMessage({ text: 'Meta Business account connected successfully.', type: 'success' });
      } else {
        const reason = describeMetaPagesDiagnostics(results.find((r) => r.diagnostics)?.diagnostics);
        setMessage({
          text: `Meta account connected, but no Facebook Pages were saved yet.${reason ? ` ${reason}` : ''}`,
          type: 'warning',
        });
      }
      // The pages call may have just synced Pages: refresh account list/counts silently.
      void Promise.all([getMetaConnections(), getMetaStatus()])
        .then(([freshConns, freshStatus]) => {
          if (Array.isArray(freshConns)) setConnections(freshConns);
          if (freshStatus) setStatus(freshStatus);
        })
        .catch(() => { });
    } catch {
      setMessage({
        text: 'Meta account connected, but Facebook Pages could not be loaded yet. Open an automation and use Refresh Pages.',
        type: 'warning',
      });
    }
  };

  const handleConnectMeta = async () => {
    try {
      const res = await getMetaAuthUrl();
      if (res.url) {
        window.location.href = res.url;
      }
    } catch (err: any) {
      setMessage({ text: err.response?.data?.error?.message || err.message || 'Failed to initiate Meta OAuth.', type: 'error' });
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Are you sure you want to disconnect your Meta account? Previously imported leads and automations will be preserved.')) {
      return;
    }
    try {
      await disconnectMeta();
      setMessage({ text: 'Meta account disconnected successfully.', type: 'success' });
      await loadData();
    } catch (err: any) {
      setMessage({ text: 'Failed to disconnect Meta account.', type: 'error' });
    }
  };

  // Dependent Dropdown Handlers
  const buildAutoMappingsForFields = (fields: Array<{ key: string; label?: string }>): MetaFieldMappingItem[] => {
    if (!Array.isArray(fields) || fields.length === 0) return [];
    const autoMappings: MetaFieldMappingItem[] = [];
    for (const f of fields) {
      const keyLower = String(f.key || '').toLowerCase();
      const suggestedSeeakkKey = DEFAULT_AUTO_MAPPING[keyLower];
      if (suggestedSeeakkKey) {
        autoMappings.push({
          metaFieldName: f.key,
          metaFieldLabel: f.label || f.key,
          seeakkFieldKey: suggestedSeeakkKey,
        });
      }
    }
    if (autoMappings.length === 0) {
      autoMappings.push({
        metaFieldName: fields[0].key,
        metaFieldLabel: fields[0].label || fields[0].key,
        seeakkFieldKey: 'name',
      });
    }
    return autoMappings;
  };

  const classifyFormsError = (err: any): { status: 'permission_error' | 'error'; message: string } => {
    const httpStatus = err?.response?.status;
    const errorCode = String(err?.response?.data?.errorCode || '');
    const apiMsg = String(err?.response?.data?.message || err?.response?.data?.error?.message || err?.message || '');
    if (
      httpStatus === 401 ||
      httpStatus === 403 ||
      errorCode === 'META_INSUFFICIENT_PERMISSIONS' ||
      errorCode === 'META_TOKEN_INVALID' ||
      /permission|leads_retrieval|pages_manage_ads|leads access|expired meta token|reconnect/i.test(apiMsg)
    ) {
      return {
        status: 'permission_error',
        message: 'Insufficient permissions to retrieve forms.',
      };
    }
    return {
      status: 'error',
      message: 'Failed to load forms.',
    };
  };

  const loadPagesForConnection = async (
    connId: string,
    options?: { forceRefresh?: boolean; preservePageId?: string; preserveMappings?: boolean },
  ): Promise<any[]> => {
    const reqId = ++pagesReqSeqRef.current;
    pagesAbortRef.current?.abort();
    const controller = new AbortController();
    pagesAbortRef.current = controller;

    if (!connId) {
      setFetchingPages(false);
      setPagesStatus('idle');
      setPagesFeedback('');
      setAvailablePages([]);
      return [];
    }

    setFetchingPages(true);
    setPagesStatus('loading');
    setPagesFeedback('Loading authorized Pages...');
    setPagesDiagnostics(null);

    try {
      const { pages, diagnostics } = await getMetaPagesForConnectionWithDiagnostics(connId, {
        signal: controller.signal,
        forceRefresh: options?.forceRefresh,
      });
      if (reqId !== pagesReqSeqRef.current) return [];
      setPagesDiagnostics(diagnostics);

      const safePages = Array.isArray(pages) ? pages : [];
      setAvailablePages(safePages);

      if (safePages.length === 0) {
        setPagesStatus('empty');
        setPagesFeedback('No Pages authorized for this connection.');
        setSelectedPageConnectionId('');
        setSelectedMetaFormId('');
        setSelectedFormName('');
        setAvailableForms([]);
        setFormsStatus('idle');
        setFormsFeedback('');
        setAvailableMetaFields([]);
        if (!options?.preserveMappings) setFieldMappings([]);
      } else {
        setPagesStatus('loaded');
        setPagesFeedback(`${safePages.length} authorized Page${safePages.length === 1 ? '' : 's'} loaded.`);
        if (options?.preservePageId) {
          const stillExists = safePages.find((p) => String(p.id) === String(options.preservePageId));
          if (!stillExists) {
            setSelectedPageConnectionId('');
            setSelectedMetaFormId('');
            setSelectedFormName('');
            setAvailableForms([]);
            setFormsStatus('idle');
            setFormsFeedback('');
            setAvailableMetaFields([]);
            if (!options?.preserveMappings) setFieldMappings([]);
          }
        }
      }

      // Sync updated account display name / connectedPagesCount silently after live backend discovery
      void Promise.all([getMetaConnections(), getMetaStatus()])
        .then(([freshConns, freshStatus]) => {
          if (Array.isArray(freshConns)) setConnections(freshConns);
          if (freshStatus) setStatus(freshStatus);
        })
        .catch(() => { });

      return safePages;
    } catch (err: any) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED' || reqId !== pagesReqSeqRef.current) {
        return [];
      }
      console.error('Failed to load pages for connection:', err);
      const classified = classifyFormsError(err);
      const errorCode = String(err?.response?.data?.errorCode || '');
      const backendMessage = String(err?.response?.data?.message || '').trim();
      setAvailablePages([]);
      setPagesStatus(classified.status);
      setPagesFeedback(
        classified.status === 'permission_error'
          ? backendMessage || 'Meta permission or asset-access error when loading Pages.'
          : errorCode === 'META_APP_PROOF_REQUIRED' || errorCode === 'META_GRAPH_REQUEST_ERROR'
            ? backendMessage
            : 'Failed to load authorized Pages.',
      );
      if (!options?.preserveMappings) {
        setSelectedPageConnectionId('');
        setSelectedMetaFormId('');
        setSelectedFormName('');
        setAvailableForms([]);
        setAvailableMetaFields([]);
        setFieldMappings([]);
      }
      return [];
    } finally {
      if (reqId === pagesReqSeqRef.current) {
        setFetchingPages(false);
      }
    }
  };

  const handleConnectionChange = async (connId: string) => {
    pagesReqSeqRef.current += 1;
    formsReqSeqRef.current += 1;
    fieldsReqSeqRef.current += 1;
    pagesAbortRef.current?.abort();
    formsAbortRef.current?.abort();
    fieldsAbortRef.current?.abort();

    setSelectedConnectionId(connId);
    setSelectedPageConnectionId('');
    setAvailablePages([]);
    setSelectedMetaFormId('');
    setSelectedFormName('');
    setAvailableForms([]);
    setFetchingForms(false);
    setFormsStatus('idle');
    setFormsFeedback('');
    setAvailableMetaFields([]);
    setFetchingFields(false);
    setFieldsFeedback(null);
    setFieldMappings([]);

    if (connId) {
      await loadPagesForConnection(connId);
    } else {
      setFetchingPages(false);
      setPagesStatus('idle');
      setPagesFeedback('');
    }
  };

  const loadFormsForPage = async (
    pageConnId: string,
    options?: { forceRefresh?: boolean; preserveFormId?: string; preserveMappings?: boolean },
  ): Promise<any[]> => {
    const reqId = ++formsReqSeqRef.current;
    formsAbortRef.current?.abort();
    const controller = new AbortController();
    formsAbortRef.current = controller;

    if (!pageConnId) {
      setFetchingForms(false);
      setFormsStatus('idle');
      setFormsFeedback('');
      setAvailableForms([]);
      return [];
    }

    setFetchingForms(true);
    setFormsStatus('loading');
    setFormsFeedback('');

    try {
      const forms = await getMetaPageForms(pageConnId, {
        signal: controller.signal,
        forceRefresh: options?.forceRefresh,
      });
      if (reqId !== formsReqSeqRef.current) return [];

      const safeForms = Array.isArray(forms) ? forms : [];
      setAvailableForms(safeForms);

      if (safeForms.length === 0) {
        setFormsStatus('empty');
        setFormsFeedback('No published forms found for this Page.');
        setSelectedMetaFormId('');
        setSelectedFormName('');
        setAvailableMetaFields([]);
        if (!options?.preserveMappings) setFieldMappings([]);
      } else {
        setFormsStatus('loaded');
        setFormsFeedback('Forms loaded successfully.');
        if (options?.preserveFormId) {
          const stillExists = safeForms.find(
            (f) => String(f.metaFormId || f.id) === String(options.preserveFormId),
          );
          if (!stillExists) {
            setSelectedMetaFormId('');
            setSelectedFormName('');
            setAvailableMetaFields([]);
            if (!options?.preserveMappings) setFieldMappings([]);
          }
        }
      }

      return safeForms;
    } catch (err: any) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED' || reqId !== formsReqSeqRef.current) {
        return [];
      }
      console.error('Failed to load forms for page:', err);
      const classified = classifyFormsError(err);
      setAvailableForms([]);
      setFormsStatus(classified.status);
      setFormsFeedback(classified.message);
      if (!options?.preserveMappings) {
        setSelectedMetaFormId('');
        setSelectedFormName('');
        setAvailableMetaFields([]);
        setFieldMappings([]);
      }
      return [];
    } finally {
      if (reqId === formsReqSeqRef.current) {
        setFetchingForms(false);
      }
    }
  };

  const handlePageChange = async (pageConnId: string) => {
    fieldsReqSeqRef.current += 1;
    fieldsAbortRef.current?.abort();

    setSelectedPageConnectionId(pageConnId);
    setSelectedMetaFormId('');
    setSelectedFormName('');
    setAvailableForms([]);
    setAvailableMetaFields([]);
    setFetchingFields(false);
    setFieldsFeedback(null);
    setFieldMappings([]);

    if (pageConnId) {
      await loadFormsForPage(pageConnId);
    } else {
      formsReqSeqRef.current += 1;
      formsAbortRef.current?.abort();
      setFetchingForms(false);
      setFormsStatus('idle');
      setFormsFeedback('');
    }
  };

  const loadFormFields = async (
    pageConnId: string,
    metaFormId: string,
    options?: { keepExistingMappings?: boolean },
  ) => {
    const reqId = ++fieldsReqSeqRef.current;
    fieldsAbortRef.current?.abort();
    const controller = new AbortController();
    fieldsAbortRef.current = controller;

    if (!pageConnId || !metaFormId) {
      setFetchingFields(false);
      setAvailableMetaFields([]);
      setFieldsFeedback(null);
      return;
    }

    setFetchingFields(true);
    setFieldsFeedback(null);
    try {
      const fields = await getMetaFormFields(pageConnId, metaFormId, { signal: controller.signal });
      if (reqId !== fieldsReqSeqRef.current) return;

      const safeFields = Array.isArray(fields) ? fields : [];
      setAvailableMetaFields(safeFields);

      if (!options?.keepExistingMappings && safeFields.length > 0) {
        setFieldMappings(buildAutoMappingsForFields(safeFields));
      }
    } catch (err: any) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED' || reqId !== fieldsReqSeqRef.current) {
        return;
      }
      console.error('Failed to fetch Meta form fields:', err);
      const classified = classifyFormsError(err);
      setAvailableMetaFields([]);
      setFieldsFeedback(classified.status === 'permission_error' ? 'Insufficient permissions to load form questions.' : 'Failed to load form questions.');
    } finally {
      if (reqId === fieldsReqSeqRef.current) {
        setFetchingFields(false);
      }
    }
  };

  const handleFormChange = async (metaFormId: string) => {
    setSelectedMetaFormId(metaFormId);
    const formObj = availableForms.find((f) => String(f.metaFormId || f.id) === String(metaFormId));
    setSelectedFormName(formObj ? (formObj.name || formObj.formName || 'Meta Form') : '');
    setAvailableMetaFields([]);
    setFieldsFeedback(null);
    setFieldMappings([]);

    if (selectedPageConnectionId && metaFormId) {
      await loadFormFields(selectedPageConnectionId, metaFormId);
    } else {
      fieldsReqSeqRef.current += 1;
      fieldsAbortRef.current?.abort();
      setFetchingFields(false);
    }
  };

  const handleOpenCreate = () => {
    pagesReqSeqRef.current += 1;
    formsReqSeqRef.current += 1;
    fieldsReqSeqRef.current += 1;
    pagesAbortRef.current?.abort();
    formsAbortRef.current?.abort();
    fieldsAbortRef.current?.abort();

    setEditingAutomationId(null);
    setWorkflowName('');
    setSelectedPageConnectionId('');
    setAvailablePages([]);
    setFetchingPages(false);
    setPagesStatus('idle');
    setPagesFeedback('');
    setSelectedMetaFormId('');
    setSelectedFormName('');
    setAvailableForms([]);
    setFetchingForms(false);
    setFormsStatus('idle');
    setFormsFeedback('');
    setAvailableMetaFields([]);
    setFetchingFields(false);
    setFieldsFeedback(null);
    setFormEnabled(true);
    setSelectedStageId(stages[0]?.id || '');
    setSelectedSourceId(sources[0]?.id || '');
    setAssignmentType('UNASSIGNED');
    setAssignmentUserId('');
    setRoundRobinUserIds([]);
    setFieldMappings([]);
    setIsModalOpen(true);

    const firstConnId = connections[0]?.id || '';
    setSelectedConnectionId(firstConnId);
    if (firstConnId) {
      void handleConnectionChange(firstConnId);
    }
  };

  const handleOpenEdit = async (auto: any) => {
    pagesReqSeqRef.current += 1;
    formsReqSeqRef.current += 1;
    fieldsReqSeqRef.current += 1;
    pagesAbortRef.current?.abort();
    formsAbortRef.current?.abort();
    fieldsAbortRef.current?.abort();

    setEditingAutomationId(auto.id);
    setWorkflowName(auto.name || auto.formName || '');
    setFormEnabled(Boolean(auto.enabled));
    setSelectedStageId(auto.defaultLeadStage?.id || auto.defaultLeadStageId || (stages[0]?.id || ''));
    setSelectedSourceId(auto.leadSource?.id || auto.leadSourceId || (sources[0]?.id || ''));
    setAssignmentType(auto.assignmentType || 'UNASSIGNED');
    setAssignmentUserId(auto.assignmentUser?.id || auto.assignmentUserId || '');
    setRoundRobinUserIds(auto.roundRobinUserIds || []);

    const mappings: MetaFieldMappingItem[] = (auto.fieldMappings || []).map((m: any) => ({
      metaFieldName: m.metaFieldName,
      metaFieldLabel: m.metaFieldLabel || m.metaFieldName,
      seeakkFieldKey: m.seeakkFieldKey,
    }));
    setFieldMappings(mappings);

    const connId = auto.metaConnectionId || connections[0]?.id || '';
    setSelectedConnectionId(connId);
    setAvailablePages([]);
    setFetchingPages(false);
    setPagesStatus('idle');
    setPagesFeedback('');
    setAvailableForms([]);
    setAvailableMetaFields([]);
    setFormsStatus('idle');
    setFormsFeedback('');
    setFieldsFeedback(null);

    const pageConnId = auto.metaPageConnectionId || '';
    const formId = auto.metaFormId || '';
    setSelectedPageConnectionId(pageConnId);
    setSelectedMetaFormId(formId);
    setSelectedFormName(auto.formName || '');
    setIsModalOpen(true);

    if (connId) {
      await loadPagesForConnection(connId, { preservePageId: pageConnId, preserveMappings: true });
    }

    if (pageConnId) {
      await loadFormsForPage(pageConnId, { preserveFormId: formId, preserveMappings: true });
      if (formId) {
        await loadFormFields(pageConnId, formId, { keepExistingMappings: mappings.length > 0 });
      }
    }
  };

  const handleSaveAutomation = async () => {
    if (!workflowName.trim()) {
      setMessage({ text: 'Automation Name is required.', type: 'error' });
      return;
    }
    if (!selectedPageConnectionId) {
      setMessage({ text: 'Facebook Page is required.', type: 'error' });
      return;
    }
    if (!selectedMetaFormId) {
      setMessage({ text: 'Lead Form is required.', type: 'error' });
      return;
    }
    const validMappings = fieldMappings.filter((m) => m.metaFieldName && m.seeakkFieldKey && m.seeakkFieldKey !== 'ignore');
    if (validMappings.length === 0) {
      setMessage({ text: 'At least one valid field mapping row is required.', type: 'error' });
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const payload = {
        name: workflowName.trim(),
        metaConnectionId: selectedConnectionId || undefined,
        metaPageConnectionId: selectedPageConnectionId,
        metaFormId: selectedMetaFormId,
        formName: selectedFormName || workflowName.trim(),
        enabled: formEnabled,
        defaultLeadStageId: selectedStageId || null,
        leadSourceId: selectedSourceId || null,
        assignmentType,
        assignmentUserId: assignmentType === 'SPECIFIC_USER' ? assignmentUserId || null : null,
        roundRobinUserIds: assignmentType === 'ROUND_ROBIN' ? roundRobinUserIds : [],
        fieldMappings: validMappings,
      };

      if (editingAutomationId) {
        await updateMetaAutomation(editingAutomationId, payload);
        setMessage({ text: `Automation "${workflowName.trim()}" updated successfully.`, type: 'success' });
      } else {
        await createMetaAutomation(payload);
        setMessage({ text: `Automation "${workflowName.trim()}" created successfully.`, type: 'success' });
      }

      setIsModalOpen(false);
      await loadData();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.error?.message || err.message || 'Failed to save automation configuration.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      await toggleMetaAutomation(id, !currentStatus);
      setMessage({ text: `Automation ${!currentStatus ? 'activated' : 'deactivated'} successfully.`, type: 'success' });
      await loadData();
    } catch (err: any) {
      setMessage({ text: 'Failed to update automation status.', type: 'error' });
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      await duplicateMetaAutomation(id);
      setMessage({ text: 'Automation duplicated successfully as inactive draft.', type: 'success' });
      await loadData();
    } catch (err: any) {
      setMessage({ text: 'Failed to duplicate automation.', type: 'error' });
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete the automation "${name}"? This action cannot be undone.`)) {
      return;
    }
    try {
      await deleteMetaAutomation(id);
      setMessage({ text: 'Automation deleted successfully.', type: 'success' });
      await loadData();
    } catch (err: any) {
      setMessage({ text: 'Failed to delete automation.', type: 'error' });
    }
  };

  const handleRetryImport = async (importId: string) => {
    try {
      await retryMetaFailedImport(importId);
      setMessage({ text: 'Retry initiated successfully.', type: 'success' });
      await loadData();
    } catch (err: any) {
      setMessage({ text: 'Retry failed.', type: 'error' });
    }
  };

  const handleSubscribePage = async (pageId: string) => {
    setSubscribingPageId(pageId);
    try {
      const res = await subscribeMetaPage(pageId);
      if (res.data?.subscribed) {
        setMessage({ text: 'Facebook Page successfully subscribed to Meta Leadgen webhook.', type: 'success' });
      } else {
        setMessage({ text: res.data?.message || 'Webhook subscription failed. Check Meta Page permissions.', type: 'error' });
      }
      await loadData();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.error?.message || err.message || 'Failed to subscribe page.', type: 'error' });
    } finally {
      setSubscribingPageId(null);
    }
  };

  const handleAddMappingRow = () => {
    const defaultMetaField = availableMetaFields[0]?.key || 'full_name';
    setFieldMappings([
      ...fieldMappings,
      {
        metaFieldName: defaultMetaField,
        metaFieldLabel: availableMetaFields[0]?.label || defaultMetaField,
        seeakkFieldKey: 'name',
      },
    ]);
  };

  const handleRemoveMappingRow = (index: number) => {
    setFieldMappings(fieldMappings.filter((_, i) => i !== index));
  };

  const handleAutoSuggestMappings = () => {
    if (availableMetaFields.length === 0) return;
    const suggested: MetaFieldMappingItem[] = [];
    for (const mf of availableMetaFields) {
      const keyLower = mf.key.toLowerCase();
      const seeakkKey = DEFAULT_AUTO_MAPPING[keyLower];
      if (seeakkKey) {
        suggested.push({
          metaFieldName: mf.key,
          metaFieldLabel: mf.label || mf.key,
          seeakkFieldKey: seeakkKey,
        });
      }
    }
    if (suggested.length > 0) {
      setFieldMappings(suggested);
      setMessage({ text: `Auto-mapped ${suggested.length} compatible field(s).`, type: 'success' });
    } else {
      setMessage({ text: 'No standard auto-mapping matches found. Please add mappings manually.', type: 'error' });
    }
  };

  const isConnected = status?.status === 'CONNECTED';

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="ui-kpi-icon">
                <Facebook size={24} />
              </div>
              <div>
                <h1 className="ui-page-title">Meta Ads</h1>
                <p className="text-xs text-ink-faint">
                  Configure multi-automation workflows to capture leads from Facebook &amp; Instagram Lead Ads into Seeakk CRM.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isConnected ? (
              <>
                <button
                  type="button"
                  onClick={handleConnectMeta}
                  className="ui-btn ui-btn-secondary"
                >
                  <RefreshCw size={14} /> Reconnect
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="ui-btn ui-btn-secondary text-red-700 hover:bg-red-50 hover:text-red-800"
                >
                  <Power size={14} /> Disconnect
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleConnectMeta}
                className="ui-btn ui-btn-primary"
              >
                <Facebook size={16} /> Connect Meta Account
              </button>
            )}
          </div>
        </div>

        {message && (
          <div
            className={`p-4 rounded-control text-xs font-medium flex items-center gap-2 ${message.type === 'success'
              ? 'bg-accent-faint text-emerald-800 border border-accent/40'
              : message.type === 'warning'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-red-50 text-red-700 border border-red-200'
              }`}
          >
            {message.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            {message.text}
          </div>
        )}

        {/* Metrics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="ui-surface p-4 space-y-1">
            <span className="text-xs font-medium text-ink-faint">Connection Status</span>
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-brand animate-pulse' : 'bg-gray-300'}`} />
              <span className="text-base font-semibold text-ink">{isConnected ? 'Connected' : 'Not Connected'}</span>
            </div>
            <span className="text-xs text-ink-faint block truncate">{status?.accountName || 'No account linked'}</span>
          </div>

          <div className="ui-surface p-4 space-y-1">
            <span className="text-xs font-medium text-ink-faint">Active Automations</span>
            <div className="text-xl font-semibold text-ink">{automations.filter((a) => a.enabled).length}</div>
            <span className="text-xs text-ink-faint block">{automations.length} Total Workflows</span>
          </div>

          <div className="ui-surface p-4 space-y-1">
            <span className="text-xs font-medium text-ink-faint">Imported Today</span>
            <div className="text-xl font-semibold text-emerald-800">{status?.importedToday || 0}</div>
            <span className="text-xs text-ink-faint block">{status?.importedMonth || 0} This Month</span>
          </div>

          <div className="ui-surface p-4 space-y-1">
            <span className="text-xs font-medium text-ink-faint">Failed Imports</span>
            <div className="text-xl font-semibold text-red-700">{status?.failedImports || 0}</div>
            <span className="text-xs text-ink-faint block truncate">
              Last Sync: {status?.lastSync ? new Date(status.lastSync).toLocaleTimeString() : 'Never'}
            </span>
          </div>
        </div>

        {/* Tabs & Main Container */}
        <div className="ui-surface overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-line px-6 pt-4 gap-4">
            <div className="flex gap-6 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('automations')}
                className={`shrink-0 whitespace-nowrap pb-3 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${activeTab === 'automations' ? 'border-emerald-600 text-emerald-800' : 'border-transparent text-ink-faint hover:text-gray-700'
                  }`}
              >
                <Workflow size={14} /> Meta Lead Automations ({automations.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pages')}
                className={`shrink-0 whitespace-nowrap pb-3 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${activeTab === 'pages' ? 'border-emerald-600 text-emerald-800' : 'border-transparent text-ink-faint hover:text-gray-700'
                  }`}
              >
                <Layers size={14} /> Connected Accounts &amp; Pages ({connections.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('activity')}
                className={`shrink-0 whitespace-nowrap pb-3 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 cursor-pointer ${activeTab === 'activity' ? 'border-emerald-600 text-emerald-800' : 'border-transparent text-ink-faint hover:text-gray-700'
                  }`}
              >
                <Activity size={14} /> Sync Activity ({syncLogs.length})
              </button>
            </div>

            {activeTab === 'automations' && (
              <button
                type="button"
                onClick={handleOpenCreate}
                disabled={!isConnected}
                className="ui-btn ui-btn-primary mb-3"
              >
                <Plus size={16} /> Create Automation
              </button>
            )}
          </div>

          <div className="p-6">
            {/* Tab 1: Meta Lead Automations */}
            {activeTab === 'automations' && (
              <div className="space-y-4">
                {!isConnected ? (
                  <div className="text-center py-12 space-y-4 max-w-md mx-auto">
                    <div className="w-16 h-16 bg-accent-soft text-emerald-800 rounded-full flex items-center justify-center mx-auto">
                      <Facebook size={32} />
                    </div>
                    <h3 className="ui-section-title">Connect Meta Account</h3>
                    <p className="text-xs text-ink-faint">
                      Connect your Facebook Business account to set up lead form automations, field mappings, and automatic lead creation.
                    </p>
                    <button
                      type="button"
                      onClick={handleConnectMeta}
                      className="ui-btn ui-btn-primary"
                    >
                      <Facebook size={16} /> Connect Meta Account
                    </button>
                  </div>
                ) : automations.length === 0 ? (
                  <div className="text-center py-12 space-y-4 border border-dashed border-line rounded-surface bg-canvas">
                    <Workflow className="w-12 h-12 text-gray-300 mx-auto" />
                    <div>
                      <h3 className="text-sm font-semibold text-ink">No Meta Lead Automations Configured</h3>
                      <p className="text-xs text-ink-faint mt-1 max-w-sm mx-auto">
                        Create your first automation workflow to map Facebook Lead Ads forms to Seeakk CRM lead fields.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="ui-btn ui-btn-primary"
                    >
                      <Plus size={16} /> Create First Automation
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {automations.map((auto) => (
                      <div
                        key={auto.id}
                        className="ui-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-sm text-ink">{auto.name}</span>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(auto.id, auto.enabled)}
                              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${auto.enabled
                                ? 'bg-accent-faint text-emerald-800 border-accent/40 hover:bg-accent-soft'
                                : 'bg-gray-100 text-ink-soft border-line hover:bg-gray-200'
                                }`}
                            >
                              {auto.enabled ? '● Active' : '○ Inactive'}
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-ink-soft">
                            <div>
                              <span className="text-xs text-ink-faint font-medium block">Account</span>
                              <span className="font-semibold text-ink truncate block">{auto.metaConnectionName}</span>
                            </div>
                            <div>
                              <span className="text-xs text-ink-faint font-medium block">Page</span>
                              <span className="font-semibold text-ink truncate block">{auto.pageName}</span>
                            </div>
                            <div>
                              <span className="text-xs text-ink-faint font-medium block">Lead Form</span>
                              <span className="font-semibold text-ink truncate block">{auto.formName}</span>
                            </div>
                            <div>
                              <span className="text-xs text-ink-faint font-medium block">Field Mappings</span>
                              <span className="font-semibold text-ink block">{auto.fieldMappings?.length || 0} fields</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-faint pt-1 border-t border-line">
                            <span>Stage: <strong className="text-gray-700">{auto.defaultLeadStage?.name || 'Default'}</strong></span>
                            <span>Source: <strong className="text-gray-700">{auto.leadSource?.name || 'Meta Ads'}</strong></span>
                            <span>Assignment: <strong className="text-gray-700">{sentenceCase(auto.assignmentType)}</strong></span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 shrink-0 self-end md:self-center pt-2 md:pt-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(auto)}
                            title="Edit Automation"
                            className="ui-icon-btn"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(auto.id)}
                            title="Duplicate Automation"
                            className="ui-icon-btn"
                          >
                            <Copy size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(auto.id, auto.name)}
                            title="Delete Automation"
                            className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Connected Accounts & Pages */}
            {activeTab === 'pages' && (
              <div className="space-y-6">
                {connections.length === 0 ? (
                  <div className="text-center py-8 text-xs text-ink-faint">No Meta Business accounts connected yet.</div>
                ) : (
                  connections.map((conn) => (
                    <div key={conn.id} className="border border-line rounded-control overflow-hidden">
                      <div className="bg-canvas px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Facebook size={16} className="text-emerald-800" />
                          <span className="font-semibold text-xs text-ink">{conn.metaUserName || 'Meta Business Account'}</span>
                          <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                            {sentenceCase(conn.status)}
                          </span>
                        </div>
                        <span className="text-xs text-ink-faint font-medium">Meta User ID: {conn.metaUserId}</span>
                      </div>

                      <div className="p-4 space-y-2">
                        <h4 className="text-sm font-semibold text-ink">Connected Pages</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {conn.pages?.map((page: any) => (
                            <div key={page.id} className="p-3 border border-line rounded-control bg-canvas flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-semibold text-xs text-ink block">{page.pageName}</span>
                                <span className="text-xs text-ink-faint">Page ID: {page.metaPageId}</span>
                                <div className="mt-1 flex items-center gap-1.5">
                                  {page.subscribedToLeadgen ? (
                                    <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                                      <CheckCircle2 size={10} /> Webhook Subscribed
                                    </span>
                                  ) : (
                                    <span className="ui-chip border-transparent bg-amber-50 text-amber-800">
                                      <AlertCircle size={10} /> Webhook Not Subscribed
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {!page.subscribedToLeadgen && (
                                  <button
                                    type="button"
                                    onClick={() => handleSubscribePage(page.id)}
                                    disabled={subscribingPageId === page.id}
                                    className="ui-btn ui-btn-primary"
                                  >
                                    <Zap size={11} className={subscribingPageId === page.id ? 'animate-spin' : ''} />
                                    {subscribingPageId === page.id ? 'Subscribing...' : 'Subscribe Webhook'}
                                  </button>
                                )}
                                <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
                                  {sentenceCase(page.status)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 3: Sync Activity */}
            {activeTab === 'activity' && (
              <div className="overflow-x-auto">
                <table className="ui-table [&_td]:bg-canvas">
                  <thead>
                    <tr>
                      <th className="ui-th">Received Time</th>
                      <th className="ui-th">Meta Lead ID</th>
                      <th className="ui-th">Status</th>
                      <th className="ui-th">Created Lead</th>
                      <th className="ui-th">Stage</th>
                      <th className="ui-th">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {syncLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="ui-td text-center text-ink-faint">
                          No lead imports recorded yet.
                        </td>
                      </tr>
                    ) : (
                      syncLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="ui-td text-ink-soft">{new Date(log.receivedAt).toLocaleString()}</td>
                          <td className="ui-td text-ink">{log.metaLeadId}</td>
                          <td className="ui-td">
                            <span
                              className={`ui-chip border-transparent ${log.status === 'IMPORTED'
                                ? 'bg-accent-soft text-emerald-800'
                                : log.status === 'PROCESSING'
                                  ? 'bg-accent-soft text-emerald-800'
                                  : log.status === 'DUPLICATE'
                                    ? 'bg-accent-soft text-emerald-800'
                                    : 'bg-red-100 text-red-700'
                                }`}
                            >
                              {sentenceCase(log.status)}
                            </span>
                          </td>
                          <td className="ui-td font-medium text-ink">{log.lead?.name || '—'}</td>
                          <td className="ui-td text-ink-soft">{log.lead?.stage?.name || '—'}</td>
                          <td className="ui-td">
                            {log.status !== 'IMPORTED' && log.status !== 'DUPLICATE' && (
                              <button
                                type="button"
                                onClick={() => handleRetryImport(log.id)}
                                className="text-emerald-800 hover:text-emerald-800 font-medium text-xs flex items-center gap-1 cursor-pointer"
                              >
                                <RefreshCw size={12} /> Retry
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Lead Quality (Conversions API, PO-71): SYSTEM_CONFIG or superadmin only; renders nothing for anyone else. */}
        <MetaLeadQualitySection />

        {/* Create / Edit Automation Modal */}
        {isModalOpen && (
          <DialogFrame
            labelledBy="meta-automation-title"
            className="flex max-w-3xl flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className=" px-6 py-4 border-b border-line flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-accent-soft text-emerald-800 rounded-control">
                  <Workflow size={20} />
                </div>
                <div>
                  <h3 id="meta-automation-title" className="ui-section-title">
                    {editingAutomationId ? 'Edit Meta Lead Automation' : 'Create Meta Lead Automation'}
                  </h3>
                  <p className="text-xs text-ink-faint">Configure Facebook Lead Ads form mapping &amp; automated lead creation</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="ui-icon-btn" aria-label="Close automation form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1 text-ink">
              {/* 1. Workflow Name */}
              <div>
                <label className="ui-label block mb-1.5">
                  1. Automation Name <span className="text-red-700">*</span>
                </label>
                <input
                  type="text"
                  value={workflowName}
                  onChange={(e) => setWorkflowName(e.target.value)}
                  placeholder="e.g. Kerala Property Campaign Leads"
                  className="ui-input"
                />
              </div>

              {/* 2. Connected Account & Page Selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="ui-label block mb-1.5">
                    2. Meta Connection <span className="text-red-700">*</span>
                  </label>
                  <select
                    value={selectedConnectionId}
                    onChange={(e) => void handleConnectionChange(e.target.value)}
                    className="ui-input"
                  >
                    <option value="">Select Meta Connection...</option>
                    {connections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.metaUserName || 'Meta Account'} ({sentenceCase(c.status)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="ui-label block">
                      3. Facebook Page <span className="text-red-700">*</span>
                    </label>
                    {selectedConnectionId && (
                      <button
                        type="button"
                        onClick={() =>
                          void loadPagesForConnection(selectedConnectionId, {
                            forceRefresh: true,
                            preservePageId: selectedPageConnectionId,
                            preserveMappings: true,
                          })
                        }
                        disabled={fetchingPages}
                        className="text-xs text-emerald-800 hover:text-emerald-800 font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw size={11} className={fetchingPages ? 'animate-spin' : ''} /> Refresh Pages
                      </button>
                    )}
                  </div>
                  <select
                    value={selectedPageConnectionId}
                    onChange={(e) => void handlePageChange(e.target.value)}
                    disabled={!selectedConnectionId || fetchingPages || availablePages.length === 0}
                    className="ui-input"
                  >
                    <option value="">
                      {!selectedConnectionId
                        ? 'Select Meta Connection first...'
                        : fetchingPages
                          ? 'Loading authorized Pages...'
                          : pagesStatus === 'empty'
                            ? 'No Pages authorized for this connection.'
                            : pagesStatus === 'permission_error'
                              ? 'Meta permission or asset-access error.'
                              : pagesStatus === 'error'
                                ? 'Failed to load Pages.'
                                : 'Select Facebook Page...'}
                    </option>
                    {availablePages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.pageName} (ID: {p.metaPageId})
                      </option>
                    ))}
                  </select>

                  {selectedConnectionId && !fetchingPages && pagesStatus !== 'idle' && (
                    <div className="mt-2 text-xs">
                      {pagesStatus === 'loaded' && (
                        <span className="inline-flex items-center gap-1.5 text-emerald-800 font-medium">
                          <CheckCircle2 size={13} />
                          {pagesFeedback}
                        </span>
                      )}

                      {pagesStatus === 'empty' && (
                        <div className="w-full rounded-control bg-amber-50 border border-amber-200 px-3 py-2 text-amber-800 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-start gap-1.5 font-medium">
                            <AlertCircle size={13} className="shrink-0 mt-0.5" />
                            <span>
                              No Pages authorized for this connection.
                              {pagesDiagnostics && (
                                <span className="block font-normal text-amber-800">
                                  {describeMetaPagesDiagnostics(pagesDiagnostics)}
                                </span>
                              )}
                            </span>
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={handleConnectMeta}
                              className="font-medium text-emerald-800 hover:underline cursor-pointer"
                            >
                              Reconnect
                            </button>
                            <button
                              type="button"
                              onClick={() => void loadPagesForConnection(selectedConnectionId, { forceRefresh: true })}
                              className="font-medium text-amber-900 hover:underline cursor-pointer"
                            >
                              Retry
                            </button>
                          </div>
                        </div>
                      )}

                      {pagesStatus === 'permission_error' && (
                        <div className="w-full rounded-control bg-red-50 border border-red-200 px-3 py-2 text-red-700 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <XCircle size={13} className="shrink-0" />
                            Insufficient permissions or asset access to list Pages. Reconnect and select your Pages.
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={handleConnectMeta}
                              className="font-medium text-emerald-800 hover:underline cursor-pointer"
                            >
                              Reconnect
                            </button>
                            <button
                              type="button"
                              onClick={() => void loadPagesForConnection(selectedConnectionId, { forceRefresh: true })}
                              className="font-medium text-red-700 hover:underline cursor-pointer"
                            >
                              Retry
                            </button>
                          </div>
                        </div>
                      )}

                      {pagesStatus === 'error' && (
                        <div className="w-full rounded-control bg-red-50 border border-red-200 px-3 py-2 text-red-700 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <XCircle size={13} className="shrink-0" />
                            Failed to load authorized Pages.
                          </span>
                          <button
                            type="button"
                            onClick={() => void loadPagesForConnection(selectedConnectionId, { forceRefresh: true })}
                            className="font-medium text-red-700 hover:underline cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 3. Lead Form Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="ui-label block">
                    4. Facebook Lead Form <span className="text-red-700">*</span>
                  </label>
                  {selectedPageConnectionId && (
                    <button
                      type="button"
                      onClick={() =>
                        void loadFormsForPage(selectedPageConnectionId, {
                          forceRefresh: true,
                          preserveFormId: selectedMetaFormId,
                          preserveMappings: true,
                        })
                      }
                      disabled={fetchingForms}
                      className="text-xs text-emerald-800 hover:text-emerald-800 font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={11} className={fetchingForms ? 'animate-spin' : ''} /> Refresh Live Forms
                    </button>
                  )}
                </div>
                <select
                  value={selectedMetaFormId}
                  onChange={(e) => void handleFormChange(e.target.value)}
                  disabled={!selectedPageConnectionId || fetchingForms || availableForms.length === 0}
                  className="ui-input"
                >
                  <option value="">
                    {fetchingForms
                      ? 'Loading forms from Meta Graph API...'
                      : formsStatus === 'empty'
                        ? 'No published forms found for this Page.'
                        : formsStatus === 'permission_error'
                          ? 'Insufficient permissions to retrieve forms.'
                          : formsStatus === 'error'
                            ? 'Failed to load forms.'
                            : 'Select Lead Form...'}
                  </option>
                  {availableForms.map((f) => (
                    <option key={f.id || f.metaFormId} value={f.metaFormId || f.id}>
                      {f.name || f.formName} ({f.status || 'ACTIVE'})
                    </option>
                  ))}
                </select>

                {selectedPageConnectionId && !fetchingForms && formsStatus !== 'idle' && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    {formsStatus === 'loaded' && (
                      <span className="inline-flex items-center gap-1.5 text-emerald-800 font-medium">
                        <CheckCircle2 size={13} />
                        {formsFeedback} ({availableForms.length} form{availableForms.length === 1 ? '' : 's'})
                      </span>
                    )}

                    {formsStatus === 'empty' && (
                      <div className="w-full rounded-control bg-amber-50 border border-amber-200 px-3 py-2 text-amber-800 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <AlertCircle size={13} className="shrink-0" />
                          No published forms found for this Page.
                        </span>
                        <button
                          type="button"
                          onClick={() => void loadFormsForPage(selectedPageConnectionId, { forceRefresh: true })}
                          className="font-medium text-amber-900 hover:underline shrink-0 cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    {formsStatus === 'permission_error' && (
                      <div className="w-full rounded-control bg-red-50 border border-red-200 px-3 py-2 text-red-700 flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <XCircle size={13} className="shrink-0" />
                          Insufficient permissions to retrieve forms. Check Meta Leads Access Manager / Page tasks or reconnect.
                        </span>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={handleConnectMeta}
                            className="font-medium text-emerald-800 hover:underline cursor-pointer"
                          >
                            Reconnect
                          </button>
                          <button
                            type="button"
                            onClick={() => void loadFormsForPage(selectedPageConnectionId, { forceRefresh: true })}
                            className="font-medium text-red-700 hover:underline cursor-pointer"
                          >
                            Retry
                          </button>
                        </div>
                      </div>
                    )}

                    {formsStatus === 'error' && (
                      <div className="w-full rounded-control bg-red-50 border border-red-200 px-3 py-2 text-red-700 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <XCircle size={13} className="shrink-0" />
                          Failed to load forms.
                        </span>
                        <button
                          type="button"
                          onClick={() => void loadFormsForPage(selectedPageConnectionId, { forceRefresh: true })}
                          className="font-medium text-red-700 hover:underline cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 4. Field Mapping Builder */}
              <div className="space-y-3 p-4 bg-canvas rounded-surface border border-line">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-ink">
                      5. Field Mapping Schema
                    </h4>
                    <p className="text-xs text-ink-faint">Map Meta Lead Form questions to Seeakk Lead fields.</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {availableMetaFields.length > 0 && (
                      <button
                        type="button"
                        onClick={handleAutoSuggestMappings}
                        className="ui-btn ui-btn-secondary"
                      >
                        Auto-Suggest
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddMappingRow}
                      className="ui-btn ui-btn-secondary"
                    >
                      <Plus size={13} /> Add Row
                    </button>
                  </div>
                </div>

                {fetchingFields ? (
                  <div className="py-6 text-center text-xs text-ink-faint">Loading form question schema from Meta...</div>
                ) : fieldsFeedback ? (
                  <div className="py-4 px-4 rounded-control bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
                    <span>{fieldsFeedback}</span>
                    {selectedPageConnectionId && selectedMetaFormId && (
                      <button
                        type="button"
                        onClick={() => void loadFormFields(selectedPageConnectionId, selectedMetaFormId)}
                        className="font-medium text-red-700 hover:underline cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                ) : fieldMappings.length === 0 ? (
                  <div className="py-6 text-center text-xs text-ink-faint italic">
                    Select a Lead Form to load questions, or click "Add Row" to manually configure field mapping.
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-12 gap-2 text-xs font-medium text-ink-faint px-2">
                      <div className="col-span-5">Seeakk Lead Field (Destination)</div>
                      <div className="col-span-1 text-center max-sm:invisible">Direction</div>
                      <div className="col-span-5">Meta Form Question / Value (Source)</div>
                      <div className="col-span-1 text-right">Action</div>
                    </div>

                    {fieldMappings.map((mapping, idx) => (
                      <div key={idx} className="ui-surface grid grid-cols-12 gap-2 items-center p-2.5">
                        {/* SEEAKK Field (Label) */}
                        <div className="col-span-5">
                          <select
                            value={mapping.seeakkFieldKey}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFieldMappings(
                                fieldMappings.map((m, i) => (i === idx ? { ...m, seeakkFieldKey: val } : m))
                              );
                            }}
                            className="ui-input"
                          >
                            <option value="ignore">-- Do Not Import --</option>
                            {seeakkFields.map((sf) => (
                              <option key={sf.key} value={sf.key}>
                                {sf.label} {sf.isRequired ? '*' : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Direction Indicator */}
                        <div className="col-span-1 text-center font-medium text-ink-faint text-xs">
                          ←
                        </div>

                        {/* Meta Field (Value) */}
                        <div className="col-span-5">
                          <select
                            value={mapping.metaFieldName}
                            onChange={(e) => {
                              const val = e.target.value;
                              const mfObj = availableMetaFields.find((f) => f.key === val);
                              setFieldMappings(
                                fieldMappings.map((m, i) =>
                                  i === idx ? { ...m, metaFieldName: val, metaFieldLabel: mfObj?.label || val } : m
                                )
                              );
                            }}
                            className="ui-input"
                          >
                            {availableMetaFields.map((mf) => (
                              <option key={mf.key} value={mf.key}>
                                {mf.label} ({mf.key})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Remove */}
                        <div className="col-span-1 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveMappingRow(idx)}
                            aria-label="Remove field mapping"
                            className="p-1 text-ink-faint hover:text-red-700 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 5. Lead Setup & Assignment Settings */}
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-ink">6. Lead Setup &amp; Assignment</h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="ui-label block mb-1">Initial Lead Stage *</label>
                    <select
                      value={selectedStageId}
                      onChange={(e) => setSelectedStageId(e.target.value)}
                      className="ui-input"
                    >
                      {stages.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="ui-label block mb-1">Lead Source *</label>
                    <select
                      value={selectedSourceId}
                      onChange={(e) => setSelectedSourceId(e.target.value)}
                      className="ui-input"
                    >
                      {sources.map((src) => (
                        <option key={src.id} value={src.id}>
                          {src.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="ui-label block">Assignment Strategy</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['UNASSIGNED', 'SPECIFIC_USER', 'ROUND_ROBIN'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setAssignmentType(type)}
                        className={`p-2 rounded-control text-xs font-medium border transition-colors cursor-pointer ${assignmentType === type
                          ? 'bg-accent-faint border-emerald-600 text-emerald-800'
                          : 'bg-white border-line text-ink-soft hover:bg-accent-faint'
                          }`}
                      >
                        {type === 'UNASSIGNED' ? 'Unassigned' : type === 'SPECIFIC_USER' ? 'Specific User' : 'Round Robin'}
                      </button>
                    ))}
                  </div>

                  {assignmentType === 'SPECIFIC_USER' && (
                    <div className="mt-2">
                      <select
                        value={assignmentUserId}
                        onChange={(e) => setAssignmentUserId(e.target.value)}
                        className="ui-input"
                      >
                        <option value="">Select Sales Rep...</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name || u.username || u.email}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {assignmentType === 'ROUND_ROBIN' && (
                    <div className="ui-surface mt-2 max-h-36 overflow-y-auto p-2 space-y-1">
                      {users.map((u) => (
                        <label key={u.id} className="flex items-center gap-2 text-xs text-gray-700 font-medium p-1 hover:bg-accent-faint rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={roundRobinUserIds.includes(u.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setRoundRobinUserIds([...roundRobinUserIds, u.id]);
                              } else {
                                setRoundRobinUserIds(roundRobinUserIds.filter((id) => id !== u.id));
                              }
                            }}
                            className="accent-emerald-700"
                          />
                          {u.name || u.username || u.email}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 6. Active Toggle */}
              <div className="flex items-center justify-between p-4 bg-canvas border border-accent/40 rounded-surface">
                <div>
                  <span className="font-semibold text-xs text-ink block">7. Automation Active Status</span>
                  <span className="text-xs text-ink-faint">Enable automatic lead creation when Meta Lead Ads form is submitted</span>
                </div>
                <input
                  type="checkbox"
                  checked={formEnabled}
                  onChange={(e) => setFormEnabled(e.target.checked)}
                  className="w-5 h-5 accent-emerald-700 rounded cursor-pointer"
                />
              </div>
            </div>

            {/* Modal Sticky Footer */}
            <div className=" px-6 py-4 border-t border-line flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="ui-btn ui-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAutomation}
                disabled={saving}
                className="ui-btn ui-btn-primary"
              >
                {saving ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Saving Automation...</span>
                  </>
                ) : (
                  <span>Save &amp; Activate Automation</span>
                )}
              </button>
            </div>
          </DialogFrame>
        )}
      </div>
    </DashboardLayout>
  );
};

export default MetaAdsSettingsPage;
