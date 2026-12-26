import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  BookmarkCheck,
  Camera,
  CheckCircle2,
  Cpu,
  FileText,
  Globe,
  Lock,
  MessageSquarePlus,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui';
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
import { AiMeterPhotoModal } from './AiMeterPhotoModal';
import { AiUsageAndGovernanceTab } from './AiUsageAndGovernanceTab';
import { AiVoiceOverlay, type VoiceOverlayPhase } from './AiVoiceOverlay';
import {
  VOICE_PRESET_OPTIONS,
  matchClarificationOptionByVoice,
  parseVoiceDecision,
  useAiVoiceSpeech,
  type AiVoicePreset,
} from './useAiVoiceAssistant';

interface UiChatMessage extends AiMessageDto {
  citations?: AiRagCitationDto[];
  clarificationOptions?: AiClarificationOptionDto[];
  usage?: AiUsageSummaryItemDto | null;
  injectionWarning?: string | null;
  fallbackNotice?: string | null;
  savedToLocalAi?: boolean;
}

const LANGUAGE_OPTIONS = [
  { value: 'tanglish', label: 'Tanglish (TA + EN)', voiceLang: 'en-IN' },
  { value: 'en', label: 'English', voiceLang: 'en-IN' },
  { value: 'ta', label: 'தமிழ் (Tamil)', voiceLang: 'ta-IN' },
  { value: 'hi', label: 'हिन्दी (Hindi)', voiceLang: 'hi-IN' },
] as const;

const STARTER_CARDS = [
  {
    title: 'Diesel Expense Entry (Tanglish)',
    prompt: 'TN56 ku diesel 2500 UPI podu',
    badge: 'Entry + Confirm',
  },
  {
    title: 'New Rental Job Order',
    prompt: 'Create job for Murugan with TN56 4 hours rate 1200',
    badge: 'Job Entry',
  },
  {
    title: 'Tanglish Expense Query',
    prompt: 'Nethu vehicle expense evlo?',
    badge: 'Tanglish',
  },
  {
    title: 'Tamil Operations Check',
    prompt: 'இன்று உள்ள job summary சொல்லு',
    badge: 'தமிழ்',
  },
] as const;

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
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);

  // Providers & studio options
  const [providers, setProviders] = useState<AiProviderInfoDto[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>('auto');
  const [language, setLanguage] = useState<string>('tanglish');
  const [useRag, setUseRag] = useState<boolean>(true);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [allowFailover, setAllowFailover] = useState<boolean>(true);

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

  // Siri / Gemini Live Voice studio state
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState<boolean>(false);
  const [voicePhase, setVoicePhase] = useState<VoiceOverlayPhase>('idle');
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [lastVoicePrompt, setLastVoicePrompt] = useState<string>('');
  const [lastVoiceReply, setLastVoiceReply] = useState<string>('');
  const [voiceConfirmArmed, setVoiceConfirmArmed] = useState<boolean>(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<number | null>(null);

  // Feedback composer per assistant message
  const [feedbackTarget, setFeedbackTarget] = useState<{
    messageId: number;
    rating: number;
    userPrompt: string;
    assistantResponse: string;
  } | null>(null);
  const [correctionText, setCorrectionText] = useState<string>('');
  const [saveFeedbackToLocalAi, setSaveFeedbackToLocalAi] = useState<boolean>(true);
  const [submittingFeedback, setSubmittingFeedback] = useState<boolean>(false);

  // Meter photo modal state
  const [meterModalOpen, setMeterModalOpen] = useState<boolean>(false);
  const [meterKind, setMeterKind] = useState<string>('auto');
  const [meterVehicleHint, setMeterVehicleHint] = useState<string>('');
  const [analyzingPhoto, setAnalyzingPhoto] = useState<boolean>(false);
  const [meterAnalysis, setMeterAnalysis] = useState<AiMeterAnalyzeResponseDto | null>(null);
  const [meterFileName, setMeterFileName] = useState<string>('');
  const [attachedMediaId, setAttachedMediaId] = useState<number | null>(null);

  // Human-editable meter review fields (never auto-saved!)
  const [reviewVehicleId, setReviewVehicleId] = useState<string>('');
  const [reviewReading, setReviewReading] = useState<string>('');
  const [reviewTargetAction, setReviewTargetAction] = useState<
    'update_vehicle_meter_reading' | 'create_maintenance_reading'
  >('update_vehicle_meter_reading');
  const [reviewMaintenanceTypeId, setReviewMaintenanceTypeId] = useState<string>('');
  const [reviewServiceDate, setReviewServiceDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [reviewNextReading, setReviewNextReading] = useState<string>('');
  const [reviewNotes, setReviewNotes] = useState<string>('');
  const [preparingMeterSave, setPreparingMeterSave] = useState<boolean>(false);

  // Reference lookups
  const [vehicles, setVehicles] = useState<VehicleDto[]>([]);
  const [maintenanceTypes, setMaintenanceTypes] = useState<MaintenanceTypeDto[]>([]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const voiceLang = useMemo(
    () => LANGUAGE_OPTIONS.find((l) => l.value === language)?.voiceLang || 'en-IN',
    [language]
  );

  const {
    isTtsSupported,
    isSpeaking,
    availableVoices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    voicePreset,
    setVoicePreset,
    previewVoice,
    speak,
    stopSpeaking,
    unlockSpeech,
  } = useAiVoiceSpeech();

  // Keep fresh refs for async speech callbacks
  const activeProposalRef = useRef<AiActionProposalDto | null>(null);
  activeProposalRef.current = activeProposal;
  const voiceOverlayOpenRef = useRef<boolean>(false);
  voiceOverlayOpenRef.current = voiceOverlayOpen;
  const voiceConfirmArmedRef = useRef<boolean>(false);
  voiceConfirmArmedRef.current = voiceConfirmArmed;
  const latestClarificationsRef = useRef<AiClarificationOptionDto[]>([]);
  const latestAssistantClarifications = useMemo(() => {
    const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
    return lastAssistant?.clarificationOptions ?? [];
  }, [messages]);
  latestClarificationsRef.current = latestAssistantClarifications;

  const {
    isSupported: dictateSupported,
    isListening: isDictating,
    toggleListening: toggleDictateMic,
  } = useVoiceInput({
    langOverride: voiceLang,
    onResult: (transcript) => {
      setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
    },
  });

  const voiceConfirmStartRef = useRef<() => void>(() => undefined);

  const speakProposalAndArmVoice = useCallback(
    (proposal: AiActionProposalDto, spokenConfirmMode: boolean) => {
      if (!spokenConfirmMode && !autoSpeak) return;

      const diffDetails = proposal.changes
        .slice(0, 2)
        .map((c) => `${c.field} from ${c.before ?? 'unset'} to ${c.after ?? 'unset'}`)
        .join(', ');

      const promptHint = proposal.isDestructive
        ? 'Say Confirm delete to proceed, or say Cancel.'
        : 'Say Confirm or Yes to save, or say Cancel.';

      const script = `Confirmation required for ${proposal.companyName}. ${proposal.summary}. ${diffDetails}. ${promptHint}`;
      setVoicePhase('confirming');
      speak(script, voiceLang, () => {
        setVoicePhase(activeProposalRef.current ? 'confirming' : 'idle');
        if (activeProposalRef.current && (voiceOverlayOpenRef.current || voiceConfirmArmedRef.current)) {
          voiceConfirmStartRef.current();
        }
      });
    },
    [autoSpeak, speak, voiceLang]
  );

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
        if (firstEnabled) {
          setSelectedProvider((prev) =>
            prev && (prev === 'auto' || provList.value.some((p) => p.providerKey === prev && p.enabled))
              ? prev
              : 'auto'
          );
          setChatError(null);
        } else if (provList.value.length > 0) {
          setChatError(
            provList.value[0].reason ||
              'TRAMSAI Python engine is unreachable or no AI providers are enabled.'
          );
        }
      } else {
        setChatError(
          extractErrorMessage(
            provList.reason,
            'TRAMS AI endpoints are unavailable on the connected TRAMSAPI backend.'
          )
        );
      }
      if (convoList.status === 'fulfilled') setConversations(convoList.value);
      if (vehRes.status === 'fulfilled') setVehicles(vehRes.value.items || []);
      if (maintRes.status === 'fulfilled') setMaintenanceTypes(maintRes.value.items || []);
    } catch (err) {
      setChatError(extractErrorMessage(err, 'Failed to initialize TRAMS AI.'));
    } finally {
      setLoadingConvos(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial, activeTenantId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeProposal, sending]);

  const handleRetryAiConnection = useCallback(async () => {
    setChatError(null);
    try {
      const wakeRes = await aiService.wakeUp(false);
      await loadInitial();
      if (wakeRes.data?.isReachable) {
        toast.success(wakeRes.data.message || 'TRAMSAI connected.');
      } else if (wakeRes.data?.message) {
        setChatError(wakeRes.data.message);
        toast.error(wakeRes.data.message);
      }
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to reach TRAMSAI engine.');
      setChatError(msg);
      toast.error(msg);
    }
  }, [loadInitial, toast]);

  const sendMessageText = useCallback(
    async (textOverride?: string, opts?: { fromVoice?: boolean }) => {
      const trimmed = (textOverride ?? inputText).trim();
      if (!trimmed || sending) return;

      const fromVoice = Boolean(opts?.fromVoice);
      const currentProviderInfo = providers.find((p) => p.providerKey === selectedProvider);
      const anyEnabledProvider = providers.some((p) => p.enabled);
      const isReachabilityError = /unreachable|not reachable|retry|wake|timed out|401|auth/i.test(
        currentProviderInfo?.reason || ''
      );

      // Do not permanently lock chat/voice if initial provider fetch only timed out or hit cold start;
      // also allow failover to another enabled provider when allowFailover is active.
      if (
        providers.length > 0 &&
        currentProviderInfo &&
        !currentProviderInfo.enabled &&
        !isReachabilityError &&
        (!allowFailover || !anyEnabledProvider)
      ) {
        const msg =
          currentProviderInfo.reason ||
          `${currentProviderInfo.displayName} is disabled until its API key is configured.`;
        toast.error(msg);
        if (fromVoice) {
          setVoicePhase('speaking');
          speak(msg, voiceLang, () => setVoicePhase('idle'));
        }
        return;
      }

      setSending(true);
      setChatError(null);
      setLastExecutionResult(null);
      if (fromVoice) {
        setVoicePhase('thinking');
        setLastVoicePrompt(trimmed);
      }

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
          allowFailover,
        });

        const data = apiResp.data;
        if (!apiResp.success || !data) {
          throw new Error(apiResp.message || 'AI chat request failed.');
        }

        setActiveConversationId(data.conversationId);
        setAttachedMediaId(null);
        if (!providers.some((p) => p.enabled)) {
          void aiService.getProviders().then(setProviders).catch(() => undefined);
        }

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
          fallbackNotice: data.fallbackNotice ?? null,
        };

        setMessages((prev) => [
          ...prev.map((m) =>
            m.messageId === optimisticId ? { ...m, conversationId: data.conversationId } : m
          ),
          assistantMsg,
        ]);

        if (fromVoice || autoSpeak) {
          setLastVoiceReply(data.reply);
        }

        if (data.proposedAction) {
          setActiveProposal(data.proposedAction);
          setVoiceConfirmArmed(fromVoice);
          if (fromVoice || autoSpeak) {
            speakProposalAndArmVoice(data.proposedAction, fromVoice);
          }
        } else if (data.clarificationOptions.length > 0) {
          if (fromVoice || autoSpeak) {
            const optionNames = data.clarificationOptions
              .slice(0, 3)
              .map((o, i) => `Option ${i + 1}: ${o.label}`)
              .join('. ');
            setVoicePhase('speaking');
            speak(`${data.reply}. ${optionNames}`, voiceLang, () => {
              setVoicePhase('clarifying');
              if (voiceOverlayOpenRef.current) voiceConfirmStartRef.current();
            });
          }
        } else if (fromVoice || autoSpeak) {
          setVoicePhase('speaking');
          setSpeakingMessageId(assistantMsg.messageId);
          speak(data.reply, voiceLang, () => {
            setSpeakingMessageId(null);
            setVoicePhase('idle');
          });
        }

        void aiService.listConversations().then(setConversations).catch(() => undefined);
      } catch (err) {
        const msg = extractErrorMessage(err, 'TRAMS AI could not process your request.');
        setChatError(msg);
        toast.error(msg);
        if (fromVoice) {
          setVoicePhase('speaking');
          speak(msg, voiceLang, () => setVoicePhase('idle'));
        }
      } finally {
        setSending(false);
      }
    },
    [
      activeConversationId,
      attachedMediaId,
      autoSpeak,
      inputText,
      language,
      providers,
      selectedProvider,
      sending,
      speak,
      speakProposalAndArmVoice,
      toast,
      useRag,
      allowFailover,
      voiceLang,
    ]
  );

  const handleConfirmProposal = useCallback(
    async (opts?: { fromVoice?: boolean }) => {
      const proposal = activeProposalRef.current;
      if (!proposal || !proposal.confirmationToken || confirmingProposal) return;

      setConfirmingProposal(true);
      setVoiceConfirmArmed(false);
      stopSpeaking();

      try {
        const res = await aiService.confirmAction(proposal.proposalId, proposal.confirmationToken);
        const outcomeMsg = res.data?.message || res.message || 'Action confirmed and executed.';
        setLastExecutionResult({ ok: true, text: outcomeMsg });
        setActiveProposal(null);
        setMessages((prev) => [
          ...prev,
          {
            messageId: -Date.now(),
            conversationId: activeConversationId ?? proposal.conversationId,
            role: 'assistant',
            content: `Confirmed & executed: ${outcomeMsg}`,
            language,
            createdAt: new Date().toISOString(),
          },
        ]);
        toast.success(outcomeMsg);
        if (opts?.fromVoice || voiceOverlayOpenRef.current || autoSpeak) {
          setLastVoiceReply(outcomeMsg);
          setVoicePhase('speaking');
          speak(`Done. ${outcomeMsg}`, voiceLang, () => setVoicePhase('idle'));
        }
      } catch (err) {
        const errMsg = extractErrorMessage(err, 'Confirmation failed.');
        setLastExecutionResult({ ok: false, text: errMsg });
        toast.error(errMsg);
        if (opts?.fromVoice || voiceOverlayOpenRef.current) {
          setVoicePhase('speaking');
          speak(errMsg, voiceLang, () => setVoicePhase('idle'));
        }
      } finally {
        setConfirmingProposal(false);
      }
    },
    [activeConversationId, autoSpeak, confirmingProposal, language, speak, stopSpeaking, toast, voiceLang]
  );

  const handleCancelProposal = useCallback(
    async (opts?: { fromVoice?: boolean }) => {
      const proposal = activeProposalRef.current;
      if (!proposal || confirmingProposal) return;

      setVoiceConfirmArmed(false);
      stopSpeaking();

      try {
        await aiService.cancelAction(proposal.proposalId);
        const cancelText = 'Action cancelled. No records were changed.';
        setLastExecutionResult({ ok: false, text: cancelText });
        setActiveProposal(null);
        toast.info('Action cancelled.');
        if (opts?.fromVoice || voiceOverlayOpenRef.current || autoSpeak) {
          setLastVoiceReply(cancelText);
          setVoicePhase('speaking');
          speak(cancelText, voiceLang, () => setVoicePhase('idle'));
        }
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Unable to cancel proposal.'));
      }
    },
    [autoSpeak, confirmingProposal, speak, stopSpeaking, toast, voiceLang]
  );

  const handleLiveVoiceResult = useCallback(
    (finalSpoken: string) => {
      const trimmed = finalSpoken.trim();
      if (!trimmed) return;
      setLiveTranscript('');

      // 1. Voice-to-Confirm when a write proposal is waiting
      const pending = activeProposalRef.current;
      if (pending) {
        const decision = parseVoiceDecision(trimmed, pending.isDestructive);
        if (decision === 'confirm') {
          setLastVoicePrompt(trimmed);
          void handleConfirmProposal({ fromVoice: true });
          return;
        }
        if (decision === 'cancel') {
          setLastVoicePrompt(trimmed);
          void handleCancelProposal({ fromVoice: true });
          return;
        }

        if (voiceOverlayOpenRef.current || voiceConfirmArmedRef.current) {
          const hint = pending.isDestructive
            ? 'For safety, say "Confirm delete" to delete this record, or say "Cancel".'
            : 'Please say "Confirm" or "Yes" to save the previewed change, or say "Cancel".';
          setVoicePhase('speaking');
          speak(hint, voiceLang, () => {
            setVoicePhase('confirming');
            voiceConfirmStartRef.current();
          });
          return;
        }
      }

      // 2. Voice selection for Clarification Chips
      const clarOpts = latestClarificationsRef.current;
      if (clarOpts.length > 0 && voiceOverlayOpenRef.current) {
        const matched = matchClarificationOptionByVoice(trimmed, clarOpts);
        if (matched) {
          void sendMessageText(matched.value, { fromVoice: true });
          return;
        }
      }

      // 3. Normal Voice Query
      void sendMessageText(trimmed, { fromVoice: true });
    },
    [handleCancelProposal, handleConfirmProposal, sendMessageText, speak, voiceLang]
  );

  const {
    isSupported: liveVoiceSupported,
    isListening: isLiveListening,
    error: liveVoiceError,
    startListening: startLiveVoice,
    stopListening: stopLiveVoice,
    toggleListening: toggleLiveVoice,
  } = useVoiceInput({
    langOverride: voiceLang,
    interimResults: true,
    onInterim: (interim) => setLiveTranscript(interim),
    onResult: handleLiveVoiceResult,
  });

  voiceConfirmStartRef.current = startLiveVoice;

  useEffect(() => {
    if (!isLiveListening && !sending && !isSpeaking && voicePhase === 'listening') {
      setVoicePhase(activeProposal ? 'confirming' : 'idle');
    }
  }, [activeProposal, isLiveListening, isSpeaking, sending, voicePhase]);

  const openSiriVoiceStudio = () => {
    unlockSpeech();
    stopSpeaking();
    setVoiceOverlayOpen(true);
    setLiveTranscript('');
    if (activeProposal) {
      setVoiceConfirmArmed(true);
      speakProposalAndArmVoice(activeProposal, true);
    } else if (liveVoiceSupported) {
      setVoicePhase('listening');
      startLiveVoice();
    } else {
      setVoicePhase('idle');
    }
  };

  const closeSiriVoiceStudio = () => {
    stopLiveVoice();
    stopSpeaking();
    setVoiceOverlayOpen(false);
    setVoiceConfirmArmed(false);
    setVoicePhase('idle');
    setLiveTranscript('');
  };

  const handleToggleInlineVoiceConfirm = () => {
    if (!activeProposal) return;
    unlockSpeech();
    if (isLiveListening && voiceConfirmArmed) {
      setVoiceConfirmArmed(false);
      stopLiveVoice();
      return;
    }
    setVoiceConfirmArmed(true);
    if (autoSpeak) {
      speakProposalAndArmVoice(activeProposal, true);
    } else {
      startLiveVoice();
    }
  };

  const handleSelectConversation = async (conversationId: number) => {
    setActiveConversationId(conversationId);
    setActiveProposal(null);
    setVoiceConfirmArmed(false);
    setLastExecutionResult(null);
    setChatError(null);
    stopSpeaking();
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
    setVoiceConfirmArmed(false);
    setLastExecutionResult(null);
    setChatError(null);
    setFeedbackTarget(null);
    stopSpeaking();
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

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Please upload an image smaller than 8 MB.');
      return;
    }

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
      setReviewVehicleId(result.matchedVehicleId ? String(result.matchedVehicleId) : '');
      setReviewReading(
        result.readingValue !== null && result.readingValue !== undefined ? String(result.readingValue) : ''
      );
      setReviewNotes(
        result.billAmount
          ? `Extracted receipt: ${result.vendorName || 'Vendor'} amount ${result.billAmount}`
          : ''
      );
      toast.info('Photo extracted for review. Verify fields before saving.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to analyze uploaded photo.'));
    } finally {
      setAnalyzingPhoto(false);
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
      setMeterModalOpen(false);
      toast.success('Change preview ready. Confirm via button or Voice.');
      if (autoSpeak) {
        setVoiceConfirmArmed(true);
        speakProposalAndArmVoice(proposal, true);
      }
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
    setSaveFeedbackToLocalAi(rating > 0 && canModerateFeedback);
  };

  const handleQuickTeachLocalAi = async (msg: UiChatMessage, idx: number) => {
    if (submittingFeedback) return;
    const prevUser = messages
      .slice(0, idx)
      .reverse()
      .find((m) => m.role === 'user');
    setSubmittingFeedback(true);
    try {
      const resp = await aiService.submitFeedback({
        conversationId: activeConversationId,
        messageId: msg.messageId > 0 ? msg.messageId : undefined,
        rating: 1,
        userPrompt: prevUser?.content || '(conversation message)',
        assistantResponse: msg.content,
        saveAsLocalSkill: true,
      });
      setMessages((prev) =>
        prev.map((m) => (m.messageId === msg.messageId ? { ...m, savedToLocalAi: true } : m))
      );
      toast.success(resp.message || 'Saved to Local AI for 0-token reuse.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save reply to Local AI.'));
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleSubmitFeedback = async () => {
    if (!feedbackTarget || submittingFeedback) return;
    setSubmittingFeedback(true);
    try {
      const resp = await aiService.submitFeedback({
        conversationId: activeConversationId,
        messageId: feedbackTarget.messageId > 0 ? feedbackTarget.messageId : undefined,
        rating: feedbackTarget.rating,
        userPrompt: feedbackTarget.userPrompt,
        assistantResponse: feedbackTarget.assistantResponse,
        correctedGuidance: correctionText.trim() || undefined,
        saveAsLocalSkill: feedbackTarget.rating > 0 && saveFeedbackToLocalAi,
      });
      if (feedbackTarget.rating > 0 && saveFeedbackToLocalAi) {
        setMessages((prev) =>
          prev.map((m) =>
            m.messageId === feedbackTarget.messageId ? { ...m, savedToLocalAi: true } : m
          )
        );
      }
      toast.success(resp.message || 'Feedback recorded for admin review.');
      setFeedbackTarget(null);
      setCorrectionText('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to submit feedback.'));
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleSpeakMessage = (msg: UiChatMessage) => {
    if (isSpeaking && speakingMessageId === msg.messageId) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }
    setSpeakingMessageId(msg.messageId);
    speak(msg.content, voiceLang, () => setSpeakingMessageId(null));
  };

  const activeProviderObj = providers.find((p) => p.providerKey === selectedProvider);
  const firstName = (user?.name || 'Operator').split(' ')[0];

  return (
    <div className="space-y-3">
      {/* Slim Frosted Gemini-Style Studio Bar */}
      <div className="bg-surface/95 backdrop-blur-md border border-line rounded-2xl px-3 sm:px-4 py-2.5 shadow-card flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {activeTab === 'chat' && (
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              aria-label={sidebarOpen ? t('Hide conversations') : t('Show conversations')}
              className="w-8 h-8 rounded-xl border border-line bg-canvas hover:bg-subtle inline-flex items-center justify-center text-secondary hover:text-heading transition-colors"
            >
              {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>
          )}

          <div className="w-8 h-8 rounded-full trams-siri-orb flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-4 h-4 text-white" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-heading tracking-tight truncate">
                TRAMS AI
              </h1>
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border text-[10px] font-semibold text-accent-text">
                {t('Siri & Gemini Voice')}
              </span>
            </div>
          </div>
        </div>

        {/* Center Model Pills */}
        {activeTab === 'chat' && providers.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-canvas border border-line">
            <button
              type="button"
              title="Use verified Local Learned AI first (0 cloud tokens), then Local Ollama (if enabled), then Cloud fallback"
              onClick={() => setSelectedProvider('auto')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                selectedProvider === 'auto'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-secondary hover:text-heading hover:bg-surface/60'
              }`}
            >
              <Cpu className="w-3 h-3" />
              <span>{t('Local-First Auto')}</span>
            </button>
            {providers.map((prov) => {
              const isSelected = selectedProvider === prov.providerKey;
              return (
                <button
                  key={prov.providerKey}
                  type="button"
                  disabled={!prov.enabled}
                  title={!prov.enabled ? prov.reason || 'Disabled until configured' : prov.modelName}
                  onClick={() => prov.enabled && setSelectedProvider(prov.providerKey)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                    !prov.enabled
                      ? 'opacity-45 cursor-not-allowed text-secondary'
                      : isSelected
                        ? 'bg-surface text-heading shadow-sm border border-line'
                        : 'text-secondary hover:text-heading hover:bg-surface/60'
                  }`}
                >
                  {!prov.enabled && <Lock className="w-3 h-3" />}
                  <span>{prov.displayName.replace(/\s*\(.*?\)/, '')}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {activeTab === 'chat' && (
            <>
              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-line bg-input-bg text-[11px] font-semibold text-heading">
                <Globe className="w-3.5 h-3.5 text-accent-text" />
                <select
                  aria-label={t('Language')}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="bg-input-bg text-heading focus:outline-none cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-surface text-heading">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => setUseRag((p) => !p)}
                title={t('Use approved TRAMS docs RAG')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                  useRag
                    ? 'bg-accent-soft border-accent-border text-accent-text'
                    : 'bg-canvas border-line text-secondary'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t('Docs')}</span>
              </button>

              <button
                type="button"
                onClick={() => setAllowFailover((p) => !p)}
                title={t('If Gemini fails, fail over transparently to another enabled AI provider')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                  allowFailover
                    ? 'bg-accent-soft border-accent-border text-accent-text'
                    : 'bg-canvas border-line text-secondary'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t('Fallback')}</span>
              </button>

              {isTtsSupported && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (autoSpeak) stopSpeaking();
                      setAutoSpeak((p) => !p);
                    }}
                    title={autoSpeak ? t('Spoken replies enabled') : t('Spoken replies muted')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                      autoSpeak
                        ? 'bg-success/10 border-success/30 text-success-text'
                        : 'bg-canvas border-line text-secondary'
                    }`}
                  >
                    {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    <span className="hidden md:inline">{autoSpeak ? t('Voice On') : t('Voice Off')}</span>
                  </button>

                  <select
                    aria-label={t('Assistant Voice')}
                    value={selectedVoiceURI}
                    onChange={(e) => {
                      setSelectedVoiceURI(e.target.value);
                      previewVoice(voiceLang, e.target.value, voicePreset);
                    }}
                    title={t('Change assistant voice')}
                    className="hidden sm:inline-block max-w-[140px] px-2.5 py-1.5 rounded-xl border border-line bg-input-bg text-[11px] font-semibold text-heading focus:outline-none cursor-pointer"
                  >
                    <option value="auto" className="bg-surface text-heading">
                      {t('Auto Voice')}
                    </option>
                    {availableVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI} className="bg-surface text-heading">
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={t('Voice Tone')}
                    value={voicePreset}
                    onChange={(e) => {
                      const next = e.target.value as AiVoicePreset;
                      setVoicePreset(next);
                      previewVoice(voiceLang, selectedVoiceURI, next);
                    }}
                    title={t('Change voice tone / speed')}
                    className="hidden lg:inline-block px-2.5 py-1.5 rounded-xl border border-line bg-input-bg text-[11px] font-semibold text-heading focus:outline-none cursor-pointer"
                  >
                    {VOICE_PRESET_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value} className="bg-surface text-heading">
                        {t(p.label)}
                      </option>
                    ))}
                  </select>
                </>
              )}

              <button
                type="button"
                onClick={() => setMeterModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-line bg-canvas hover:bg-subtle text-[11px] font-semibold text-heading transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-accent-text" />
                <span className="hidden sm:inline">{t('Meter / Bill')}</span>
              </button>
            </>
          )}

          {canViewUsageTab && (
            <button
              type="button"
              onClick={() => setActiveTab((p) => (p === 'chat' ? 'usage' : 'chat'))}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                activeTab === 'usage'
                  ? 'bg-accent text-accent-ink border-transparent'
                  : 'bg-canvas border-line text-heading hover:bg-subtle'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{activeTab === 'usage' ? t('Back to Chat') : t('Usage & Audit')}</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'usage' && canViewUsageTab ? (
        <AiUsageAndGovernanceTab
          canModerateFeedback={canModerateFeedback}
          canViewAudit={canViewAudit}
          canViewUsage={canViewUsageTab}
        />
      ) : (
        <div className="flex gap-3 items-stretch min-h-[calc(100vh-146px)] max-h-[calc(100vh-146px)]">
          {/* Collapsible History Drawer */}
          {sidebarOpen && (
            <aside className="hidden md:flex w-64 shrink-0 flex-col bg-surface border border-line rounded-2xl p-3 shadow-card overflow-hidden">
              <Button size="sm" className="w-full rounded-xl mb-3" onClick={handleNewChat}>
                <MessageSquarePlus className="w-4 h-4" />
                {t('New Chat')}
              </Button>

              <p className="text-[10px] font-bold uppercase tracking-wider text-secondary px-1 mb-2">
                {t('Recent Conversations')}
              </p>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {loadingConvos && conversations.length === 0 ? (
                  <p className="text-xs text-secondary text-center py-6">{t('Loading chats...')}</p>
                ) : conversations.length === 0 ? (
                  <p className="text-xs text-secondary text-center py-6">
                    {t('Your chats in this company appear here.')}
                  </p>
                ) : (
                  conversations.map((c) => {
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
                        className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-accent-soft border-accent-border text-accent-text'
                            : 'bg-transparent border-transparent hover:bg-subtle text-ink'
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
                          className="p-1 rounded-lg hover:bg-danger/15 text-secondary hover:text-danger-text opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </aside>
          )}

          {/* Main Gemini / Siri Chat Workspace */}
          <section className="flex-1 min-w-0 bg-surface border border-line rounded-2xl shadow-card flex flex-col overflow-hidden relative">
            <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5">
              <div className="max-w-3xl mx-auto space-y-5">
                {messages.length === 0 ? (
                  <div className="py-6 sm:py-10 flex flex-col items-center text-center space-y-6">
                    {/* Interactive Siri + Gemini Hero Orb */}
                    <div className="relative flex flex-col items-center">
                      <div
                        aria-hidden="true"
                        className="absolute -inset-6 rounded-full bg-gradient-to-tr from-cyan-400/25 via-blue-500/20 to-purple-500/25 blur-2xl pointer-events-none"
                      />
                      <button
                        type="button"
                        onClick={openSiriVoiceStudio}
                        className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full trams-siri-orb flex items-center justify-center shadow-[0_10px_40px_rgba(8,145,178,0.35)] hover:scale-105 transition-transform focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/50"
                        aria-label={t('Launch Voice Mode')}
                      >
                        <span className="w-[74px] h-[74px] sm:w-[88px] sm:h-[88px] rounded-full bg-surface/95 backdrop-blur-md flex flex-col items-center justify-center gap-1 border border-line-strong">
                          <Mic className="w-7 h-7 text-accent-text" />
                          <span className="text-[9px] font-bold uppercase tracking-wider text-heading">
                            {t('Voice Live')}
                          </span>
                        </span>
                      </button>
                    </div>

                    <div className="space-y-1.5 max-w-lg">
                      <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-heading">
                        {t('Vanakkam')}, {firstName}!
                      </h2>
                      <p className="text-xs sm:text-sm text-secondary leading-relaxed">
                        {t('Tap the glowing orb for Apple Siri & Gemini-style hands-free voice queries, meter photo checks, and spoken Confirm / Cancel approvals.')}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                      {STARTER_CARDS.map((card) => (
                        <button
                          key={card.prompt}
                          type="button"
                          onClick={() => void sendMessageText(card.prompt)}
                          className="group text-left rounded-2xl border border-line bg-canvas/70 hover:bg-accent-soft/50 hover:border-accent-border p-3.5 transition-all"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[11px] font-semibold text-accent-text">{t(card.title)}</span>
                            <span className="px-2 py-0.5 rounded-full bg-surface border border-line text-[10px] font-medium text-secondary">
                              {card.badge}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-heading group-hover:text-accent-text">
                            “{card.prompt}”
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const isUser = msg.role === 'user';
                    const isCurrentlySpeaking = isSpeaking && speakingMessageId === msg.messageId;
                    return (
                      <div key={msg.messageId} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-sm ${
                            isUser
                              ? 'bg-accent text-accent-ink rounded-br-md'
                              : 'bg-elevated border border-line-strong/80 text-heading rounded-tl-md'
                          }`}
                        >
                          {!isUser && (
                            <div className="flex items-center justify-between gap-2 mb-1.5 pb-1.5 border-b border-line">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-heading">
                                <span className="w-4 h-4 rounded-full trams-siri-orb inline-flex items-center justify-center">
                                  <Sparkles className="w-2.5 h-2.5 text-white" />
                                </span>
                                <span>TRAMS AI</span>
                                {(msg.providerKey === 'local-cache' || msg.providerKey === 'local-inbuilt' || msg.providerKey === 'local') && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                                    <Cpu className="w-2.5 h-2.5" />
                                    {msg.providerKey === 'local-cache'
                                      ? 'Local Learned · 0 Token'
                                      : msg.providerKey === 'local-inbuilt'
                                        ? 'In-Built AI · 0 Token'
                                        : 'Local Ollama · 0 Cloud Token'}
                                  </span>
                                )}
                                {msg.savedToLocalAi && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/35 text-[9px] font-semibold text-sky-700 dark:text-sky-300">
                                    Saved Local
                                  </span>
                                )}
                                {msg.modelName && (
                                  <span className="font-mono font-normal text-[10px] text-secondary">
                                    · {msg.modelName}
                                  </span>
                                )}
                              </span>

                              {isTtsSupported && (
                                <button
                                  type="button"
                                  onClick={() => handleSpeakMessage(msg)}
                                  title={isCurrentlySpeaking ? t('Stop speaking') : t('Read response aloud')}
                                  className={`p-1 rounded-lg transition-colors ${
                                    isCurrentlySpeaking
                                      ? 'bg-accent text-accent-ink'
                                      : 'text-secondary hover:bg-subtle hover:text-heading'
                                  }`}
                                >
                                  {isCurrentlySpeaking ? (
                                    <VolumeX className="w-3.5 h-3.5" />
                                  ) : (
                                    <Volume2 className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}

                          {msg.fallbackNotice && (
                            <div className="mb-2 rounded-xl border border-warning/35 bg-warning/10 px-3 py-2 text-[11px] text-warning-text flex items-center gap-1.5">
                              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                              <span>{msg.fallbackNotice}</span>
                            </div>
                          )}

                          {msg.injectionWarning && (
                            <div className="mb-2 rounded-xl border border-danger/35 bg-danger/10 px-3 py-2 text-[11px] text-danger-text flex items-center gap-1.5">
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
                                  className="px-3 py-1.5 rounded-xl border border-accent-border bg-surface hover:bg-accent-soft text-xs font-semibold text-accent-text transition-colors text-left"
                                >
                                  <span className="font-mono opacity-70 mr-1.5">#{cIdx + 1}</span>
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          )}

                          {!isUser && msg.citations && msg.citations.length > 0 && (
                            <div className="mt-3 pt-2 border-t border-line/70 space-y-1">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-secondary flex items-center gap-1">
                                <FileText className="w-3 h-3" />
                                {t('Approved Docs Citations')}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {msg.citations.map((cit, cIdx) => (
                                  <span
                                    key={cIdx}
                                    title={cit.snippet}
                                    className="px-2 py-0.5 rounded-lg bg-surface border border-line text-[10px] font-mono text-secondary"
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
                          {msg.usage && (
                            <span>
                              ·{' '}
                              {msg.providerKey === 'local-cache' || msg.providerKey === 'local-inbuilt'
                                ? '0 external tokens (local)'
                                : `${msg.usage.totalTokens} tokens`}
                            </span>
                          )}
                          {!isUser && msg.messageId > 0 && (
                            <span className="inline-flex items-center gap-1.5 ml-1">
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
                              {canModerateFeedback && msg.providerKey !== 'local-cache' && !msg.savedToLocalAi && (
                                <button
                                  type="button"
                                  disabled={submittingFeedback}
                                  onClick={() => void handleQuickTeachLocalAi(msg, idx)}
                                  title={t('Confirm solution and save to Local AI so repeats cost 0 cloud tokens')}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-line bg-surface hover:bg-emerald-500/10 hover:border-emerald-500/40 text-[10px] font-medium text-heading transition-colors"
                                >
                                  <BookmarkCheck className="w-3 h-3 text-emerald-600" />
                                  <span>{t('Teach Local AI')}</span>
                                </button>
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {/* Pending Action Confirmation Card (with Voice Confirm!) */}
                {activeProposal && (
                  <div
                    className={`rounded-2xl border-2 p-4 shadow-card space-y-3 ${
                      activeProposal.isDestructive
                        ? 'border-danger/60 bg-danger/5'
                        : 'border-accent-border bg-accent-soft/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge color={activeProposal.isDestructive ? 'red' : 'blue'}>
                            {activeProposal.isDestructive ? 'Confirm Deletion' : 'Confirmation Required'}
                          </Badge>
                          <span className="text-[11px] font-mono text-secondary">
                            {activeProposal.companyName} · {activeProposal.menuKey}:{activeProposal.requiredAction}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-heading mt-1.5">{activeProposal.summary}</h3>
                        <p className="text-xs text-secondary mt-0.5">
                          {t('Record')}: <span className="font-semibold text-ink">{activeProposal.recordLabel}</span> ·{' '}
                          {t('Expires')}: {new Date(activeProposal.expiresAt).toLocaleTimeString()}
                        </p>
                      </div>

                      {liveVoiceSupported && (
                        <button
                          type="button"
                          onClick={handleToggleInlineVoiceConfirm}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                            isLiveListening && voiceConfirmArmed
                              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300 animate-pulse'
                              : 'bg-surface border-line hover:border-accent text-heading'
                          }`}
                        >
                          {isLiveListening && voiceConfirmArmed ? (
                            <>
                              <Mic className="w-3.5 h-3.5" />
                              <span>
                                {activeProposal.isDestructive
                                  ? t('Listening: say "Confirm delete" or "Cancel"')
                                  : t('Listening: say "Confirm" / "Yes" / "Cancel"')}
                              </span>
                            </>
                          ) : (
                            <>
                              <Mic className="w-3.5 h-3.5 text-accent-text" />
                              <span>{t('Voice Confirm')}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {liveTranscript && voiceConfirmArmed && (
                      <div className="rounded-xl bg-surface/90 border border-accent-border px-3 py-1.5 text-xs text-heading">
                        <span className="text-secondary mr-1.5">{t('Heard')}:</span>“{liveTranscript}”
                      </div>
                    )}

                    {activeProposal.changes.length > 0 && (
                      <div className="rounded-xl border border-line bg-surface overflow-hidden">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-table-subtle border-b border-line text-secondary">
                              <th className="py-1.5 px-3">{t('Field')}</th>
                              <th className="py-1.5 px-3">{t('Before')}</th>
                              <th className="py-1.5 px-3">{t('After')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {activeProposal.changes.map((ch, idx) => (
                              <tr key={`${ch.field}-${idx}`}>
                                <td className="py-1.5 px-3 font-medium text-heading">{ch.field}</td>
                                <td className="py-1.5 px-3 text-secondary">{ch.before ?? '-'}</td>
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

                {sending && (
                  <div className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-elevated border border-line-strong w-fit text-xs font-medium text-heading">
                    <span className="w-5 h-5 rounded-full trams-siri-orb inline-flex items-center justify-center">
                      <Sparkles className="w-3 h-3 text-white" />
                    </span>
                    <span>
                      {activeProviderObj ? `${activeProviderObj.displayName}: ` : ''}
                      {t('Checking authorized TRAMS records...')}
                    </span>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            </div>

            {feedbackTarget && (
              <div className="border-t border-line bg-elevated px-4 py-2.5">
                <div className="max-w-3xl mx-auto space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-heading">
                      {feedbackTarget.rating > 0
                        ? t('Positive Feedback & Optional Guidance')
                        : t('Suggest a Correction (Requires Admin Approval Before RAG Use)')}
                    </span>
                    <button type="button" onClick={() => setFeedbackTarget(null)} className="text-secondary hover:text-heading">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={correctionText}
                      onChange={(e) => setCorrectionText(e.target.value)}
                      placeholder={t('Optional correction or clarification for future answers...')}
                      className="flex-1 px-3 py-1.5 rounded-xl border border-input-border bg-input-bg text-xs text-heading placeholder:text-secondary"
                    />
                    {feedbackTarget.rating > 0 && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-heading px-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={saveFeedbackToLocalAi}
                          onChange={(e) => setSaveFeedbackToLocalAi(e.target.checked)}
                          className="rounded border-line"
                        />
                        <span>{t('Save to Local AI (0 tokens)')}</span>
                      </label>
                    )}
                    <Button size="sm" isLoading={submittingFeedback} onClick={() => void handleSubmitFeedback()}>
                      {t('Submit')}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {chatError && (
              <div className="border-t border-danger/30 bg-danger/10 px-4 py-2 text-xs text-danger-text flex items-center justify-between gap-2">
                <span className="flex-1">{chatError}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleRetryAiConnection()}
                    className="px-2 py-0.5 rounded-md border border-danger/40 bg-surface hover:bg-subtle font-semibold"
                  >
                    {t('Wake & Retry')}
                  </button>
                  <button type="button" onClick={() => setChatError(null)} aria-label={t('Dismiss')}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Gemini / ChatGPT Floating Pill Composer */}
            <div className="border-t border-line/70 bg-surface/95 backdrop-blur-md px-3 sm:px-6 py-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessageText();
                }}
                className="max-w-3xl mx-auto space-y-2"
              >
                {attachedMediaId && (
                  <div className="flex items-center justify-between rounded-xl bg-accent-soft/60 border border-accent-border px-3 py-1.5 text-xs text-accent-text">
                    <span>{t('Attached analyzed photo')} #{attachedMediaId}</span>
                    <button type="button" onClick={() => setAttachedMediaId(null)} className="hover:text-heading">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-1.5 sm:gap-2 rounded-full border border-input-border bg-input-bg px-2.5 py-1.5 shadow-card focus-within:ring-2 focus-within:ring-accent/40 focus-within:border-accent transition-all">
                  <button
                    type="button"
                    onClick={() => setMeterModalOpen(true)}
                    disabled={analyzingPhoto}
                    title={t('Upload meter / gauge / receipt photo')}
                    className="w-9 h-9 rounded-full hover:bg-subtle inline-flex items-center justify-center text-secondary hover:text-heading shrink-0 transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                  </button>

                  {dictateSupported && (
                    <button
                      type="button"
                      onClick={toggleDictateMic}
                      title={isDictating ? t('Stop dictation') : t('Dictate text into input box')}
                      className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                        isDictating
                          ? 'bg-danger text-white animate-pulse'
                          : 'hover:bg-subtle text-secondary hover:text-heading'
                      }`}
                    >
                      {isDictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                  )}

                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    disabled={sending}
                    placeholder={
                      language === 'tanglish'
                        ? 'Ask TRAMS AI (e.g. Nethu vehicle expense evlo?)...'
                        : t('Ask anything or tap the glowing orb to speak...')
                    }
                    className="flex-1 min-w-0 bg-transparent px-2 py-1.5 text-sm text-heading placeholder:text-secondary focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={openSiriVoiceStudio}
                    title={t('Open Siri / Gemini Live Voice Studio')}
                    className="w-9 h-9 rounded-full trams-siri-orb inline-flex items-center justify-center shrink-0 shadow-sm hover:scale-105 transition-transform"
                  >
                    <Sparkles className="w-4 h-4 text-white" />
                  </button>

                  <button
                    type="submit"
                    disabled={!inputText.trim() || sending}
                    aria-label={t('Send message')}
                    className="w-9 h-9 rounded-full bg-accent text-accent-ink hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>
          </section>
        </div>
      )}

      {/* Apple Siri & Google Gemini Live Voice Overlay */}
      <AiVoiceOverlay
        isOpen={voiceOverlayOpen}
        phase={voicePhase}
        language={language}
        languageOptions={LANGUAGE_OPTIONS}
        onChangeLanguage={(lang) => {
          setLanguage(lang);
          if (isLiveListening) {
            stopLiveVoice();
          }
        }}
        activeProvider={activeProviderObj}
        liveTranscript={liveTranscript}
        lastUserPrompt={lastVoicePrompt}
        lastAssistantReply={lastVoiceReply}
        autoSpeak={autoSpeak}
        onToggleAutoSpeak={() => {
          if (autoSpeak) stopSpeaking();
          setAutoSpeak((p) => !p);
        }}
        isTtsSupported={isTtsSupported}
        availableVoices={availableVoices}
        selectedVoiceURI={selectedVoiceURI}
        onChangeVoiceURI={(uri) => {
          setSelectedVoiceURI(uri);
          previewVoice(voiceLang, uri, voicePreset);
        }}
        voicePreset={voicePreset}
        onChangeVoicePreset={(preset) => {
          setVoicePreset(preset);
          previewVoice(voiceLang, selectedVoiceURI, preset);
        }}
        onPreviewVoice={() => previewVoice(voiceLang)}
        isListening={isLiveListening}
        isSpeaking={isSpeaking}
        voiceSupported={liveVoiceSupported}
        onToggleMic={() => {
          unlockSpeech();
          toggleLiveVoice();
        }}
        onStopSpeaking={() => {
          stopSpeaking();
          setVoicePhase('idle');
        }}
        onClose={closeSiriVoiceStudio}
        pendingProposal={activeProposal}
        confirmingProposal={confirmingProposal}
        onConfirmProposal={() => void handleConfirmProposal({ fromVoice: true })}
        onCancelProposal={() => void handleCancelProposal({ fromVoice: true })}
        clarificationOptions={latestAssistantClarifications}
        onSelectClarification={(val) => void sendMessageText(val, { fromVoice: true })}
        voiceError={liveVoiceError || chatError}
      />

      {/* Meter & Receipt Photo Modal */}
      <AiMeterPhotoModal
        isOpen={meterModalOpen}
        onClose={() => setMeterModalOpen(false)}
        meterKind={meterKind}
        onChangeMeterKind={setMeterKind}
        meterVehicleHint={meterVehicleHint}
        onChangeVehicleHint={setMeterVehicleHint}
        analyzingPhoto={analyzingPhoto}
        onUploadFile={(file) => void handlePhotoUpload(file)}
        meterAnalysis={meterAnalysis}
        meterFileName={meterFileName}
        vehicles={vehicles}
        maintenanceTypes={maintenanceTypes}
        reviewTargetAction={reviewTargetAction}
        onChangeTargetAction={setReviewTargetAction}
        reviewVehicleId={reviewVehicleId}
        onChangeVehicleId={setReviewVehicleId}
        reviewReading={reviewReading}
        onChangeReading={setReviewReading}
        reviewMaintenanceTypeId={reviewMaintenanceTypeId}
        onChangeMaintenanceTypeId={setReviewMaintenanceTypeId}
        reviewServiceDate={reviewServiceDate}
        onChangeServiceDate={setReviewServiceDate}
        reviewNextReading={reviewNextReading}
        onChangeNextReading={setReviewNextReading}
        reviewNotes={reviewNotes}
        onChangeNotes={setReviewNotes}
        preparingMeterSave={preparingMeterSave}
        onPrepareSave={() => void handlePrepareMeterSave()}
        onAttachToChat={() => {
          if (!meterAnalysis) return;
          setAttachedMediaId(meterAnalysis.mediaAssetId);
          setInputText((prev) =>
            prev.trim()
              ? prev
              : `Please inspect uploaded photo (${meterAnalysis.meterType}: ${
                  reviewReading || meterAnalysis.readingValue || ''
                } ${meterAnalysis.unit || ''})`
          );
          setMeterModalOpen(false);
        }}
      />
    </div>
  );
};
