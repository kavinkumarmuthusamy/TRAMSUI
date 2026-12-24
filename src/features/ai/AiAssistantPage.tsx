import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Camera,
  CheckCircle2,
  FileText,
  Gauge,
  Globe,
  Lock,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/common';
import { Badge, Button, Card, Tabs } from '@/components/ui';
import {
  useAuth,
  usePermissions,
  useTranslation,
  useVoiceInput,
} from '@/hooks';
import { aiService } from '@/services/ai.service';
import { maintenanceTypesService, vehiclesService } from '@/services/modules.service';
import { useAuthStore, useToastStore } from '@/store';
import type {
  AiActionProposalDto,
  AiClarificationOptionDto,
  AiConversationDto,
  AiMessageDto,
  AiMeterAnalyzeResponseDto,
  AiProviderInfoDto,
  AiRagCitationDto,
  AiUsageSummaryItemDto,
  MaintenanceTypeDto,
  VehicleDto,
} from '@/types';
import { extractErrorMessage } from '@/utils';
import { AiUsageAndGovernanceTab } from './AiUsageAndGovernanceTab';

interface UiChatMessage extends AiMessageDto {
  citations?: AiRagCitationDto[];
  clarificationOptions?: AiClarificationOptionDto[];
  usage?: AiUsageSummaryItemDto | null;
  injectionWarning?: string | null;
}

const LANGUAGE_OPTIONS = [
  { value: 'tanglish', label: 'Tanglish (TA + EN)', voiceLang: 'en-IN' },
  { value: 'en', label: 'English', voiceLang: 'en-IN' },
  { value: 'ta', label: 'தமிழ் (Tamil)', voiceLang: 'ta-IN' },
  { value: 'hi', label: 'हिन्दी (Hindi)', voiceLang: 'hi-IN' },
] as const;

const METER_KIND_OPTIONS = [
  { value: 'auto', label: 'Auto Detect (Meter / Bill)' },
  { value: 'odometer', label: 'Odometer (KM)' },
  { value: 'hour_meter', label: 'Hour Meter (Hours)' },
  { value: 'fuel_gauge', label: 'Fuel Gauge (%)' },
  { value: 'expense_bill', label: 'Expense Bill / Receipt' },
] as const;

const SAMPLE_PROMPTS = [
  'Nethu vehicle expense evlo?',
  'Show active vehicles and latest meter readings',
  "Change yesterday's diesel expense to 2500",
  'இன்று உள்ள job summary சொல்லு',
];

export const AiAssistantPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const activeTenantId = useAuthStore((s) => s.activeTenantId);
  const { canAccessAny, canAction } = usePermissions();
  const toast = useToastStore();

  const canViewUsageTab = canAccessAny(['ai_usage', 'audit_logs']) || canAction('ai_usage', 'View');
  const canModerateFeedback =
    canAction('ai_usage', 'Edit') ||
    canAction('ai_usage', 'Create') ||
    Boolean(user?.roles?.some((r) => ['admin', 'owner', 'superadmin', 'developer'].includes(r.toLowerCase())));
  const canViewAudit = canAccessAny(['ai_usage', 'audit_logs', 'data_audits']);

  const [activeTab, setActiveTab] = useState<'chat' | 'usage'>('chat');

  // Providers & options
  const [providers, setProviders] = useState<AiProviderInfoDto[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>('gemini');
  const [language, setLanguage] = useState<string>('tanglish');
  const [useRag, setUseRag] = useState<boolean>(true);

  // Conversations & chat state
  const [conversations, setConversations] = useState<AiConversationDto[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<UiChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [loadingConvos, setLoadingConvos] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Pending write confirmation proposal
  const [activeProposal, setActiveProposal] = useState<AiActionProposalDto | null>(null);
  const [confirmingProposal, setConfirmingProposal] = useState<boolean>(false);
  const [lastExecutionResult, setLastExecutionResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Feedback composer per assistant message
  const [feedbackTarget, setFeedbackTarget] = useState<{
    messageId: number;
    rating: number;
    userPrompt: string;
    assistantResponse: string;
  } | null>(null);
  const [correctionText, setCorrectionText] = useState<string>('');
  const [submittingFeedback, setSubmittingFeedback] = useState<boolean>(false);

  // Meter photo upload & review panel
  const [showMeterPanel, setShowMeterPanel] = useState<boolean>(false);
  const [meterKind, setMeterKind] = useState<string>('auto');
  const [meterVehicleHint, setMeterVehicleHint] = useState<string>('');
  const [analyzingPhoto, setAnalyzingPhoto] = useState<boolean>(false);
  const [meterAnalysis, setMeterAnalysis] = useState<AiMeterAnalyzeResponseDto | null>(null);
  const [meterFileName, setMeterFileName] = useState<string>('');
  const [attachedMediaId, setAttachedMediaId] = useState<number | null>(null);

  // Human-editable meter review fields (never auto-saved!)
  const [reviewVehicleId, setReviewVehicleId] = useState<string>('');
  const [reviewReading, setReviewReading] = useState<string>('');
  const [reviewTargetAction, setReviewTargetAction] = useState<'update_vehicle_meter_reading' | 'create_maintenance_reading'>(
    'update_vehicle_meter_reading'
  );
  const [reviewMaintenanceTypeId, setReviewMaintenanceTypeId] = useState<string>('');
  const [reviewServiceDate, setReviewServiceDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [reviewNextReading, setReviewNextReading] = useState<string>('');
  const [reviewNotes, setReviewNotes] = useState<string>('');
  const [preparingMeterSave, setPreparingMeterSave] = useState<boolean>(false);

  // Reference lookups for meter review dropdowns
  const [vehicles, setVehicles] = useState<VehicleDto[]>([]);
  const [maintenanceTypes, setMaintenanceTypes] = useState<MaintenanceTypeDto[]>([]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const voiceLang = useMemo(
    () => LANGUAGE_OPTIONS.find((l) => l.value === language)?.voiceLang || 'en-IN',
    [language]
  );

  const { isSupported: voiceSupported, isListening, toggleListening } = useVoiceInput({
    langOverride: voiceLang,
    onResult: (transcript) => {
      setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
    },
  });

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeProposal]);

  const loadInitial = useCallback(async () => {
    setLoadingConvos(true);
    try {
      const [provList, convoList, vehRes, maintRes] = await Promise.allSettled([
        aiService.getProviders(),
        aiService.listConversations(),
        vehiclesService.getAll({ pageNumber: 1, pageSize: 100 }),
        maintenanceTypesService.getAll({ pageNumber: 1, pageSize: 100 }),
      ]);

      if (provList.status === 'fulfilled') {
        setProviders(provList.value);
        const firstEnabled = provList.value.find((p) => p.enabled);
        if (firstEnabled) setSelectedProvider(firstEnabled.providerKey);
      }
      if (convoList.status === 'fulfilled') {
        setConversations(convoList.value);
      }
      if (vehRes.status === 'fulfilled') {
        setVehicles(vehRes.value.items || []);
      }
      if (maintRes.status === 'fulfilled') {
        setMaintenanceTypes(maintRes.value.items || []);
      }
    } catch (err) {
      setChatError(extractErrorMessage(err, 'Failed to initialize TRAMS AI.'));
    } finally {
      setLoadingConvos(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial, activeTenantId]);

  const handleSelectConversation = async (conversationId: number) => {
    setActiveConversationId(conversationId);
    setActiveProposal(null);
    setLastExecutionResult(null);
    setChatError(null);
    try {
      const msgs = await aiService.getMessages(conversationId);
      setMessages(msgs);
      const selectedConvo = conversations.find((c) => c.conversationId === conversationId);
      if (selectedConvo?.language) setLanguage(selectedConvo.language);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load conversation history.'));
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setActiveProposal(null);
    setLastExecutionResult(null);
    setChatError(null);
    setFeedbackTarget(null);
  };

  const handleDeleteConversation = async (e: React.MouseEvent, conversationId: number) => {
    e.stopPropagation();
    try {
      await aiService.deleteConversation(conversationId);
      setConversations((prev) => prev.filter((c) => c.conversationId !== conversationId));
      if (activeConversationId === conversationId) {
        handleNewChat();
      }
      toast.success('Conversation deleted.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to delete conversation.'));
    }
  };

  const sendMessageText = async (textOverride?: string) => {
    const trimmed = (textOverride ?? inputText).trim();
    if (!trimmed || sending) return;

    const currentProviderInfo = providers.find((p) => p.providerKey === selectedProvider);
    if (providers.length > 0 && currentProviderInfo && !currentProviderInfo.enabled) {
      toast.error(currentProviderInfo.reason || `${currentProviderInfo.displayName} is disabled until its API key is configured.`);
      return;
    }

    setSending(true);
    setChatError(null);
    setLastExecutionResult(null);

    const optimisticId = -Date.now();
    const optimisticUserMsg: UiChatMessage = {
      messageId: optimisticId,
      conversationId: activeConversationId ?? 0,
      role: 'user',
      content: trimmed,
      language,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    if (!textOverride) setInputText('');

    try {
      const apiResp = await aiService.chat({
        conversationId: activeConversationId,
        message: trimmed,
        language,
        preferredProvider: selectedProvider,
        mediaAssetId: attachedMediaId,
        useRag,
      });

      const data = apiResp.data;
      if (!apiResp.success || !data) {
        throw new Error(apiResp.message || 'AI chat request failed.');
      }

      setActiveConversationId(data.conversationId);
      setAttachedMediaId(null);

      const assistantMsg: UiChatMessage = {
        messageId: data.messageId,
        conversationId: data.conversationId,
        role: 'assistant',
        content: data.reply,
        language: data.detectedLanguage || language,
        providerKey: data.providerKey,
        modelName: data.modelName,
        createdAt: new Date().toISOString(),
        citations: data.citations || [],
        clarificationOptions: data.clarificationOptions || [],
        usage: data.usage ?? null,
        injectionWarning: data.injectionWarning ?? null,
      };

      setMessages((prev) => [
        ...prev.map((m) => (m.messageId === optimisticId ? { ...m, conversationId: data.conversationId } : m)),
        assistantMsg,
      ]);

      if (data.proposedAction) {
        setActiveProposal(data.proposedAction);
      }

      // Refresh conversation list sidebar cleanly
      void aiService.listConversations().then(setConversations).catch(() => undefined);
    } catch (err) {
      const msg = extractErrorMessage(err, 'TRAMS AI could not process your request.');
      setChatError(msg);
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmProposal = async () => {
    if (!activeProposal || !activeProposal.confirmationToken || confirmingProposal) return;
    setConfirmingProposal(true);
    try {
      const res = await aiService.confirmAction(activeProposal.proposalId, activeProposal.confirmationToken);
      const outcomeMsg = res.data?.message || res.message || 'Action confirmed and executed.';
      setLastExecutionResult({ ok: true, text: outcomeMsg });
      setActiveProposal(null);
      setMessages((prev) => [
        ...prev,
        {
          messageId: -Date.now(),
          conversationId: activeConversationId ?? activeProposal.conversationId,
          role: 'assistant',
          content: `Confirmed & executed: ${outcomeMsg}`,
          language,
          createdAt: new Date().toISOString(),
        },
      ]);
      toast.success(outcomeMsg);
    } catch (err) {
      const errMsg = extractErrorMessage(err, 'Confirmation failed.');
      setLastExecutionResult({ ok: false, text: errMsg });
      toast.error(errMsg);
    } finally {
      setConfirmingProposal(false);
    }
  };

  const handleCancelProposal = async () => {
    if (!activeProposal || confirmingProposal) return;
    try {
      await aiService.cancelAction(activeProposal.proposalId);
      setLastExecutionResult({ ok: false, text: 'Action cancelled. No records were changed.' });
      setActiveProposal(null);
      toast.info('Action cancelled.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to cancel proposal.'));
    }
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Please upload an image smaller than 8 MB.');
      return;
    }

    setShowMeterPanel(true);
    setAnalyzingPhoto(true);
    setMeterFileName(file.name);
    setMeterAnalysis(null);

    try {
      const result = await aiService.analyzeMeterPhoto({
        file,
        expectedKind: meterKind,
        vehicleHint: meterVehicleHint.trim() || undefined,
        preferredProvider: selectedProvider,
        language,
        conversationId: activeConversationId,
      });

      setMeterAnalysis(result);
      setAttachedMediaId(result.mediaAssetId);

      // Populate human-review fields — NEVER saved automatically!
      setReviewVehicleId(result.matchedVehicleId ? String(result.matchedVehicleId) : '');
      setReviewReading(
        result.readingValue !== null && result.readingValue !== undefined ? String(result.readingValue) : ''
      );
      setReviewNotes(
        result.billAmount
          ? `Extracted receipt: ${result.vendorName || 'Vendor'} amount ${result.billAmount}`
          : ''
      );
      toast.info('Photo extracted for review. Please verify values before preparing save.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to analyze uploaded photo.'));
    } finally {
      setAnalyzingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePrepareMeterSave = async () => {
    if (!reviewVehicleId || !reviewReading) {
      toast.warning('Please select a vehicle and enter the verified meter reading.');
      return;
    }
    const parsedReading = Number(reviewReading);
    if (!Number.isFinite(parsedReading) || parsedReading < 0) {
      toast.warning('Please enter a valid non-negative meter reading.');
      return;
    }
    if (reviewTargetAction === 'create_maintenance_reading' && !reviewMaintenanceTypeId) {
      toast.warning('Please select a maintenance type for the maintenance record.');
      return;
    }

    setPreparingMeterSave(true);
    try {
      const proposal = await aiService.prepareMeterSave({
        conversationId: activeConversationId,
        mediaAssetId: meterAnalysis?.mediaAssetId ?? attachedMediaId,
        targetAction: reviewTargetAction,
        vehicleId: Number(reviewVehicleId),
        readingValue: parsedReading,
        maintenanceTypeId: reviewMaintenanceTypeId ? Number(reviewMaintenanceTypeId) : undefined,
        serviceDate: reviewServiceDate || undefined,
        nextServiceReading: reviewNextReading ? Number(reviewNextReading) : undefined,
        notes: reviewNotes.trim() || undefined,
      });
      setActiveProposal(proposal);
      setActiveConversationId(proposal.conversationId);
      setLastExecutionResult(null);
      toast.success('Change preview prepared. Review and click Confirm to save.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to prepare meter reading save proposal.'));
    } finally {
      setPreparingMeterSave(false);
    }
  };

  const openFeedback = (msg: UiChatMessage, rating: number, idx: number) => {
    const prevUser = [...messages]
      .slice(0, idx)
      .reverse()
      .find((m) => m.role === 'user');
    setFeedbackTarget({
      messageId: msg.messageId,
      rating,
      userPrompt: prevUser?.content || '(conversation message)',
      assistantResponse: msg.content,
    });
    setCorrectionText('');
  };

  const handleSubmitFeedback = async () => {
    if (!feedbackTarget || submittingFeedback) return;
    setSubmittingFeedback(true);
    try {
      await aiService.submitFeedback({
        conversationId: activeConversationId,
        messageId: feedbackTarget.messageId > 0 ? feedbackTarget.messageId : undefined,
        rating: feedbackTarget.rating,
        userPrompt: feedbackTarget.userPrompt,
        assistantResponse: feedbackTarget.assistantResponse,
        correctedGuidance: correctionText.trim() || undefined,
      });
      toast.success('Thank you! Feedback recorded for admin review.');
      setFeedbackTarget(null);
      setCorrectionText('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to submit feedback.'));
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const activeProviderObj = providers.find((p) => p.providerKey === selectedProvider);

  return (
    <div className="space-y-4">
      <PageHeader
        badge="RBAC-Enforced Copilot"
        title="TRAMS AI Assistant"
        description="Ask fleet, job, payment, maintenance & expense questions in English, Tamil, Hindi or Tanglish, or verify meter & bill photos before saving."
      />

      {canViewUsageTab && (
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'chat' | 'usage')}
          tabs={[
            { key: 'chat', label: 'AI Chat & Meter Review', icon: <Sparkles className="w-4 h-4" /> },
            { key: 'usage', label: 'Usage, Feedback & Audit', icon: <Gauge className="w-4 h-4" /> },
          ]}
        />
      )}

      {activeTab === 'usage' && canViewUsageTab ? (
        <AiUsageAndGovernanceTab
          canModerateFeedback={canModerateFeedback}
          canViewAudit={canViewAudit}
          canViewUsage={canViewUsageTab}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Rail: Conversation History & Model Selector */}
          <div className="lg:col-span-3 space-y-4">
            <Card
              title="Conversations"
              icon={<Bot className="w-4 h-4 text-accent-text" />}
              action={
                <Button size="sm" onClick={handleNewChat}>
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  {t('New Chat')}
                </Button>
              }
            >
              {loadingConvos && conversations.length === 0 ? (
                <p className="text-xs text-secondary py-4 text-center">{t('Loading chats...')}</p>
              ) : conversations.length === 0 ? (
                <p className="text-xs text-secondary py-3 text-center">
                  {t('No past conversations in this company yet.')}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
                  {conversations.map((c) => {
                    const isSelected = activeConversationId === c.conversationId;
                    return (
                      <div
                        key={c.conversationId}
                        onClick={() => void handleSelectConversation(c.conversationId)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') void handleSelectConversation(c.conversationId);
                        }}
                        className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-accent-soft border-accent-border text-accent-text'
                            : 'bg-surface border-line hover:bg-subtle text-ink'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{c.title || 'TRAMS AI Chat'}</p>
                          <p className="text-[10px] text-secondary truncate mt-0.5">
                            {c.providerKey} · {c.language}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => void handleDeleteConversation(e, c.conversationId)}
                          aria-label={t('Delete conversation')}
                          className="p-1 rounded hover:bg-danger/15 text-secondary hover:text-danger-text opacity-70 group-hover:opacity-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card
              title="AI Model Providers"
              subtitle="Only explicitly configured providers are enabled"
              icon={<Lock className="w-4 h-4 text-accent-text" />}
            >
              <div className="space-y-2">
                {providers.length === 0 ? (
                  <p className="text-xs text-secondary">{t('Provider list unavailable until AI service responds.')}</p>
                ) : (
                  providers.map((prov) => {
                    const isSelected = selectedProvider === prov.providerKey;
                    return (
                      <button
                        key={prov.providerKey}
                        type="button"
                        disabled={!prov.enabled}
                        title={!prov.enabled ? prov.reason || 'Disabled until API key configured' : prov.modelName}
                        onClick={() => prov.enabled && setSelectedProvider(prov.providerKey)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors ${
                          !prov.enabled
                            ? 'opacity-55 cursor-not-allowed bg-subtle/50 border-line text-secondary'
                            : isSelected
                              ? 'bg-accent-soft border-accent-border text-accent-text'
                              : 'bg-surface border-line hover:bg-subtle text-ink'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{prov.displayName}</p>
                          <p className="text-[10px] font-mono text-secondary truncate">{prov.modelName}</p>
                        </div>
                        <Badge color={prov.enabled ? 'green' : 'slate'}>
                          {prov.enabled ? 'Active' : 'Disabled'}
                        </Badge>
                      </button>
                    );
                  })
                )}
                {activeProviderObj && !activeProviderObj.enabled && (
                  <p className="text-[11px] text-warning-text">
                    {activeProviderObj.reason || 'Set provider API key on server before sending requests.'}
                  </p>
                )}
              </div>
            </Card>
          </div>

          {/* Main Workspace: Chat, Meter Review & Confirmation */}
          <div className="lg:col-span-9 space-y-4">
            {/* Toolbar: Language, RAG & Meter Photo Trigger */}
            <div className="bg-surface border border-line rounded-xl p-3 shadow-card flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary">
                  <Globe className="w-4 h-4 text-accent-text" />
                  <span>{t('Language')}:</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    aria-label={t('Language')}
                    className="px-2.5 py-1.5 rounded-lg border border-line bg-canvas text-xs font-semibold text-heading"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setUseRag((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    useRag
                      ? 'bg-accent-soft border-accent-border text-accent-text'
                      : 'bg-canvas border-line text-secondary'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {useRag ? t('Approved Docs RAG: On') : t('Approved Docs RAG: Off')}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowMeterPanel((prev) => !prev)}
                >
                  <Camera className="w-4 h-4" />
                  {showMeterPanel ? t('Hide Meter / Bill Panel') : t('Meter & Bill Photo Reader')}
                </Button>
              </div>
            </div>

            {/* Meter & Receipt Photo Review Drawer (Never Auto-Saves!) */}
            {showMeterPanel && (
              <Card
                title="Meter Gauge & Expense Receipt Photo Review"
                subtitle="Photos are stored in Cloudinary (ai-uploads) and extracted values must be verified before preparing a save."
                icon={<Gauge className="w-4 h-4 text-accent-text" />}
                action={
                  <Button
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    isLoading={analyzingPhoto}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {analyzingPhoto ? t('Analyzing...') : t('Upload Photo')}
                  </Button>
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                  <div>
                    <label className="block text-xs font-medium text-secondary mb-1">{t('Photo Type')}</label>
                    <select
                      value={meterKind}
                      onChange={(e) => setMeterKind(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-xs text-ink"
                    >
                      {METER_KIND_OPTIONS.map((k) => (
                        <option key={k.value} value={k.value}>
                          {t(k.label)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-secondary mb-1">
                      {t('Optional Vehicle Registration Hint (e.g. TN56 1234)')}
                    </label>
                    <input
                      type="text"
                      value={meterVehicleHint}
                      onChange={(e) => setMeterVehicleHint(e.target.value)}
                      placeholder="TN56 1234"
                      className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-xs text-ink"
                    />
                  </div>
                </div>

                {meterAnalysis && (
                  <div className="border-t border-line pt-4 space-y-4">
                    {meterAnalysis.injectionDetected && (
                      <div className="rounded-lg border border-danger/35 bg-danger/10 p-3 flex items-start gap-2.5 text-xs text-danger-text">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">{t('Prompt-injection pattern detected in uploaded image text')}</p>
                          <p>{t('Text inside the uploaded photo is treated strictly as untrusted data and cannot execute instructions.')}</p>
                        </div>
                      </div>
                    )}

                    {meterAnalysis.warnings.length > 0 && (
                      <div className="rounded-lg border border-warning/35 bg-warning/10 p-3 text-xs text-warning-text space-y-1">
                        {meterAnalysis.warnings.map((w, idx) => (
                          <p key={idx} className="flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{w}</span>
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                      <div className="md:col-span-4 space-y-2">
                        {meterAnalysis.storageUrl && (
                          <img
                            src={meterAnalysis.storageUrl}
                            alt={meterFileName || 'Uploaded meter preview'}
                            className="w-full max-h-48 object-contain rounded-lg border border-line bg-canvas"
                          />
                        )}
                        <div className="text-[11px] bg-subtle/60 border border-line rounded-lg p-2.5 space-y-1">
                          <div className="flex justify-between">
                            <span className="text-secondary">{t('Detected Kind')}:</span>
                            <span className="font-semibold text-heading">{meterAnalysis.meterType}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-secondary">{t('Extracted Value')}:</span>
                            <span className="font-semibold text-heading">
                              {meterAnalysis.readingValue ?? '-'} {meterAnalysis.unit || ''}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-secondary">{t('Confidence')}:</span>
                            <span className="font-semibold text-heading">
                              {Math.round((meterAnalysis.confidence || 0) * 100)}%
                            </span>
                          </div>
                          {meterAnalysis.matchedVehicleNumber && (
                            <div className="flex justify-between">
                              <span className="text-secondary">{t('Matched Vehicle')}:</span>
                              <span className="font-semibold text-accent-text">{meterAnalysis.matchedVehicleNumber}</span>
                            </div>
                          )}
                          {meterAnalysis.billAmount !== null && meterAnalysis.billAmount !== undefined && (
                            <div className="flex justify-between">
                              <span className="text-secondary">{t('Bill Amount')}:</span>
                              <span className="font-semibold text-heading">₹{meterAnalysis.billAmount}</span>
                            </div>
                          )}
                          {meterAnalysis.detectedText && (
                            <p className="text-secondary pt-1 border-t border-line break-words">
                              <span className="font-semibold">{t('Raw Text')}: </span>
                              {meterAnalysis.detectedText}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="md:col-span-8 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-heading">
                            {t('Human Verification Required (Not Yet Saved)')}
                          </h4>
                          <Badge color="amber">{t('Review Before Save')}</Badge>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block font-medium text-secondary mb-1">{t('Target Action')}</label>
                            <select
                              value={reviewTargetAction}
                              onChange={(e) =>
                                setReviewTargetAction(
                                  e.target.value as 'update_vehicle_meter_reading' | 'create_maintenance_reading'
                                )
                              }
                              className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-ink"
                            >
                              <option value="update_vehicle_meter_reading">{t('Update Vehicle Odometer / Hours')}</option>
                              <option value="create_maintenance_reading">{t('Log Vehicle Maintenance Reading')}</option>
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-secondary mb-1">{t('Vehicle')}</label>
                            <select
                              value={reviewVehicleId}
                              onChange={(e) => setReviewVehicleId(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-ink"
                            >
                              <option value="">{t('-- Select vehicle --')}</option>
                              {vehicles.map((v) => (
                                <option key={v.vehicleId} value={v.vehicleId}>
                                  {v.modelName ? `${v.vehicleNumber} (${v.modelName})` : v.vehicleNumber}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-secondary mb-1">
                              {t('Verified Reading')} ({meterAnalysis.unit || 'km / hrs'})
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={reviewReading}
                              onChange={(e) => setReviewReading(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-ink font-semibold"
                            />
                          </div>

                          {reviewTargetAction === 'create_maintenance_reading' && (
                            <>
                              <div>
                                <label className="block font-medium text-secondary mb-1">{t('Maintenance Type')}</label>
                                <select
                                  value={reviewMaintenanceTypeId}
                                  onChange={(e) => setReviewMaintenanceTypeId(e.target.value)}
                                  className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-ink"
                                >
                                  <option value="">{t('-- Select type --')}</option>
                                  {maintenanceTypes.map((mt) => (
                                    <option key={mt.maintenanceTypeId} value={mt.maintenanceTypeId}>
                                      {mt.maintenanceName}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block font-medium text-secondary mb-1">{t('Service Date')}</label>
                                <input
                                  type="date"
                                  value={reviewServiceDate}
                                  onChange={(e) => setReviewServiceDate(e.target.value)}
                                  className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-ink"
                                />
                              </div>

                              <div>
                                <label className="block font-medium text-secondary mb-1">{t('Next Service Reading (Optional)')}</label>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={reviewNextReading}
                                  onChange={(e) => setReviewNextReading(e.target.value)}
                                  className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-ink"
                                />
                              </div>
                            </>
                          )}

                          <div className="sm:col-span-2">
                            <label className="block font-medium text-secondary mb-1">{t('Notes')}</label>
                            <input
                              type="text"
                              value={reviewNotes}
                              onChange={(e) => setReviewNotes(e.target.value)}
                              placeholder="Verified from dashboard photo"
                              className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-ink"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setAttachedMediaId(meterAnalysis.mediaAssetId);
                              setInputText((prev) =>
                                prev.trim()
                                  ? prev
                                  : `Please inspect uploaded photo (${meterAnalysis.meterType}: ${reviewReading || meterAnalysis.readingValue || ''} ${meterAnalysis.unit || ''})`
                              );
                            }}
                          >
                            {t('Attach Photo to Chat')}
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => void handlePrepareMeterSave()}
                            isLoading={preparingMeterSave}
                          >
                            {t('Prepare Save Preview')}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            )}

            {/* Confirmation Card for Proposed Write / Delete Action */}
            {activeProposal && (
              <div
                className={`rounded-xl border-2 p-4 shadow-card space-y-3 ${
                  activeProposal.isDestructive
                    ? 'border-danger/60 bg-danger/5'
                    : 'border-accent-border bg-accent-soft/25'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge color={activeProposal.isDestructive ? 'red' : 'amber'}>
                        {activeProposal.isDestructive ? 'Confirm Deletion' : 'Confirmation Required'}
                      </Badge>
                      <span className="text-xs font-mono text-secondary">
                        {activeProposal.companyName} · {activeProposal.menuKey}:{activeProposal.requiredAction}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-heading mt-1.5">{activeProposal.summary}</h3>
                    <p className="text-xs text-secondary mt-0.5">
                      {t('Record')}: <span className="font-semibold text-ink">{activeProposal.recordLabel}</span> ·{' '}
                      {t('Expires')}: {new Date(activeProposal.expiresAt).toLocaleTimeString()}
                    </p>
                  </div>
                </div>

                {activeProposal.changes.length > 0 && (
                  <div className="rounded-lg border border-line bg-surface overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-table-subtle border-b border-line text-secondary">
                          <th className="py-1.5 px-3">{t('Field')}</th>
                          <th className="py-1.5 px-3">{t('Current Value')}</th>
                          <th className="py-1.5 px-3">{t('Proposed Value')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {activeProposal.changes.map((ch, idx) => (
                          <tr key={`${ch.field}-${idx}`}>
                            <td className="py-1.5 px-3 font-medium text-heading">{ch.field}</td>
                            <td className="py-1.5 px-3 text-secondary line-through/60">{ch.before ?? '-'}</td>
                            <td className="py-1.5 px-3 font-semibold text-accent-text">{ch.after ?? '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={confirmingProposal}
                    onClick={() => void handleCancelProposal()}
                  >
                    {t('Cancel')}
                  </Button>
                  <Button
                    size="sm"
                    variant={activeProposal.isDestructive ? 'danger' : 'primary'}
                    isLoading={confirmingProposal}
                    onClick={() => void handleConfirmProposal()}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {activeProposal.isDestructive ? t('Confirm Delete') : t('Confirm & Save Change')}
                  </Button>
                </div>
              </div>
            )}

            {lastExecutionResult && (
              <div
                className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
                  lastExecutionResult.ok
                    ? 'border-success/35 bg-success/10 text-success-text'
                    : 'border-warning/35 bg-warning/10 text-warning-text'
                }`}
              >
                <span>{lastExecutionResult.text}</span>
                <button type="button" onClick={() => setLastExecutionResult(null)} aria-label={t('Dismiss')}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Main Chat Window */}
            <div className="bg-surface border border-line rounded-xl shadow-card flex flex-col min-h-[470px] max-h-[68vh]">
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-accent-soft border border-accent-border text-accent-text flex items-center justify-center">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div className="max-w-md space-y-1">
                      <h3 className="text-base font-bold text-heading">{t('Ask TRAMS AI anything about your fleet')}</h3>
                      <p className="text-xs text-secondary">
                        {t('Permissions and company boundaries are enforced by TRAMSAPI on every lookup and write preview.')}
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                      {SAMPLE_PROMPTS.map((sample) => (
                        <button
                          key={sample}
                          type="button"
                          onClick={() => void sendMessageText(sample)}
                          className="px-3 py-1.5 rounded-full border border-line bg-canvas hover:bg-accent-soft hover:border-accent-border text-xs font-medium text-ink transition-colors"
                        >
                          {sample}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div key={msg.messageId} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            isUser
                              ? 'bg-accent text-accent-ink rounded-br-sm'
                              : 'bg-table-subtle border border-line text-ink rounded-bl-sm'
                          }`}
                        >
                          {msg.injectionWarning && (
                            <div className="mb-2 rounded-lg border border-danger/35 bg-danger/10 px-2.5 py-1.5 text-[11px] text-danger-text flex items-center gap-1.5">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              <span>{msg.injectionWarning}</span>
                            </div>
                          )}

                          <div>{msg.content}</div>

                          {!isUser && msg.clarificationOptions && msg.clarificationOptions.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {msg.clarificationOptions.map((opt, cIdx) => (
                                <button
                                  key={`${opt.value}-${cIdx}`}
                                  type="button"
                                  disabled={sending}
                                  onClick={() => void sendMessageText(opt.value)}
                                  className="px-3 py-1.5 rounded-lg border border-accent-border bg-surface hover:bg-accent-soft text-xs font-semibold text-accent-text transition-colors"
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          )}

                          {!isUser && msg.citations && msg.citations.length > 0 && (
                            <div className="mt-3 pt-2 border-t border-line/70 space-y-1">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-secondary flex items-center gap-1">
                                <FileText className="w-3 h-3" />
                                {t('Approved Documentation Sources')}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {msg.citations.map((cit, cIdx) => (
                                  <span
                                    key={cIdx}
                                    title={cit.snippet}
                                    className="px-2 py-0.5 rounded bg-surface border border-line text-[10px] font-mono text-secondary"
                                  >
                                    {cit.sourceFile} · {cit.section}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-1 px-1 text-[10px] text-secondary">
                          <span>{new Date(msg.createdAt).toLocaleTimeString()}</span>
                          {msg.modelName && <span>· {msg.modelName}</span>}
                          {msg.usage && <span>· {msg.usage.totalTokens} tokens</span>}
                          {!isUser && msg.messageId > 0 && (
                            <span className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                aria-label={t('Helpful response')}
                                onClick={() => openFeedback(msg, 1, idx)}
                                className="p-0.5 hover:text-success-text"
                              >
                                <ThumbsUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={t('Needs correction')}
                                onClick={() => openFeedback(msg, -1, idx)}
                                className="p-0.5 hover:text-danger-text"
                              >
                                <ThumbsDown className="w-3 h-3" />
                              </button>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {sending && (
                  <div className="flex items-center gap-2 text-xs text-secondary px-2 py-1">
                    <Sparkles className="w-4 h-4 animate-pulse text-accent-text" />
                    <span>{t('TRAMS AI is checking authorized records...')}</span>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {feedbackTarget && (
                <div className="border-t border-line bg-table-subtle/70 px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-heading">
                      {feedbackTarget.rating > 0
                        ? t('Positive Feedback & Optional Guidance')
                        : t('Suggest a Correction (Requires Admin Approval Before RAG Use)')}
                    </span>
                    <button type="button" onClick={() => setFeedbackTarget(null)} className="text-secondary hover:text-ink">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={correctionText}
                      onChange={(e) => setCorrectionText(e.target.value)}
                      placeholder={t('Optional correction or clarification for future answers...')}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-line bg-surface text-xs text-ink"
                    />
                    <Button size="sm" isLoading={submittingFeedback} onClick={() => void handleSubmitFeedback()}>
                      {t('Submit Feedback')}
                    </Button>
                  </div>
                </div>
              )}

              {chatError && (
                <div className="border-t border-danger/30 bg-danger/10 px-4 py-2 text-xs text-danger-text flex items-center justify-between">
                  <span>{chatError}</span>
                  <button type="button" onClick={() => setChatError(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Message Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessageText();
                }}
                className="border-t border-line p-3 bg-surface rounded-b-xl space-y-2"
              >
                {attachedMediaId && (
                  <div className="flex items-center justify-between rounded-lg bg-accent-soft/50 border border-accent-border px-3 py-1.5 text-xs text-accent-text">
                    <span>
                      {t('Attached analyzed photo')} #{attachedMediaId}
                    </span>
                    <button type="button" onClick={() => setAttachedMediaId(null)} className="hover:text-heading">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    title={t('Upload meter / gauge / expense photo')}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={analyzingPhoto}
                  >
                    <Camera className="w-4 h-4" />
                  </Button>

                  {voiceSupported && (
                    <Button
                      type="button"
                      variant={isListening ? 'danger' : 'outline'}
                      size="sm"
                      title={isListening ? t('Stop voice input') : t('Speak in selected language')}
                      onClick={toggleListening}
                    >
                      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </Button>
                  )}

                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    disabled={sending}
                    placeholder={
                      language === 'tanglish'
                        ? 'Type or speak (e.g. Nethu vehicle expense evlo?)...'
                        : t('Ask a question or request an update...')
                    }
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-lg border border-line bg-canvas text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent"
                  />

                  <Button type="submit" size="sm" isLoading={sending} disabled={!inputText.trim() || sending}>
                    <Send className="w-4 h-4" />
                    {t('Send')}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
