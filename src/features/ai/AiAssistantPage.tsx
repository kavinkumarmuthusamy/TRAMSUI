import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookmarkCheck,
  Camera,
  FileSpreadsheet,
  Maximize2,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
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
import { Button, SampleTryButton } from '@/components/ui';
import {
  useAuth,
  usePermissions,
  usePlaceholderSample,
  useTranslation,
  useVoiceInput,
} from '@/hooks';
import { aiService } from '@/services/ai.service';
import {
  driversService,
  fuelTypesService,
  implementAssetsService,
  implementationMastersService,
  jobsService,
  maintenanceTypesService,
  vehicleBrandsService,
  vehicleCategoriesService,
  vehiclesService,
  vehicleTypesService,
} from '@/services/modules.service';
import { useAuthStore, useCacheStore, useToastStore } from '@/store';
import type {
  AiActionProposalDto,
  AiAssetEnrichResponseDto,
  AiClarificationOptionDto,
  AiConversationDto,
  AiFeedbackDto,
  AiMessageDto,
  AiMeterAnalyzeResponseDto,
  AiProviderInfoDto,
  AiRagCitationDto,
  AiUsageSummaryItemDto,
  CustomerDropdownDto,
  DriverOperatorDto,
  FuelTypeDto,
  ImplementAssetDto,
  ImplementationMasterDto,
  JobDto,
  MaintenanceTypeDto,
  VehicleBrandDto,
  VehicleCategoryDto,
  VehicleDto,
  VehicleTypeDto,
} from '@/types';
import { extractErrorMessage, formatShortDateTime } from '@/utils';
import { AiMessageContent } from './AiMessageContent';
import { AiExcelImportModal } from './AiExcelImportModal';
import { AiMeterPhotoModal, type ImplementDraftCard, type MeterPhotoTargetAction } from './AiMeterPhotoModal';
import { AiProposalCard } from './AiProposalCard';
import { AiUsageAndGovernanceTab } from './AiUsageAndGovernanceTab';
import { AiVoiceOverlay, type VoiceOverlayPhase } from './AiVoiceOverlay';
import {
  matchClarificationOptionByVoice,
  parseVoiceDecision,
  useAiVoiceSpeech,
} from './useAiVoiceAssistant';

interface UiChatMessage extends AiMessageDto {
  citations?: AiRagCitationDto[];
  clarificationOptions?: AiClarificationOptionDto[];
  usage?: AiUsageSummaryItemDto | null;
  injectionWarning?: string | null;
  fallbackNotice?: string | null;
  savedToLocalAi?: boolean;
}

const unwrapCatalogImageUrl = (rawUrl?: string | null): string | undefined => {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname.endsWith('/api/v1/catalog-image')) {
      const target = parsed.searchParams.get('url')?.trim();
      if (target && target.startsWith('https://')) return target;
    }
  } catch {
    // Keep trimmed URL as-is when not a parseable proxy URL
  }
  return trimmed;
};

const LANGUAGE_OPTIONS = [
  { value: 'tanglish', label: 'Tanglish (TA + EN)', voiceLang: 'en-IN' },
  { value: 'en', label: 'English', voiceLang: 'en-IN' },
  { value: 'ta', label: 'தமிழ் (Tamil)', voiceLang: 'ta-IN' },
  { value: 'hi', label: 'हिन्दी (Hindi)', voiceLang: 'hi-IN' },
] as const;

interface PromptStarterCard {
  title: string;
  prompt: string;
  badge: string;
  contexts: readonly string[];
}

interface QuickPromptTemplate {
  label: string;
  prompt: string;
  contexts: readonly string[];
}

const NEUTRAL_ASSET_EXAMPLE = 'Express 12674';
const NEUTRAL_CLIENT_EXAMPLE = 'Sample Client';
const NEUTRAL_STAFF_EXAMPLE = 'Jordan';
const NEUTRAL_IMPLEMENT_EXAMPLE = 'Heavy Plough Unit';

function buildStarterCards(params: {
  assetLabel: string;
  assetIsLive: boolean;
  clientLabel: string;
  staffLabel: string;
  implLabel: string;
  trainedPrompts: string[];
}): PromptStarterCard[] {
  const { assetLabel, assetIsLive, clientLabel, staffLabel, implLabel, trainedPrompts } = params;
  const assetBadgeSuffix = assetIsLive ? 'Live' : 'Sample';
  const baseCards: PromptStarterCard[] = [
    {
      title: 'Quick Expense (Everyday)',
      prompt: `Fuel 2500 ${assetLabel} UPI`,
      badge: `Entry · ${assetBadgeSuffix}`,
      contexts: ['expenses', 'dashboard'],
    },
    {
      title: 'Rental Job Order',
      prompt: `${clientLabel} ${assetLabel} 4 hours rate 1200`,
      badge: `Job · ${assetBadgeSuffix}`,
      contexts: ['jobs', 'dashboard'],
    },
    {
      title: 'Client Payment / Balance',
      prompt: `${clientLabel} 5000 paid UPI`,
      badge: `Payment · ${assetBadgeSuffix}`,
      contexts: ['jobs', 'financials', 'dashboard'],
    },
    {
      title: 'Joined All-Table Report',
      prompt: `Full joined report ${assetLabel} this month`,
      badge: `Report · ${assetBadgeSuffix}`,
      contexts: ['reports', 'dashboard'],
    },
    {
      title: 'Fleet Asset Check',
      prompt: 'List active vehicles and meter readings',
      badge: 'Fleet',
      contexts: ['vehicles', 'implements'],
    },
    {
      title: 'Maintenance Service Log',
      prompt: `${assetLabel} oil change 14900 next 15500`,
      badge: `Service · ${assetBadgeSuffix}`,
      contexts: ['maintenance'],
    },
    {
      title: 'Crew & Bata Settlements',
      prompt: `Check ${staffLabel} unsettled driver bata and advances`,
      badge: 'Crew',
      contexts: ['drivers'],
    },
    {
      title: 'Multi-Unit Rate Card',
      prompt: `Add rate card ${implLabel} Hours 1000`,
      badge: `Rate Card · ${assetBadgeSuffix}`,
      contexts: ['financials', 'implements'],
    },
  ];

  const trainedCards: PromptStarterCard[] = trainedPrompts.slice(0, 2).map((p, idx) => ({
    title: idx === 0 ? 'Company Trained Shortcut' : 'Approved AI Rule',
    prompt: p,
    badge: 'Trained Rule',
    contexts: ['dashboard', 'expenses', 'jobs', 'vehicles', 'reports'],
  }));

  return [...trainedCards, ...baseCards];
}

function buildQuickPromptTemplates(params: {
  assetLabel: string;
  clientLabel: string;
  staffLabel: string;
  implLabel: string;
  trainedPrompts: string[];
}): QuickPromptTemplate[] {
  const { assetLabel, clientLabel, staffLabel, implLabel, trainedPrompts } = params;
  const trainedItems: QuickPromptTemplate[] = trainedPrompts.slice(0, 3).map((p) => ({
    label: p.length > 24 ? `${p.slice(0, 22)}…` : p,
    prompt: p,
    contexts: ['dashboard', 'expenses', 'jobs', 'vehicles', 'reports'],
  }));

  return [
    ...trainedItems,
    { label: 'Fuel Expense', prompt: `Fuel 2500 ${assetLabel} UPI`, contexts: ['expenses', 'vehicles'] },
    { label: 'New Job', prompt: `${clientLabel} ${assetLabel} 4 hours rate 1200`, contexts: ['jobs'] },
    { label: 'Client Payment', prompt: `${clientLabel} 5000 paid UPI`, contexts: ['jobs', 'financials'] },
    { label: 'Service Log', prompt: `${assetLabel} oil change 14900 next 15500`, contexts: ['maintenance', 'vehicles'] },
    { label: 'Meter Reading', prompt: `${assetLabel} 14850 km`, contexts: ['vehicles', 'maintenance', 'jobs'] },
    { label: 'Rate Card', prompt: `Add rate card ${implLabel} Hours 1000`, contexts: ['financials', 'implements'] },
    { label: 'Salary Advance', prompt: `${staffLabel} advance 1000`, contexts: ['drivers', 'financials'] },
    { label: 'Client Balance?', prompt: `${clientLabel} balance evlo?`, contexts: ['jobs', 'financials', 'reports'] },
    { label: 'Joined Report', prompt: `Full joined report ${assetLabel} this month`, contexts: ['reports', 'financials', 'expenses'] },
    { label: 'Weather & Field', prompt: 'Coimbatore weather today', contexts: ['dashboard', 'jobs', 'vehicles'] },
    { label: 'Route & Fuel Cost', prompt: 'Distance from Erode to Coimbatore lorry mileage 4.5', contexts: ['dashboard', 'jobs', 'vehicles', 'expenses'] },
    { label: 'PIN Code Check', prompt: 'Pincode 600001 details', contexts: ['dashboard', 'drivers'] },
    { label: 'VIN / Specs', prompt: 'What is a rotavator?', contexts: ['vehicles', 'implements'] },
    { label: 'FX Parts Rate', prompt: '250 USD to INR', contexts: ['expenses', 'financials'] },
    { label: 'Holidays', prompt: 'Public holidays 2026 India', contexts: ['drivers', 'jobs', 'dashboard'] },
  ];
}

export interface AiAssistantPageProps {
  compact?: boolean;
  screenContext?: string;
  onExpandFullScreen?: () => void;
  onCloseDrawer?: () => void;
}

export const AiAssistantPage: React.FC<AiAssistantPageProps> = ({
  compact = false,
  screenContext,
  onExpandFullScreen,
  onCloseDrawer,
}) => {
  const { t, language: appLanguage } = useTranslation();
  const { user } = useAuth();
  const activeTenantId = useAuthStore((s) => s.activeTenantId);
  const { canAccessAny, canAction } = usePermissions();
  const toast = useToastStore();

  const isDeveloper = Boolean(
    user?.isSystemUser &&
      user?.isActive !== false &&
      user?.roles?.some((r) => r.toLowerCase() === 'developer')
  );
  // Audit logs and AI usage metrics are strictly Developer-only
  const canViewUsageTab = isDeveloper;
  const canModerateFeedback =
    isDeveloper ||
    canAction('ai_usage', 'Edit') ||
    canAction('ai_usage', 'Create') ||
    Boolean(user?.roles?.some((r) => ['admin', 'owner', 'superadmin', 'developer'].includes(r.toLowerCase())));
  const canViewAudit = isDeveloper;

  const [activeTab, setActiveTab] = useState<'chat' | 'usage'>('chat');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState<boolean>(false);

  // Providers & studio options (language follows centralized app preference)
  const [providers, setProviders] = useState<AiProviderInfoDto[]>([]);
  const [language, setLanguage] = useState<string>(() => appLanguage || 'en');
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);

  useEffect(() => {
    setLanguage(appLanguage || 'en');
  }, [appLanguage]);

  // Conversations & chat state
  const [conversations, setConversations] = useState<AiConversationDto[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<UiChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [loadingConvos, setLoadingConvos] = useState<boolean>(false);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Pending write confirmation proposal
  const [activeProposal, setActiveProposal] = useState<AiActionProposalDto | null>(null);
  const [confirmingProposal, setConfirmingProposal] = useState<boolean>(false);
  const [revisingProposal, setRevisingProposal] = useState<boolean>(false);
  const [editingPromptMode, setEditingPromptMode] = useState<boolean>(false);
  const [showQuickPrompts, setShowQuickPrompts] = useState<boolean>(true);
  const [lastExecutionResult, setLastExecutionResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const composerInputRef = useRef<HTMLInputElement | null>(null);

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

  // Meter photo & progressive AI asset enrichment state
  const [meterModalOpen, setMeterModalOpen] = useState<boolean>(false);
  const [excelModalOpen, setExcelModalOpen] = useState<boolean>(false);
  const [meterKind, setMeterKind] = useState<string>('auto');
  const [meterVehicleHint, setMeterVehicleHint] = useState<string>('');
  const [enrichmentClue, setEnrichmentClue] = useState<string>('');
  const [enrichingAsset, setEnrichingAsset] = useState<boolean>(false);
  const [assetEnrichment, setAssetEnrichment] = useState<AiAssetEnrichResponseDto | null>(null);
  const [analyzingPhoto, setAnalyzingPhoto] = useState<boolean>(false);
  const [selectedPhotoFiles, setSelectedPhotoFiles] = useState<File[]>([]);
  const [meterAnalysis, setMeterAnalysis] = useState<AiMeterAnalyzeResponseDto | null>(null);
  const [meterFileName, setMeterFileName] = useState<string>('');
  const [attachedMediaId, setAttachedMediaId] = useState<number | null>(null);
  const [imageSelectionMode, setImageSelectionMode] = useState<'catalog' | 'original'>('catalog');
  const [selectedMediaAssetId, setSelectedMediaAssetId] = useState<number | null>(null);
  const [selectedCatalogImageUrl, setSelectedCatalogImageUrl] = useState<string>('');
  const [implementCards, setImplementCards] = useState<ImplementDraftCard[]>([]);

  // Human-editable meter / bill / license / asset review fields (never auto-saved!)
  const [reviewVehicleId, setReviewVehicleId] = useState<string>('');
  const [reviewReading, setReviewReading] = useState<string>('');
  const [reviewTargetAction, setReviewTargetAction] =
    useState<MeterPhotoTargetAction>('update_vehicle_meter_reading');
  const [reviewMaintenanceTypeId, setReviewMaintenanceTypeId] = useState<string>('');
  const [reviewServiceDate, setReviewServiceDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [reviewNextReading, setReviewNextReading] = useState<string>('');
  const [reviewTitle, setReviewTitle] = useState<string>('');
  const [reviewCategoryName, setReviewCategoryName] = useState<string>('General');
  const [reviewAmount, setReviewAmount] = useState<string>('');
  const [reviewPaymentMode, setReviewPaymentMode] = useState<string>('Cash');
  const [reviewVendorName, setReviewVendorName] = useState<string>('');
  const [reviewBillNumber, setReviewBillNumber] = useState<string>('');
  const [reviewDriverName, setReviewDriverName] = useState<string>('');
  const [reviewPhoneNo, setReviewPhoneNo] = useState<string>('');
  const [reviewLicenseNo, setReviewLicenseNo] = useState<string>('');
  const [reviewLicenseExpiry, setReviewLicenseExpiry] = useState<string>('');
  const [reviewVehicleNumber, setReviewVehicleNumber] = useState<string>('');
  const [reviewPlateColor, setReviewPlateColor] = useState<string>('');
  const [reviewVehicleCategory, setReviewVehicleCategory] = useState<string>('');
  const [reviewVehicleType, setReviewVehicleType] = useState<string>('');
  const [reviewBrandName, setReviewBrandName] = useState<string>('');
  const [reviewModelName, setReviewModelName] = useState<string>('');
  const [reviewFuelName, setReviewFuelName] = useState<string>('Diesel');
  const [reviewTopSpeed, setReviewTopSpeed] = useState<string>('');
  const [reviewManufacturingYear, setReviewManufacturingYear] = useState<string>('');
  const [reviewSupportsImplements, setReviewSupportsImplements] = useState<boolean>(false);
  const [reviewOwnershipType, setReviewOwnershipType] = useState<string>('Own');
  const [reviewImplementCategory, setReviewImplementCategory] = useState<string>('');
  const [reviewImplementName, setReviewImplementName] = useState<string>('');
  const [reviewCompatibleVehicleType, setReviewCompatibleVehicleType] = useState<string>('Tractor');
  const [reviewNotes, setReviewNotes] = useState<string>('');
  const [preparingMeterSave, setPreparingMeterSave] = useState<boolean>(false);

  // Reference lookups & dynamic company-trained prompt context
  const [vehicles, setVehicles] = useState<VehicleDto[]>([]);
  const [maintenanceTypes, setMaintenanceTypes] = useState<MaintenanceTypeDto[]>([]);
  const [vehicleCategories, setVehicleCategories] = useState<VehicleCategoryDto[]>([]);
  const [vehicleTypes, setVehicleTypes] = useState<VehicleTypeDto[]>([]);
  const [vehicleBrands, setVehicleBrands] = useState<VehicleBrandDto[]>([]);
  const [fuelTypes, setFuelTypes] = useState<FuelTypeDto[]>([]);
  const [implementationMasters, setImplementationMasters] = useState<ImplementationMasterDto[]>([]);
  const [implementsList, setImplementsList] = useState<ImplementAssetDto[]>([]);
  const [customersList, setCustomersList] = useState<CustomerDropdownDto[]>([]);
  const [approvedFeedbacks, setApprovedFeedbacks] = useState<AiFeedbackDto[]>([]);
  const [recentJobs, setRecentJobs] = useState<JobDto[]>([]);
  const [driversList, setDriversList] = useState<DriverOperatorDto[]>([]);

  const visibleStarterCards = useMemo(() => {
    const assetLabel = vehicles[0]?.vehicleNumber || NEUTRAL_ASSET_EXAMPLE;
    const clientLabel = recentJobs.find((j) => Boolean(j.customerName?.trim()))?.customerName?.trim() || NEUTRAL_CLIENT_EXAMPLE;
    const staffLabel = driversList.find((d) => Boolean(d.driverName?.trim()))?.driverName?.trim() || NEUTRAL_STAFF_EXAMPLE;
    const implLabel = implementationMasters[0]?.implementationName || NEUTRAL_IMPLEMENT_EXAMPLE;
    const trainedPrompts = Array.from(
      new Set(
        approvedFeedbacks
          .filter((f) => f.approvalStatus === 2 && Boolean(f.userPrompt?.trim()))
          .map((f) => f.userPrompt.trim())
      )
    );
    const dynamicCards = buildStarterCards({
      assetLabel,
      assetIsLive: Boolean(vehicles[0]?.vehicleNumber),
      clientLabel,
      staffLabel,
      implLabel,
      trainedPrompts,
    });
    if (!screenContext) return dynamicCards.slice(0, 4);
    const prioritized = [...dynamicCards].sort((a, b) => {
      const aMatch = a.contexts.includes(screenContext) ? 0 : 1;
      const bMatch = b.contexts.includes(screenContext) ? 0 : 1;
      return aMatch - bMatch;
    });
    return prioritized.slice(0, 4);
  }, [vehicles, recentJobs, driversList, implementationMasters, approvedFeedbacks, screenContext]);

  const orderedQuickPrompts = useMemo(() => {
    const assetLabel = vehicles[0]?.vehicleNumber || NEUTRAL_ASSET_EXAMPLE;
    const clientLabel = recentJobs.find((j) => Boolean(j.customerName?.trim()))?.customerName?.trim() || NEUTRAL_CLIENT_EXAMPLE;
    const staffLabel = driversList.find((d) => Boolean(d.driverName?.trim()))?.driverName?.trim() || NEUTRAL_STAFF_EXAMPLE;
    const implLabel = implementationMasters[0]?.implementationName || NEUTRAL_IMPLEMENT_EXAMPLE;
    const trainedPrompts = Array.from(
      new Set(
        approvedFeedbacks
          .filter((f) => f.approvalStatus === 2 && Boolean(f.userPrompt?.trim()))
          .map((f) => f.userPrompt.trim())
      )
    );
    const templates = buildQuickPromptTemplates({
      assetLabel,
      clientLabel,
      staffLabel,
      implLabel,
      trainedPrompts,
    });
    if (!screenContext) return templates;
    return [...templates].sort((a, b) => {
      const aMatch = a.contexts.includes(screenContext) ? 0 : 1;
      const bMatch = b.contexts.includes(screenContext) ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [vehicles, recentJobs, driversList, implementationMasters, approvedFeedbacks, screenContext]);

  const composerSampleOptions = useMemo(
    () => [
      `Fuel 2500 ${NEUTRAL_ASSET_EXAMPLE} UPI`,
      `${NEUTRAL_CLIENT_EXAMPLE} ${NEUTRAL_ASSET_EXAMPLE} 4 hours rate 1200`,
      `${NEUTRAL_CLIENT_EXAMPLE} 5000 paid UPI`,
      `Full joined report ${NEUTRAL_ASSET_EXAMPLE} this month`,
    ],
    []
  );

  const composerSample = usePlaceholderSample({
    sampleValue: composerSampleOptions,
    value: inputText,
    disabled: sending,
  });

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

  const canViewJobsLookup = canAccessAny(['jobs']);
  const canViewDriversLookup = canAccessAny(['drivers']);
  const canViewImplementsLookup = canAccessAny(['implements', 'implementation_masters', 'rate_cards', 'jobs']);

  const loadInitial = useCallback(async () => {
    setLoadingConvos(true);
    try {
      const [
        provList,
        convoList,
        vehRes,
        maintRes,
        vCatRes,
        vTypeRes,
        vBrandRes,
        fuelRes,
        implMasterRes,
        implAssetsRes,
        customersRes,
        feedbackRes,
        jobsRes,
        driversRes,
      ] = await Promise.allSettled([
        aiService.getProviders(),
        aiService.listConversations(),
        vehiclesService.getAll({ pageNumber: 1, pageSize: 100 }),
        maintenanceTypesService.getAll({ pageNumber: 1, pageSize: 100 }),
        vehicleCategoriesService.getAll({ pageNumber: 1, pageSize: 100 }),
        vehicleTypesService.getAll({ pageNumber: 1, pageSize: 100 }),
        vehicleBrandsService.getAll({ pageNumber: 1, pageSize: 100 }),
        fuelTypesService.getAll({ pageNumber: 1, pageSize: 100 }),
        implementationMastersService.getAll({ pageNumber: 1, pageSize: 100 }),
        canViewImplementsLookup
          ? implementAssetsService.getAll({ pageNumber: 1, pageSize: 100 })
          : Promise.resolve(null),
        canViewJobsLookup
          ? jobsService.getCustomers({ pageNumber: 1, pageSize: 100 })
          : Promise.resolve(null),
        aiService.listFeedback().catch(() => [] as AiFeedbackDto[]),
        canViewJobsLookup ? jobsService.getAll({ pageNumber: 1, pageSize: 5 }) : Promise.resolve(null),
        canViewDriversLookup ? driversService.getAll({ pageNumber: 1, pageSize: 100 }) : Promise.resolve(null),
      ]);

      if (provList.status === 'fulfilled') {
        setProviders(provList.value);
        const firstEnabled = provList.value.find((p) => p.enabled);
        if (firstEnabled) {
          setChatError(null);
        } else if (provList.value.length > 0) {
          setChatError(
            provList.value[0].reason ||
              'TRAMS AI service is temporarily initializing. Please tap Wake & Retry.'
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
      if (vCatRes.status === 'fulfilled') setVehicleCategories(vCatRes.value.items || []);
      if (vTypeRes.status === 'fulfilled') setVehicleTypes(vTypeRes.value.items || []);
      if (vBrandRes.status === 'fulfilled') setVehicleBrands(vBrandRes.value.items || []);
      if (fuelRes.status === 'fulfilled') setFuelTypes(fuelRes.value.items || []);
      if (implMasterRes.status === 'fulfilled') setImplementationMasters(implMasterRes.value.items || []);
      if (implAssetsRes.status === 'fulfilled' && implAssetsRes.value) {
        setImplementsList(implAssetsRes.value.items || []);
      }
      if (customersRes.status === 'fulfilled' && customersRes.value) {
        setCustomersList(customersRes.value.items || []);
      }
      if (feedbackRes.status === 'fulfilled') setApprovedFeedbacks(feedbackRes.value || []);
      if (jobsRes.status === 'fulfilled' && jobsRes.value) setRecentJobs(jobsRes.value.items || []);
      if (driversRes.status === 'fulfilled' && driversRes.value) setDriversList(driversRes.value.items || []);
    } catch (err) {
      setChatError(extractErrorMessage(err, 'Failed to initialize TRAMS AI.'));
    } finally {
      setLoadingConvos(false);
    }
  }, [canViewJobsLookup, canViewDriversLookup, canViewImplementsLookup]);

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
      const anyEnabledProvider = providers.some((p) => p.enabled);
      const isReachabilityError = providers.some((p) =>
        /unreachable|not reachable|retry|wake|timed out|401|auth/i.test(p.reason || '')
      );

      // Do not permanently lock chat/voice if initial provider fetch only timed out or hit cold start;
      if (providers.length > 0 && !anyEnabledProvider && !isReachabilityError) {
        const msg = 'TRAMS AI is temporarily unavailable. Please try again shortly.';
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
      setEditingPromptMode(false);

      try {
        const apiResp = await aiService.chat({
          conversationId: activeConversationId,
          message: trimmed,
          language,
          preferredProvider: 'auto',
          mediaAssetId: attachedMediaId,
          useRag: true,
          allowFailover: true,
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
      sending,
      speak,
      speakProposalAndArmVoice,
      toast,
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
        const invalidateCache = useCacheStore.getState().invalidate;
        invalidateCache('lookup:');
        invalidateCache('reports:');
        if (
          proposal.toolName === 'create_vehicle' ||
          proposal.toolName === 'create_implement' ||
          proposal.toolName === 'update_vehicle_meter_reading'
        ) {
          void loadInitial();
        }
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

  const handleReviseProposal = useCallback(
    async (updatedArguments: Record<string, string | null>): Promise<boolean> => {
      const proposal = activeProposalRef.current;
      if (!proposal || revisingProposal || confirmingProposal) return false;
      setRevisingProposal(true);
      try {
        const res = await aiService.reviseAction(proposal.proposalId, updatedArguments);
        if (!res.success || !res.data) {
          throw new Error(res.message || 'Unable to update preview.');
        }
        setActiveProposal(res.data);
        toast.success(res.message || 'Confirmation preview updated.');
        return true;
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Unable to update proposal fields.'));
        return false;
      } finally {
        setRevisingProposal(false);
      }
    },
    [confirmingProposal, revisingProposal, toast]
  );

  const handleEditPromptText = useCallback((promptText: string) => {
    setInputText(promptText);
    setEditingPromptMode(true);
    setTimeout(() => composerInputRef.current?.focus(), 40);
  }, []);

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
    setActiveTab('chat');
    setMobileHistoryOpen(false);
    setActiveConversationId(conversationId);
    setActiveProposal(null);
    setVoiceConfirmArmed(false);
    setLastExecutionResult(null);
    setChatError(null);
    setLoadingMessages(true);
    stopSpeaking();
    try {
      const msgs = await aiService.getMessages(conversationId);
      setMessages(msgs);
      const selectedConvo = conversations.find((c) => c.conversationId === conversationId);
      if (selectedConvo?.language) setLanguage(selectedConvo.language);
    } catch (err) {
      setMessages([]);
      setChatError(extractErrorMessage(err, 'Failed to load conversation history.'));
      toast.error(extractErrorMessage(err, 'Failed to load conversation history.'));
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleNewChat = () => {
    setMobileHistoryOpen(false);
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

  const analyzePhotoFiles = async (uploadFiles: File[]) => {
    const cleanFiles = uploadFiles.slice(0, 3);
    if (cleanFiles.length === 0) return;

    const oversized = cleanFiles.find((f) => f.size > 8 * 1024 * 1024);
    if (oversized) {
      toast.error(`Please upload images smaller than 8 MB (${oversized.name}).`);
      return;
    }

    setAnalyzingPhoto(true);
    setMeterFileName(cleanFiles.map((f) => f.name).join(', '));
    setMeterAnalysis(null);

    try {
      const result = await aiService.analyzeMeterPhoto({
        files: cleanFiles,
        expectedKind: meterKind,
        vehicleHint: meterVehicleHint.trim() || undefined,
        preferredProvider: 'auto',
        language,
        conversationId: activeConversationId,
        generateStudioImage: false,
      });

      setMeterAnalysis(result);
      setAssetEnrichment(null);
      setAttachedMediaId(result.mediaAssetId);
      const kindLower = (result.detectedAssetKind || result.meterType || '').toLowerCase();
      const isImpl = kindLower === 'implement' || meterKind === 'implement';
      const catalogUrl = result.catalogImageUrl || result.catalogImageCandidates?.[0] || '';
      setSelectedCatalogImageUrl(catalogUrl);
      // Prefer user's actual uploaded photo by default for implements & when no verified brand photo matched
      const preferCatalog =
        !isImpl &&
        Boolean(catalogUrl) &&
        (kindLower === 'vehicle' || meterKind === 'vehicle');
      setImageSelectionMode(preferCatalog ? 'catalog' : 'original');
      setSelectedMediaAssetId(result.mediaAssetId);

      if (isImpl) {
        const previews = result.imagePreviews || [];
        if (result.detectedItems && result.detectedItems.length > 0) {
          const cards: ImplementDraftCard[] = result.detectedItems.map((it, idx) => {
            const matchedPreview = previews[it.imageIndex] || previews[idx] || previews[0];
            const verifiedUrl = it.catalogImageUrl || it.catalogImageCandidates?.[0] || '';
            const cands = Array.from(
              new Set([verifiedUrl, ...(it.catalogImageCandidates || [])].filter((u) => u && u.startsWith('https://')))
            ).slice(0, 4);
            const withVehCands = Array.from(
              new Set((it.catalogWithVehicleCandidates || []).filter((u) => u && u.startsWith('https://')))
            ).slice(0, 4);
            return {
              id: `impl-${Date.now()}-${idx}`,
              imageIndex: it.imageIndex ?? idx,
              implementCategory: it.implementCategory || result.implementCategoryHint || '',
              implementName: it.implementName || it.implementCategory || result.implementNameHint || '',
              compatibleVehicleType: it.compatibleVehicleType || result.vehicleTypeHint || 'Tractor',
              ownershipType: it.ownershipType || result.ownershipTypeHint || 'Own',
              count: Math.max(1, Math.min(20, it.defaultCount || 1)),
              notes: it.description || '',
              imageSelectionMode: 'original',
              catalogPhotoKind: 'without_vehicle',
              selectedMediaAssetId: matchedPreview?.mediaAssetId ?? result.mediaAssetId,
              catalogImageUrl: verifiedUrl,
              catalogCandidates: cands,
              catalogWithVehicleCandidates: withVehCands,
            };
          });
          setImplementCards(cards);
        } else {
          const verifiedUrl = result.catalogImageUrl || result.catalogImageCandidates?.[0] || '';
          const cands = Array.from(
            new Set([verifiedUrl, ...(result.catalogImageCandidates || [])].filter((u) => u && u.startsWith('https://')))
          ).slice(0, 4);
          const withVehCands = Array.from(
            new Set((result.catalogWithVehicleCandidates || []).filter((u) => u && u.startsWith('https://')))
          ).slice(0, 4);
          setImplementCards([
            {
              id: `impl-${Date.now()}-0`,
              imageIndex: result.primaryImageIndex ?? 0,
              implementCategory: result.implementCategoryHint || '',
              implementName: result.implementNameHint || result.documentTitle || '',
              compatibleVehicleType: result.vehicleTypeHint || 'Tractor',
              ownershipType: result.ownershipTypeHint || 'Own',
              count: 1,
              notes: result.assetDescriptionHint || '',
              imageSelectionMode: 'original',
              catalogPhotoKind: 'without_vehicle',
              selectedMediaAssetId: result.mediaAssetId,
              catalogImageUrl: verifiedUrl,
              catalogCandidates: cands,
              catalogWithVehicleCandidates: withVehCands,
            },
          ]);
        }
      } else {
        setImplementCards([]);
      }

      setReviewVehicleId(result.matchedVehicleId ? String(result.matchedVehicleId) : '');
      setReviewReading(
        result.readingValue !== null && result.readingValue !== undefined ? String(result.readingValue) : ''
      );
      setReviewNextReading(
        result.nextServiceReading !== null && result.nextServiceReading !== undefined
          ? String(result.nextServiceReading)
          : ''
      );
      setReviewTitle(result.documentTitle || (result.vendorName ? `${result.categoryHint || 'Expense'} - ${result.vendorName}` : 'Bill Expense'));
      setReviewCategoryName(result.categoryHint || 'General');
      setReviewAmount(result.billAmount !== null && result.billAmount !== undefined ? String(result.billAmount) : '');
      setReviewPaymentMode(result.paymentMode || 'Cash');
      setReviewVendorName(result.vendorName || '');
      setReviewBillNumber(result.billNumber || '');
      if (result.billDate) setReviewServiceDate(result.billDate);
      setReviewDriverName(result.driverName || '');
      setReviewLicenseNo(result.licenseNo || '');
      setReviewLicenseExpiry(result.licenseExpiryDate || '');

      // Auto-fill Vehicle / Implement onboarding hints
      setReviewVehicleNumber((result.vehicleHint || meterVehicleHint || '').toUpperCase());
      setReviewPlateColor(result.plateColor || '');
      setReviewVehicleCategory(result.vehicleCategoryHint || result.vehicleTypeHint || '');
      setReviewVehicleType(result.vehicleTypeHint || '');
      setReviewBrandName(result.brandHint || '');
      setReviewModelName(result.modelHint || '');
      setReviewFuelName(result.fuelTypeHint || 'Diesel');
      setReviewTopSpeed(
        result.topSpeedHint !== null && result.topSpeedHint !== undefined ? String(result.topSpeedHint) : ''
      );
      setReviewManufacturingYear(
        result.manufacturingYearHint !== null && result.manufacturingYearHint !== undefined
          ? String(result.manufacturingYearHint)
          : ''
      );
      setReviewSupportsImplements(Boolean(result.supportsImplementsHint));
      setReviewOwnershipType(result.ownershipTypeHint || 'Own');
      setReviewImplementCategory(result.implementCategoryHint || '');
      setReviewImplementName(result.implementNameHint || result.documentTitle || '');
      setReviewCompatibleVehicleType(result.vehicleTypeHint || 'Tractor');

      if (meterKind === 'vehicle' || kindLower === 'vehicle') {
        setReviewTargetAction('create_vehicle');
      } else if (meterKind === 'implement' || kindLower === 'implement') {
        setReviewTargetAction('create_implement');
      } else if (result.meterType === 'expense_bill' || (result.billAmount && result.billAmount > 0 && !result.readingValue)) {
        setReviewTargetAction('create_expense');
      } else if (result.meterType === 'driver_license' || result.licenseNo) {
        setReviewTargetAction('create_user');
      } else {
        setReviewTargetAction('update_vehicle_meter_reading');
      }

      setReviewNotes(
        result.assetDescriptionHint
          ? result.assetDescriptionHint
          : result.billAmount
            ? `Extracted receipt: ${result.vendorName || 'Vendor'}${result.billNumber ? ` (#${result.billNumber})` : ''} amount ₹${result.billAmount}${result.fuelLiters ? ` · ${result.fuelLiters}L` : ''}`
            : ''
      );
      toast.info(
        cleanFiles.length > 1
          ? `Extracted combined details from ${cleanFiles.length} photos. Review before saving.`
          : 'Photo analyzed. Verify details before saving.'
      );
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to analyze uploaded photo(s).'));
    } finally {
      setAnalyzingPhoto(false);
    }
  };

  const handleSelectPhotoFiles = (fileList: FileList | null, append = false) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    const next = append
      ? [...selectedPhotoFiles, ...incoming].slice(0, 3)
      : incoming.slice(0, 3);
    if ((append ? selectedPhotoFiles.length + incoming.length : incoming.length) > 3) {
      toast.info('Maximum 3 photos can be analyzed together. Using the first 3 photos.');
    }
    setSelectedPhotoFiles(next);
    void analyzePhotoFiles(next);
  };

  const handleRemoveSelectedFile = (index: number) => {
    const next = selectedPhotoFiles.filter((_, idx) => idx !== index);
    setSelectedPhotoFiles(next);
    if (next.length === 0) {
      setMeterAnalysis(null);
      setAttachedMediaId(null);
      setSelectedMediaAssetId(null);
      setMeterFileName('');
      setImplementCards([]);
      if (!assetEnrichment) {
        setSelectedCatalogImageUrl('');
      }
    }
  };

  const handleEnrichAssetFromClue = async (fromReviewPanel = false) => {
    const clueText = fromReviewPanel
      ? [reviewBrandName, reviewModelName, reviewVehicleType, reviewFuelName, reviewVehicleNumber, reviewImplementCategory, reviewImplementName, enrichmentClue]
          .filter(Boolean)
          .join(' ')
      : [enrichmentClue, meterVehicleHint, reviewVehicleNumber].filter(Boolean).join(' ');

    if (!clueText.trim()) {
      toast.warning('Please enter a Registration Plate, Brand, Model, or Implement clue first.');
      return;
    }

    setEnrichingAsset(true);
    try {
      const res = await aiService.enrichAssetSpecs({
        assetKind:
          meterKind === 'implement' || reviewTargetAction === 'create_implement'
            ? 'implement'
            : meterKind === 'vehicle' || reviewTargetAction === 'create_vehicle'
              ? 'vehicle'
              : 'auto',
        query: clueText.trim(),
        vehicleNumber: (reviewVehicleNumber || meterVehicleHint || '').trim() || undefined,
        plateColor: reviewPlateColor || undefined,
        brandName: fromReviewPanel ? reviewBrandName.trim() || undefined : undefined,
        modelName: fromReviewPanel ? reviewModelName.trim() || undefined : undefined,
        vehicleCategoryName: fromReviewPanel ? reviewVehicleCategory.trim() || undefined : undefined,
        vehicleTypeName: fromReviewPanel ? reviewVehicleType.trim() || undefined : undefined,
        fuelName: fromReviewPanel && reviewPlateColor !== 'Green' ? reviewFuelName.trim() || undefined : undefined,
        implementCategory: fromReviewPanel ? reviewImplementCategory.trim() || undefined : undefined,
        implementName: fromReviewPanel ? reviewImplementName.trim() || undefined : undefined,
        useMultiAi: true,
      });

      setAssetEnrichment(res);
      const enrichedCatalogUrl = res.catalogImageUrl || res.catalogImageCandidates?.[0] || '';
      if (enrichedCatalogUrl) {
        setSelectedCatalogImageUrl(enrichedCatalogUrl);
        if (!fromReviewPanel || imageSelectionMode === 'catalog' || !meterAnalysis) {
          setImageSelectionMode('catalog');
        }
      }
      if (res.assetKind === 'implement') {
        setReviewTargetAction('create_implement');
        if (res.implementCategory) setReviewImplementCategory((prev) => (fromReviewPanel && prev.trim() ? prev : res.implementCategory!));
        if (res.implementName) setReviewImplementName((prev) => (fromReviewPanel && prev.trim() ? prev : res.implementName!));
        if (res.compatibleVehicleType) setReviewCompatibleVehicleType(res.compatibleVehicleType);
        const cands = Array.from(
          new Set([enrichedCatalogUrl, ...(res.catalogImageCandidates || [])].filter((u) => u && u.startsWith('https://')))
        ).slice(0, 4);
        const withVehCands = Array.from(
          new Set((res.catalogWithVehicleCandidates || []).filter((u) => u && u.startsWith('https://')))
        ).slice(0, 4);
        setImplementCards((prev) => {
          if (fromReviewPanel && prev.length > 0) {
            return prev.map((c, idx) =>
              idx === 0
                ? {
                    ...c,
                    implementCategory: c.implementCategory.trim() || res.implementCategory || '',
                    implementName: c.implementName.trim() || res.implementName || '',
                    catalogImageUrl: enrichedCatalogUrl || c.catalogImageUrl,
                    catalogCandidates: cands.length > 0 ? cands : c.catalogCandidates,
                    catalogWithVehicleCandidates:
                      withVehCands.length > 0 ? withVehCands : c.catalogWithVehicleCandidates,
                  }
                : c
            );
          }
          return [
            {
              id: `impl-${Date.now()}-0`,
              imageIndex: 0,
              implementCategory: res.implementCategory || '',
              implementName: res.implementName || res.implementCategory || '',
              compatibleVehicleType: res.compatibleVehicleType || 'Tractor',
              ownershipType: res.ownershipTypeHint || 'Own',
              count: 1,
              notes: res.description || '',
              imageSelectionMode: enrichedCatalogUrl || withVehCands.length > 0 ? 'catalog' : 'original',
              catalogPhotoKind: enrichedCatalogUrl ? 'without_vehicle' : 'with_vehicle',
              selectedMediaAssetId: meterAnalysis?.mediaAssetId ?? null,
              catalogImageUrl: enrichedCatalogUrl || withVehCands[0] || '',
              catalogCandidates: cands,
              catalogWithVehicleCandidates: withVehCands,
            },
          ];
        });
      } else {
        setReviewTargetAction('create_vehicle');
        if (res.vehicleNumber) setReviewVehicleNumber((prev) => prev.trim() || res.vehicleNumber!);
        if (res.plateColor && !reviewPlateColor) setReviewPlateColor(res.plateColor);
        if (res.vehicleCategoryName) setReviewVehicleCategory((prev) => (fromReviewPanel && prev.trim() ? prev : res.vehicleCategoryName!));
        if (res.vehicleTypeName) setReviewVehicleType((prev) => (fromReviewPanel && prev.trim() ? prev : res.vehicleTypeName!));
        if (res.brandName) setReviewBrandName((prev) => (fromReviewPanel && prev.trim() ? prev : res.brandName!));
        if (res.modelName) setReviewModelName((prev) => (fromReviewPanel && prev.trim() ? prev : res.modelName!));
        if (res.fuelTypeName) setReviewFuelName((prev) => (res.plateColor === 'Green' ? res.fuelTypeName! : fromReviewPanel && prev.trim() && prev !== 'Diesel' ? prev : res.fuelTypeName!));
        if (res.recommendedTopSpeed != null) setReviewTopSpeed((prev) => prev.trim() || String(res.recommendedTopSpeed));
        if (res.manufacturingYearHint != null) setReviewManufacturingYear((prev) => prev.trim() || String(res.manufacturingYearHint));
        if (res.supportsImplements != null) setReviewSupportsImplements(res.supportsImplements);
        if (res.ownershipTypeHint) setReviewOwnershipType(res.ownershipTypeHint);
      }
      if (res.description) setReviewNotes((prev) => prev.trim() || res.description!);

      const providersTxt = (res.contributingProviders || []).join(' + ');
      toast.success(
        `AI enriched details${providersTxt ? ` via ${providersTxt}` : ''}. Review & fill any highlighted fields.`
      );
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to enrich asset specs from AI.'));
    } finally {
      setEnrichingAsset(false);
    }
  };

  const handlePrepareMeterSave = async () => {
    if (reviewTargetAction === 'create_vehicle') {
      if (!reviewVehicleNumber.trim()) {
        toast.warning('Please enter the Vehicle Number (Registration Plate) before creating confirmation.');
        return;
      }
      if (!reviewVehicleType.trim() || !reviewBrandName.trim()) {
        toast.warning('Please fill in Vehicle Type and Brand before creating confirmation.');
        return;
      }
      const parsedReadingVal = reviewReading.trim() ? Number(reviewReading) : undefined;
      if (parsedReadingVal !== undefined && (!Number.isFinite(parsedReadingVal) || parsedReadingVal < 0)) {
        toast.warning('Please enter a valid non-negative meter reading.');
        return;
      }
      const parsedYear = reviewManufacturingYear.trim() ? Number(reviewManufacturingYear) : undefined;
      const parsedSpeed = reviewTopSpeed.trim() ? Number(reviewTopSpeed) : undefined;
      if (parsedSpeed !== undefined && (!Number.isFinite(parsedSpeed) || parsedSpeed < 0 || parsedSpeed > 400)) {
        toast.warning('Please enter a valid top speed (0–400 km/h).');
        return;
      }
      setPreparingMeterSave(true);
      try {
        const proposal = (await aiService.prepareMeterSave({
          conversationId: activeConversationId,
          mediaAssetId: meterAnalysis?.mediaAssetId ?? attachedMediaId,
          selectedMediaAssetId:
            imageSelectionMode === 'original' ? (selectedMediaAssetId ?? meterAnalysis?.mediaAssetId ?? undefined) : undefined,
          imageSelectionMode,
          imageUrl: imageSelectionMode === 'catalog' ? unwrapCatalogImageUrl(selectedCatalogImageUrl) : undefined,
          targetAction: 'create_vehicle',
          vehicleNumber: reviewVehicleNumber.trim().toUpperCase(),
          vehicleCategoryName: reviewVehicleCategory.trim() || undefined,
          vehicleTypeName: reviewVehicleType.trim(),
          brandName: reviewBrandName.trim(),
          modelName: reviewModelName.trim() || undefined,
          fuelName: reviewFuelName.trim() || 'Diesel',
          readingValue: parsedReadingVal,
          topSpeed: parsedSpeed,
          manufacturingYear: parsedYear && Number.isFinite(parsedYear) ? Math.round(parsedYear) : undefined,
          supportsImplements: reviewSupportsImplements,
          ownershipType: reviewOwnershipType || 'Own',
          notes: reviewNotes.trim() || undefined,
        })) as AiActionProposalDto;
        setActiveProposal(proposal);
        setActiveConversationId(proposal.conversationId);
        setLastExecutionResult(null);
        setMeterModalOpen(false);
        toast.success('New Vehicle confirmation card ready. Review details & photo, then confirm.');
        return;
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Unable to prepare new vehicle preview.'));
      } finally {
        setPreparingMeterSave(false);
      }
      return;
    }

    if (reviewTargetAction === 'create_implement') {
      const activeCards: ImplementDraftCard[] =
        implementCards.length > 0
          ? implementCards
          : [
              {
                id: 'single-fallback',
                imageIndex: 0,
                implementCategory: reviewImplementCategory.trim(),
                implementName: reviewImplementName.trim(),
                compatibleVehicleType: reviewCompatibleVehicleType.trim() || 'Tractor',
                ownershipType: reviewOwnershipType || 'Own',
                count: 1,
                notes: reviewNotes.trim(),
                imageSelectionMode,
                catalogPhotoKind: 'without_vehicle',
                selectedMediaAssetId: selectedMediaAssetId ?? meterAnalysis?.mediaAssetId ?? attachedMediaId,
                catalogImageUrl: selectedCatalogImageUrl,
                catalogCandidates: [],
                catalogWithVehicleCandidates: [],
              },
            ];

      const badIdx = activeCards.findIndex((c) => !c.implementCategory.trim() && !c.implementName.trim());
      if (badIdx >= 0) {
        toast.warning(`Implement card #${badIdx + 1}: please enter Implement Category or Name.`);
        return;
      }
      const totalAssets = activeCards.reduce((sum, c) => sum + Math.max(1, Math.min(20, Math.round(c.count || 1))), 0);
      if (totalAssets > 20) {
        toast.warning('Maximum 20 total implement assets can be created at once.');
        return;
      }

      setPreparingMeterSave(true);
      try {
        let proposal: AiActionProposalDto;
        if (activeCards.length === 1) {
          const card = activeCards[0];
          const safeCount = Math.max(1, Math.min(20, Math.round(card.count || 1)));
          proposal = (await aiService.prepareMeterSave({
            conversationId: activeConversationId,
            mediaAssetId: meterAnalysis?.mediaAssetId ?? attachedMediaId,
            selectedMediaAssetId:
              card.imageSelectionMode === 'original'
                ? (card.selectedMediaAssetId ?? meterAnalysis?.mediaAssetId ?? undefined)
                : undefined,
            imageSelectionMode: card.imageSelectionMode,
            imageUrl: card.imageSelectionMode === 'catalog' ? unwrapCatalogImageUrl(card.catalogImageUrl) : undefined,
            targetAction: 'create_implement',
            implementCategory: card.implementCategory.trim() || card.implementName.trim(),
            implementName: card.implementName.trim() || card.implementCategory.trim(),
            compatibleVehicleType: card.compatibleVehicleType.trim() || 'Tractor',
            ownershipType: card.ownershipType || 'Own',
            count: safeCount,
            notes: card.notes.trim() || undefined,
          })) as AiActionProposalDto;
        } else {
          proposal = (await aiService.prepareMeterSave({
            conversationId: activeConversationId,
            targetAction: 'create_implements_batch',
            batchImplements: activeCards.map((card) => ({
              implementCategory: card.implementCategory.trim() || card.implementName.trim(),
              implementName: card.implementName.trim() || card.implementCategory.trim(),
              compatibleVehicleType: card.compatibleVehicleType.trim() || 'Tractor',
              ownershipType: card.ownershipType || 'Own',
              count: Math.max(1, Math.min(20, Math.round(card.count || 1))),
              selectedMediaAssetId:
                card.imageSelectionMode === 'original'
                  ? (card.selectedMediaAssetId ?? meterAnalysis?.mediaAssetId ?? undefined)
                  : undefined,
              imageSelectionMode: card.imageSelectionMode,
              imageUrl: card.imageSelectionMode === 'catalog' ? unwrapCatalogImageUrl(card.catalogImageUrl) : undefined,
              notes: card.notes.trim() || undefined,
            })),
          })) as AiActionProposalDto;
        }
        setActiveProposal(proposal);
        setActiveConversationId(proposal.conversationId);
        setLastExecutionResult(null);
        setMeterModalOpen(false);
        toast.success(
          totalAssets > 1
            ? `Confirmation ready for ${totalAssets} implement assets (unique IMP codes auto-generated).`
            : 'New Implement confirmation card ready. Review details & photo, then confirm.'
        );
        return;
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Unable to prepare implement preview.'));
      } finally {
        setPreparingMeterSave(false);
      }
      return;
    }

    if (reviewTargetAction === 'create_expense') {
      const parsedAmt = Number(reviewAmount);
      if (!reviewTitle.trim() || !Number.isFinite(parsedAmt) || parsedAmt < 0.01) {
        toast.warning('Please verify the expense title and amount (>= 0.01).');
        return;
      }
      setPreparingMeterSave(true);
      try {
        const proposal = (await aiService.prepareMeterSave({
          conversationId: activeConversationId,
          mediaAssetId: meterAnalysis?.mediaAssetId ?? attachedMediaId,
          targetAction: 'create_expense',
          vehicleId: reviewVehicleId ? Number(reviewVehicleId) : undefined,
          title: reviewTitle.trim(),
          categoryName: reviewCategoryName.trim() || undefined,
          amount: parsedAmt,
          expenseDate: reviewServiceDate || undefined,
          paymentMode: reviewPaymentMode || 'Cash',
          vendorName: reviewVendorName.trim() || undefined,
          billNumber: reviewBillNumber.trim() || undefined,
          notes: reviewNotes.trim() || undefined,
        })) as AiActionProposalDto;
        setActiveProposal(proposal);
        setActiveConversationId(proposal.conversationId);
        setLastExecutionResult(null);
        setMeterModalOpen(false);
        toast.success('Expense confirmation card ready. Review, edit if needed, and confirm.');
        return;
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Unable to prepare expense preview.'));
      } finally {
        setPreparingMeterSave(false);
      }
      return;
    }

    if (reviewTargetAction === 'create_user') {
      if (!reviewDriverName.trim() || !reviewPhoneNo.trim()) {
        toast.warning('Please enter the driver name and 10-digit mobile number.');
        return;
      }
      setPreparingMeterSave(true);
      try {
        const proposal = (await aiService.prepareMeterSave({
          conversationId: activeConversationId,
          mediaAssetId: meterAnalysis?.mediaAssetId ?? attachedMediaId,
          targetAction: 'create_user',
          driverName: reviewDriverName.trim(),
          phoneNo: reviewPhoneNo.trim(),
          licenseNo: reviewLicenseNo.trim() || undefined,
          licenseExpiryDate: reviewLicenseExpiry || undefined,
        })) as AiActionProposalDto;
        setActiveProposal(proposal);
        setActiveConversationId(proposal.conversationId);
        setLastExecutionResult(null);
        setMeterModalOpen(false);
        toast.success('Driver onboarding preview ready. Confirm to save.');
        return;
      } catch (err) {
        toast.error(extractErrorMessage(err, 'Unable to prepare driver save preview.'));
      } finally {
        setPreparingMeterSave(false);
      }
      return;
    }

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
    const parsedNextReading = reviewNextReading.trim() ? Number(reviewNextReading) : undefined;
    if (reviewTargetAction === 'create_maintenance_reading' && parsedNextReading !== undefined) {
      if (!Number.isFinite(parsedNextReading) || parsedNextReading < 0) {
        toast.warning('Please enter a valid non-negative next service reading.');
        return;
      }
      if (parsedNextReading < parsedReading) {
        toast.warning('Next service reading must be greater than or equal to service reading.');
        return;
      }
    }

    setPreparingMeterSave(true);
    try {
      const proposal = (await aiService.prepareMeterSave({
        conversationId: activeConversationId,
        mediaAssetId: meterAnalysis?.mediaAssetId ?? attachedMediaId,
        targetAction: reviewTargetAction,
        vehicleId: Number(reviewVehicleId),
        readingValue: parsedReading,
        maintenanceTypeId: reviewMaintenanceTypeId ? Number(reviewMaintenanceTypeId) : undefined,
        serviceDate: reviewServiceDate || undefined,
        nextServiceReading: parsedNextReading,
        notes: reviewNotes.trim() || undefined,
      })) as AiActionProposalDto;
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

  const firstName = (user?.name || 'Operator').split(' ')[0];

  const handleToggleHistory = () => {
    if (compact || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      setMobileHistoryOpen((p) => !p);
    } else {
      setSidebarOpen((p) => !p);
    }
  };

  const historyPanelContent = (
    <>
      <Button size="sm" className="w-full rounded-xl mb-3 shrink-0" onClick={handleNewChat}>
        <MessageSquarePlus className="w-4 h-4" />
        {t('New Chat')}
      </Button>

      <p className="text-[10px] font-bold uppercase tracking-wider text-secondary px-1 mb-2 shrink-0">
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
                    {formatShortDateTime(c.updatedAt || c.createdAt)} · {c.language.toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => void handleDeleteConversation(e, c.conversationId)}
                  aria-label={t('Delete conversation')}
                  className="p-1.5 rounded-lg hover:bg-danger/15 text-secondary hover:text-danger-text opacity-85 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </>
  );

  return (
    <div className={compact ? 'flex flex-col h-full min-h-0 gap-2' : 'space-y-3'}>
      {/* Slim Frosted Gemini-Style Studio Bar */}
      <div className="bg-surface/95 backdrop-blur-md border border-line rounded-2xl px-2.5 sm:px-4 py-2 sm:py-2.5 shadow-card flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          {activeTab === 'chat' && (
            <>
              <button
                type="button"
                onClick={handleToggleHistory}
                aria-label={sidebarOpen ? t('Hide conversations') : t('Show conversations')}
                title={t('Conversations')}
                className="w-8 h-8 rounded-xl border border-line bg-canvas hover:bg-subtle inline-flex items-center justify-center text-secondary hover:text-heading transition-colors shrink-0"
              >
                {(compact ? mobileHistoryOpen : sidebarOpen) ? (
                  <PanelLeftClose className="w-4 h-4" />
                ) : (
                  <PanelLeftOpen className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleNewChat}
                aria-label={t('New Chat')}
                title={t('New Chat')}
                className={`${compact ? 'inline-flex' : 'inline-flex md:hidden'} w-8 h-8 rounded-xl border border-line bg-canvas hover:bg-subtle items-center justify-center text-secondary hover:text-heading transition-colors shrink-0`}
              >
                <MessageSquarePlus className="w-4 h-4" />
              </button>
            </>
          )}

          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full trams-siri-orb flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-heading tracking-tight truncate">
                TRAMS AI
              </h1>
              {!compact && (
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border text-[10px] font-semibold text-accent-text whitespace-nowrap">
                  {t('Siri & Gemini Voice')}
                </span>
              )}
              {compact && screenContext && (
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-accent-soft border border-accent-border text-[10px] font-semibold text-accent-text capitalize whitespace-nowrap">
                  {t(screenContext)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Controls (language & photo upload live in global header and chat composer) */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          {activeTab === 'chat' && isTtsSupported && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((p) => !p);
                }}
                title={autoSpeak ? t('Spoken replies enabled') : t('Spoken replies muted')}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                  autoSpeak
                    ? 'bg-success/10 border-success/30 text-success-text'
                    : 'bg-canvas border-line text-secondary'
                }`}
              >
                {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {!compact && (
                  <span className="hidden md:inline">{autoSpeak ? t('Voice On') : t('Voice Off')}</span>
                )}
              </button>

              {!compact && (
                <select
                  aria-label={t('Assistant Voice')}
                  value={selectedVoiceURI}
                  onChange={(e) => {
                    setSelectedVoiceURI(e.target.value);
                    previewVoice(voiceLang, e.target.value, voicePreset);
                  }}
                  title={t('Change assistant voice')}
                  className="hidden sm:inline-block max-w-[165px] px-2.5 py-1.5 rounded-xl border border-line bg-input-bg text-[11px] font-semibold text-heading focus:outline-none cursor-pointer"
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
              )}
            </>
          )}

          {canViewUsageTab && !compact && (
            <button
              type="button"
              onClick={() => setActiveTab((p) => (p === 'chat' ? 'usage' : 'chat'))}
              title={activeTab === 'usage' ? t('Back to Chat') : t('Usage & Audit')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors ${
                activeTab === 'usage'
                  ? 'bg-accent text-accent-ink border-transparent'
                  : 'bg-canvas border-line text-heading hover:bg-subtle'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {activeTab === 'usage' ? t('Back to Chat') : t('Usage & Audit')}
              </span>
            </button>
          )}

          {compact && onExpandFullScreen && (
            <button
              type="button"
              onClick={onExpandFullScreen}
              aria-label={t('Expand to full screen')}
              title={t('Open full-screen TRAMS AI')}
              className="w-8 h-8 rounded-xl border border-line bg-canvas hover:bg-subtle inline-flex items-center justify-center text-secondary hover:text-heading transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}

          {compact && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label={t('Close')}
              title={t('Close')}
              className="w-8 h-8 rounded-xl border border-line bg-canvas hover:bg-subtle inline-flex items-center justify-center text-secondary hover:text-heading transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {activeTab === 'usage' && canViewUsageTab && !compact ? (
        <AiUsageAndGovernanceTab
          canModerateFeedback={canModerateFeedback}
          canViewAudit={canViewAudit}
          canViewUsage={canViewUsageTab}
        />
      ) : (
        <div
          className={
            compact
              ? 'relative flex flex-1 min-h-0 gap-2 overflow-hidden'
              : 'relative flex gap-3 items-stretch h-[calc(100dvh-180px)] sm:h-[calc(100dvh-152px)] md:h-[calc(100dvh-140px)] min-h-[280px] sm:min-h-[380px]'
          }
        >
          {/* Desktop Collapsible History Drawer */}
          {!compact && sidebarOpen && (
            <aside className="hidden md:flex w-64 shrink-0 flex-col bg-surface border border-line rounded-2xl p-3 shadow-card overflow-hidden">
              {historyPanelContent}
            </aside>
          )}

          {/* Mobile & Compact Drawer Slide-Over History */}
          {mobileHistoryOpen && (
            <div
              className={
                compact
                  ? 'absolute inset-0 z-30 flex rounded-2xl overflow-hidden'
                  : 'fixed inset-0 z-50 md:hidden flex'
              }
              role="dialog"
              aria-modal="true"
              aria-label={t('Recent Conversations')}
            >
              <div
                className={
                  compact
                    ? 'absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]'
                    : 'fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]'
                }
                onClick={() => setMobileHistoryOpen(false)}
              />
              <aside className="relative z-10 w-72 max-w-[85%] h-full flex flex-col bg-surface border-r border-line p-3 shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-line shrink-0">
                  <span className="text-xs font-bold text-heading">{t('Conversations')}</span>
                  <button
                    type="button"
                    onClick={() => setMobileHistoryOpen(false)}
                    aria-label={t('Close')}
                    className="w-7 h-7 rounded-lg border border-line bg-canvas hover:bg-subtle inline-flex items-center justify-center text-secondary hover:text-heading"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {historyPanelContent}
              </aside>
            </div>
          )}

          {/* Main Gemini / Siri Chat Workspace */}
          <section className="flex-1 min-w-0 bg-surface border border-line rounded-2xl shadow-card flex flex-col overflow-hidden relative">
            <div className={`flex-1 overflow-y-auto px-2.5 sm:px-6 ${compact ? 'py-3 sm:py-4' : 'py-4 sm:py-5'}`}>
              <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5">
                {loadingMessages ? (
                  <div className="py-12 text-center space-y-2">
                    <div className="w-7 h-7 mx-auto rounded-full border-2 border-accent border-t-transparent animate-spin" />
                    <p className="text-xs text-secondary">{t('Opening conversation...')}</p>
                  </div>
                ) : messages.length === 0 && activeConversationId !== null ? (
                  (() => {
                    const activeConvo = conversations.find((c) => c.conversationId === activeConversationId);
                    return (
                      <div className="py-8 flex flex-col items-center text-center space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent-text flex items-center justify-center">
                          <MessageSquare className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-heading">
                            {activeConvo?.title || t('Conversation')}
                          </h3>
                          {activeConvo && (
                            <p className="text-[11px] text-secondary">
                              {formatShortDateTime(activeConvo.updatedAt || activeConvo.createdAt)} · {activeConvo.language.toUpperCase()}
                            </p>
                          )}
                        </div>
                        <p className="text-xs text-secondary max-w-sm">
                          {t('No chat messages yet. Type below or upload a photo to continue this conversation.')}
                        </p>
                      </div>
                    );
                  })()
                ) : messages.length === 0 ? (
                  <div
                    className={`${compact ? 'py-3 sm:py-5 space-y-4' : 'py-4 sm:py-8 space-y-5 sm:space-y-6'} flex flex-col items-center text-center`}
                  >
                    {/* Interactive Siri + Gemini Hero Orb */}
                    <div className="relative flex flex-col items-center">
                      <div
                        aria-hidden="true"
                        className="absolute -inset-6 rounded-full bg-gradient-to-tr from-cyan-400/25 via-blue-500/20 to-purple-500/25 blur-2xl pointer-events-none"
                      />
                      <button
                        type="button"
                        onClick={openSiriVoiceStudio}
                        className="relative w-20 h-20 sm:w-28 sm:h-28 rounded-full trams-siri-orb flex items-center justify-center shadow-[0_10px_40px_rgba(8,145,178,0.35)] hover:scale-105 transition-transform focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/50"
                        aria-label={t('Launch Voice Mode')}
                      >
                        <span className="w-[62px] h-[62px] sm:w-[88px] sm:h-[88px] rounded-full bg-surface/95 backdrop-blur-md flex flex-col items-center justify-center gap-0.5 sm:gap-1 border border-line-strong">
                          <Mic className="w-5 h-5 sm:w-7 sm:h-7 text-accent-text" />
                          <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-heading">
                            {t('Voice Live')}
                          </span>
                        </span>
                      </button>
                    </div>

                    <div className="space-y-1.5 max-w-lg px-1">
                      <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-heading">
                        {t('Vanakkam')}, {firstName}!
                      </h2>
                      <p className="text-xs sm:text-sm text-secondary leading-relaxed">
                        {t('Tap the glowing orb for Apple Siri & Gemini-style hands-free voice queries, meter photo checks, and spoken Confirm / Cancel approvals.')}
                      </p>
                    </div>

                    <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-2 sm:gap-2.5 w-full`}>
                      {visibleStarterCards.map((card) => (
                        <div
                          key={card.prompt}
                          className="group text-left rounded-2xl border border-line bg-canvas/70 hover:bg-accent-soft/50 hover:border-accent-border p-3 sm:p-3.5 transition-all flex flex-col justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => void sendMessageText(card.prompt)}
                            className="text-left w-full"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-[11px] font-semibold text-accent-text">{t(card.title)}</span>
                              <span className="px-2 py-0.5 rounded-full bg-surface border border-line text-[10px] font-medium text-secondary shrink-0">
                                {card.badge}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-heading group-hover:text-accent-text">
                              “{card.prompt}”
                            </p>
                          </button>
                          <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-line/60">
                            <button
                              type="button"
                              onClick={() => handleEditPromptText(card.prompt)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface border border-line hover:border-accent text-[10px] font-semibold text-heading"
                            >
                              <Pencil className="w-2.5 h-2.5 text-accent-text" />
                              <span>{t('Edit & Send')}</span>
                            </button>
                          </div>
                        </div>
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
                          className={`max-w-full sm:max-w-[84%] rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] shadow-sm ${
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
                                {msg.savedToLocalAi && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                                    Saved Local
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

                          {msg.injectionWarning && (
                            <div className="mb-2 rounded-xl border border-danger/35 bg-danger/10 px-3 py-2 text-[11px] text-danger-text flex items-center gap-1.5">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              <span>{msg.injectionWarning}</span>
                            </div>
                          )}

                          {isUser ? <div>{msg.content}</div> : <AiMessageContent content={msg.content} />}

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
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-1 px-1 text-[10px] text-secondary">
                          <span>{formatShortDateTime(msg.createdAt)}</span>
                          {isUser && (
                            <button
                              type="button"
                              onClick={() => handleEditPromptText(msg.content)}
                              title={t('Edit and re-send this prompt')}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-line bg-surface hover:bg-subtle hover:border-accent text-[10px] font-medium text-heading transition-colors"
                            >
                              <Pencil className="w-2.5 h-2.5 text-accent-text" />
                              <span>{t('Edit')}</span>
                            </button>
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

                {/* Pending Action Confirmation Card (Orange Preview + Inline Edit + Voice Confirm!) */}
                {activeProposal && (
                  <AiProposalCard
                    proposal={activeProposal}
                    confirmingProposal={confirmingProposal}
                    revisingProposal={revisingProposal}
                    liveVoiceSupported={liveVoiceSupported}
                    isLiveListening={isLiveListening}
                    voiceConfirmArmed={voiceConfirmArmed}
                    liveTranscript={liveTranscript}
                    lookups={{
                      vehicles,
                      vehicleTypes,
                      vehicleCategories,
                      vehicleBrands,
                      fuelTypes,
                      implementationMasters,
                      implementsList,
                      customersList,
                      driversList,
                      maintenanceTypes,
                    }}
                    onToggleInlineVoiceConfirm={handleToggleInlineVoiceConfirm}
                    onReviseProposal={handleReviseProposal}
                    onConfirmProposal={() => void handleConfirmProposal()}
                    onCancelProposal={() => void handleCancelProposal()}
                  />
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
                    <span>{t('Checking authorized TRAMS records...')}</span>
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
            <div className="border-t border-line/70 bg-surface/95 backdrop-blur-md px-2 sm:px-6 py-2 sm:py-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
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

                {editingPromptMode && (
                  <div className="flex items-center justify-between rounded-xl bg-accent-soft/60 border border-accent-border px-3 py-1 text-[11px] text-accent-text">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Pencil className="w-3 h-3" />
                      {t('Editing prompt — change numbers/words and press Send')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPromptMode(false);
                        setInputText('');
                      }}
                      className="hover:text-heading"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {showQuickPrompts && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                    <span className="text-[10px] font-semibold text-secondary shrink-0">{t('Quick Fill')}:</span>
                    {orderedQuickPrompts.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleEditPromptText(item.prompt)}
                        className="shrink-0 px-2.5 py-1 rounded-full border border-line bg-canvas hover:border-accent hover:bg-accent-soft/40 text-[11px] font-medium text-heading transition-colors"
                      >
                        {t(item.label)}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-0.5 sm:gap-2 rounded-full border border-input-border bg-input-bg px-1.5 sm:px-2.5 py-1 sm:py-1.5 shadow-card focus-within:ring-2 focus-within:ring-accent/40 focus-within:border-accent transition-all">
                  <button
                    type="button"
                    onClick={() => setMeterModalOpen(true)}
                    disabled={analyzingPhoto}
                    title={t('Upload 1–3 Vehicle, Implement, Meter, Gauge or Receipt Photos')}
                    className="w-7 h-7 sm:w-9 sm:h-9 rounded-full hover:bg-subtle inline-flex items-center justify-center text-secondary hover:text-heading shrink-0 transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setExcelModalOpen(true)}
                    title={t('Import Data (Excel, CSV, Text, Word, PDF, JSON, or pasted notes)')}
                    className="w-7 h-7 sm:w-9 sm:h-9 rounded-full hover:bg-subtle inline-flex items-center justify-center text-secondary hover:text-heading shrink-0 transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>

                  {dictateSupported && (
                    <button
                      type="button"
                      onClick={toggleDictateMic}
                      title={isDictating ? t('Stop dictation') : t('Dictate text into input box')}
                      className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                        isDictating
                          ? 'bg-danger text-white animate-pulse'
                          : 'hover:bg-subtle text-secondary hover:text-heading'
                      }`}
                    >
                      {isDictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                  )}

                  <input
                    ref={composerInputRef}
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onFocus={() => composerSample.setIsFocused(true)}
                    onBlur={() => composerSample.setIsFocused(false)}
                    onKeyDown={(e) => {
                      composerSample.handleSampleTabKey(e, composerInputRef.current);
                    }}
                    disabled={sending}
                    placeholder={
                      language === 'tanglish'
                        ? `Type simple (e.g. ${composerSampleOptions[0]})...`
                        : `${t('Type or speak normally')} (e.g. ${composerSampleOptions[0]})...`
                    }
                    className="flex-1 min-w-0 bg-transparent px-1.5 sm:px-2 py-1.5 text-base sm:text-sm text-heading placeholder:text-secondary focus:outline-none"
                  />

                  <SampleTryButton
                    visible={composerSample.showButton}
                    isCycle={composerSample.canCycle}
                    samplePreview={composerSample.nextSample}
                    onTry={() => composerSample.fillElement(composerInputRef.current)}
                    className="hidden sm:inline-flex"
                  />

                  <button
                    type="button"
                    onClick={() => setShowQuickPrompts((s) => !s)}
                    title={t('Toggle quick prompt templates')}
                    className={`hidden min-[380px]:inline-flex w-7 h-7 sm:w-8 sm:h-8 rounded-full items-center justify-center shrink-0 transition-colors ${
                      showQuickPrompts ? 'text-accent-text bg-accent-soft/60' : 'text-secondary hover:bg-subtle'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={openSiriVoiceStudio}
                    title={t('Open Siri / Gemini Live Voice Studio')}
                    className="w-7 h-7 sm:w-9 sm:h-9 rounded-full trams-siri-orb inline-flex items-center justify-center shrink-0 shadow-sm hover:scale-105 transition-transform"
                  >
                    <Sparkles className="w-4 h-4 text-white" />
                  </button>

                  <button
                    type="submit"
                    disabled={!inputText.trim() || sending}
                    aria-label={t('Send message')}
                    className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-accent text-accent-ink hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center shrink-0 transition-colors"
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
        onEditTranscript={(txt) => {
          closeSiriVoiceStudio();
          handleEditPromptText(txt);
        }}
        onEditProposalInChat={() => closeSiriVoiceStudio()}
        clarificationOptions={latestAssistantClarifications}
        onSelectClarification={(val) => void sendMessageText(val, { fromVoice: true })}
        voiceError={liveVoiceError || chatError}
      />

      {/* Multi-Photo Vehicle / Implement / Meter & Receipt Modal */}
      <AiMeterPhotoModal
        isOpen={meterModalOpen}
        onClose={() => setMeterModalOpen(false)}
        meterKind={meterKind}
        onChangeMeterKind={setMeterKind}
        meterVehicleHint={meterVehicleHint}
        onChangeVehicleHint={setMeterVehicleHint}
        enrichmentClue={enrichmentClue}
        onChangeEnrichmentClue={setEnrichmentClue}
        enrichingAsset={enrichingAsset}
        onEnrichFromClue={(fromPanel) => void handleEnrichAssetFromClue(fromPanel)}
        assetEnrichment={assetEnrichment}
        analyzingPhoto={analyzingPhoto}
        selectedFiles={selectedPhotoFiles}
        onSelectFiles={handleSelectPhotoFiles}
        onRemoveSelectedFile={handleRemoveSelectedFile}
        onReanalyze={() => void analyzePhotoFiles(selectedPhotoFiles)}
        meterAnalysis={meterAnalysis}
        meterFileName={meterFileName}
        imageSelectionMode={imageSelectionMode}
        onChangeImageSelectionMode={setImageSelectionMode}
        selectedMediaAssetId={selectedMediaAssetId}
        onChangeSelectedMediaAssetId={setSelectedMediaAssetId}
        selectedCatalogImageUrl={selectedCatalogImageUrl}
        onChangeSelectedCatalogImageUrl={setSelectedCatalogImageUrl}
        implementCards={implementCards}
        onChangeImplementCards={setImplementCards}
        onRefreshImplementCardPhotos={async (card) => {
          try {
            const res = await aiService.enrichAssetSpecs({
              assetKind: 'implement',
              query: [card.implementName, card.implementCategory, card.notes?.slice(0, 80)].filter(Boolean).join(' ').trim(),
              implementCategory: card.implementCategory.trim() || undefined,
              implementName: card.implementName.trim() || undefined,
              useMultiAi: false,
            });
            const noVeh = Array.from(
              new Set([res.catalogImageUrl || '', ...(res.catalogImageCandidates || [])].filter((u) => u && u.startsWith('https://')))
            ).slice(0, 4);
            const withVeh = Array.from(
              new Set((res.catalogWithVehicleCandidates || []).filter((u) => u && u.startsWith('https://')))
            ).slice(0, 4);
            setImplementCards((prev) =>
              prev.map((c) => {
                if (c.id !== card.id) return c;
                const activeBucket = c.catalogPhotoKind === 'with_vehicle' ? withVeh : noVeh;
                const fallbackBucket = activeBucket.length > 0 ? activeBucket : noVeh.length > 0 ? noVeh : withVeh;
                return {
                  ...c,
                  catalogCandidates: noVeh,
                  catalogWithVehicleCandidates: withVeh,
                  catalogImageUrl: fallbackBucket[0] || c.catalogImageUrl,
                  catalogPhotoKind: noVeh.length > 0 ? (c.catalogPhotoKind === 'with_vehicle' && withVeh.length > 0 ? 'with_vehicle' : 'without_vehicle') : (withVeh.length > 0 ? 'with_vehicle' : 'without_vehicle'),
                  imageSelectionMode: fallbackBucket.length > 0 ? 'catalog' : c.imageSelectionMode,
                };
              })
            );
            if (noVeh.length === 0 && withVeh.length === 0) {
              toast.info('No verified matching catalog photo found — keeping your uploaded photo.');
            } else {
              toast.success(`Found ${noVeh.length} standalone & ${withVeh.length} with-vehicle photo(s).`);
            }
          } catch (err) {
            toast.error(extractErrorMessage(err, 'Unable to fetch implement photos right now.'));
          }
        }}
        vehicles={vehicles}
        maintenanceTypes={maintenanceTypes}
        vehicleCategories={vehicleCategories}
        vehicleTypes={vehicleTypes}
        vehicleBrands={vehicleBrands}
        fuelTypes={fuelTypes}
        implementationMasters={implementationMasters}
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
        reviewTitle={reviewTitle}
        onChangeTitle={setReviewTitle}
        reviewCategoryName={reviewCategoryName}
        onChangeCategoryName={setReviewCategoryName}
        reviewAmount={reviewAmount}
        onChangeAmount={setReviewAmount}
        reviewPaymentMode={reviewPaymentMode}
        onChangePaymentMode={setReviewPaymentMode}
        reviewVendorName={reviewVendorName}
        onChangeVendorName={setReviewVendorName}
        reviewBillNumber={reviewBillNumber}
        onChangeBillNumber={setReviewBillNumber}
        reviewDriverName={reviewDriverName}
        onChangeDriverName={setReviewDriverName}
        reviewPhoneNo={reviewPhoneNo}
        onChangePhoneNo={setReviewPhoneNo}
        reviewLicenseNo={reviewLicenseNo}
        onChangeLicenseNo={setReviewLicenseNo}
        reviewLicenseExpiry={reviewLicenseExpiry}
        onChangeLicenseExpiry={setReviewLicenseExpiry}
        reviewVehicleNumber={reviewVehicleNumber}
        onChangeVehicleNumber={setReviewVehicleNumber}
        reviewPlateColor={reviewPlateColor}
        onChangePlateColor={setReviewPlateColor}
        reviewVehicleCategory={reviewVehicleCategory}
        onChangeVehicleCategory={setReviewVehicleCategory}
        reviewVehicleType={reviewVehicleType}
        onChangeVehicleType={setReviewVehicleType}
        reviewBrandName={reviewBrandName}
        onChangeBrandName={setReviewBrandName}
        reviewModelName={reviewModelName}
        onChangeModelName={setReviewModelName}
        reviewFuelName={reviewFuelName}
        onChangeFuelName={setReviewFuelName}
        reviewTopSpeed={reviewTopSpeed}
        onChangeTopSpeed={setReviewTopSpeed}
        reviewManufacturingYear={reviewManufacturingYear}
        onChangeManufacturingYear={setReviewManufacturingYear}
        reviewSupportsImplements={reviewSupportsImplements}
        onChangeSupportsImplements={setReviewSupportsImplements}
        reviewOwnershipType={reviewOwnershipType}
        onChangeOwnershipType={setReviewOwnershipType}
        reviewImplementCategory={reviewImplementCategory}
        onChangeImplementCategory={setReviewImplementCategory}
        reviewImplementName={reviewImplementName}
        onChangeImplementName={setReviewImplementName}
        reviewCompatibleVehicleType={reviewCompatibleVehicleType}
        onChangeCompatibleVehicleType={setReviewCompatibleVehicleType}
        reviewNotes={reviewNotes}
        onChangeNotes={setReviewNotes}
        preparingMeterSave={preparingMeterSave}
        onPrepareSave={() => void handlePrepareMeterSave()}
        onAttachToChat={() => {
          if (meterAnalysis) {
            const targetId = selectedMediaAssetId ?? meterAnalysis.mediaAssetId;
            setAttachedMediaId(targetId);
          }
          const summaryTxt =
            reviewTargetAction === 'create_vehicle' || meterAnalysis?.detectedAssetKind === 'vehicle'
              ? `New Vehicle: ${[reviewBrandName, reviewModelName, reviewVehicleType, reviewFuelName, reviewVehicleNumber].filter(Boolean).join(' ')}`
              : reviewTargetAction === 'create_implement' || meterAnalysis?.detectedAssetKind === 'implement'
                ? `New Implement: ${[reviewImplementCategory, reviewImplementName].filter(Boolean).join(' — ')}`
                : meterAnalysis?.meterType === 'expense_bill' || meterAnalysis?.billAmount
                  ? `Expense Bill: ${reviewTitle || meterAnalysis?.documentTitle || 'Receipt'} ₹${reviewAmount || meterAnalysis?.billAmount || ''}${meterAnalysis?.vendorName ? ` (${meterAnalysis.vendorName})` : ''}`
                  : meterAnalysis?.meterType === 'driver_license' || meterAnalysis?.licenseNo
                    ? `Driver License: ${reviewDriverName || meterAnalysis?.driverName || ''} ${reviewLicenseNo || meterAnalysis?.licenseNo || ''}`
                    : `${meterAnalysis?.meterType || 'asset'}: ${reviewReading || meterAnalysis?.readingValue || ''} ${meterAnalysis?.unit || ''}`;
          setInputText((prev) => (prev.trim() ? prev : `Check details & onboard (${summaryTxt})`));
          setMeterModalOpen(false);
        }}
      />
      <AiExcelImportModal
        open={excelModalOpen}
        conversationId={activeConversationId}
        onClose={() => setExcelModalOpen(false)}
        onProposalReady={(proposal) => {
          setActiveProposal(proposal);
          setActiveConversationId(proposal.conversationId);
          setLastExecutionResult(null);
          if (autoSpeak) {
            setVoiceConfirmArmed(true);
            speakProposalAndArmVoice(proposal, true);
          }
        }}
      />
    </div>
  );
};
