import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Copy,
  Fuel,
  Gauge,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Badge, Button, Modal, SampleTextField } from '@/components/ui';
import { useTranslation } from '@/hooks/useTranslation';
import { FUEL_COMBINATION_OPTIONS } from '@/utils/aiAssetEnrichHelper';
import type {
  AiAssetEnrichResponseDto,
  AiMeterAnalyzeResponseDto,
  FuelTypeDto,
  ImplementationMasterDto,
  MaintenanceTypeDto,
  VehicleBrandDto,
  VehicleCategoryDto,
  VehicleDto,
  VehicleTypeDto,
} from '@/types';

const METER_KIND_OPTIONS = [
  { value: 'auto', label: 'Auto Detect' },
  { value: 'vehicle', label: 'New Vehicle' },
  { value: 'implement', label: 'New Implement' },
  { value: 'odometer', label: 'Odometer (KM)' },
  { value: 'hour_meter', label: 'Hour Meter (Hours)' },
  { value: 'fuel_gauge', label: 'Fuel Gauge (%)' },
  { value: 'expense_bill', label: 'Expense / Fuel Bill' },
  { value: 'driver_license', label: 'Driver License' },
] as const;

export type MeterPhotoTargetAction =
  | 'update_vehicle_meter_reading'
  | 'create_maintenance_reading'
  | 'create_expense'
  | 'create_user'
  | 'create_vehicle'
  | 'create_implement';

export interface ImplementDraftCard {
  id: string;
  imageIndex: number;
  implementCategory: string;
  implementName: string;
  compatibleVehicleType: string;
  ownershipType: string;
  count: number;
  notes: string;
  imageSelectionMode: 'catalog' | 'original';
  catalogPhotoKind: 'without_vehicle' | 'with_vehicle';
  selectedMediaAssetId: number | null;
  catalogImageUrl: string;
  catalogCandidates: string[];
  catalogWithVehicleCandidates: string[];
}

interface AiMeterPhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
  meterKind: string;
  onChangeMeterKind: (kind: string) => void;
  meterVehicleHint: string;
  onChangeVehicleHint: (hint: string) => void;
  enrichmentClue: string;
  onChangeEnrichmentClue: (clue: string) => void;
  enrichingAsset: boolean;
  onEnrichFromClue: (fromReviewPanel?: boolean) => void;
  assetEnrichment: AiAssetEnrichResponseDto | null;
  analyzingPhoto: boolean;
  selectedFiles: File[];
  onSelectFiles: (files: FileList | null, append?: boolean) => void;
  onRemoveSelectedFile: (index: number) => void;
  onReanalyze: () => void;
  meterAnalysis: AiMeterAnalyzeResponseDto | null;
  meterFileName: string;
  imageSelectionMode: 'catalog' | 'original';
  onChangeImageSelectionMode: (mode: 'catalog' | 'original') => void;
  selectedMediaAssetId: number | null;
  onChangeSelectedMediaAssetId: (mediaAssetId: number | null) => void;
  selectedCatalogImageUrl: string;
  onChangeSelectedCatalogImageUrl: (url: string) => void;
  implementCards: ImplementDraftCard[];
  onChangeImplementCards: (cards: ImplementDraftCard[]) => void;
  onRefreshImplementCardPhotos?: (card: ImplementDraftCard) => Promise<void>;
  vehicles: VehicleDto[];
  maintenanceTypes: MaintenanceTypeDto[];
  vehicleCategories: VehicleCategoryDto[];
  vehicleTypes: VehicleTypeDto[];
  vehicleBrands: VehicleBrandDto[];
  fuelTypes: FuelTypeDto[];
  implementationMasters: ImplementationMasterDto[];
  reviewTargetAction: MeterPhotoTargetAction;
  onChangeTargetAction: (val: MeterPhotoTargetAction) => void;
  reviewVehicleId: string;
  onChangeVehicleId: (val: string) => void;
  reviewReading: string;
  onChangeReading: (val: string) => void;
  reviewMaintenanceTypeId: string;
  onChangeMaintenanceTypeId: (val: string) => void;
  reviewServiceDate: string;
  onChangeServiceDate: (val: string) => void;
  reviewNextReading: string;
  onChangeNextReading: (val: string) => void;
  reviewTitle: string;
  onChangeTitle: (val: string) => void;
  reviewCategoryName: string;
  onChangeCategoryName: (val: string) => void;
  reviewAmount: string;
  onChangeAmount: (val: string) => void;
  reviewPaymentMode: string;
  onChangePaymentMode: (val: string) => void;
  reviewVendorName: string;
  onChangeVendorName: (val: string) => void;
  reviewBillNumber: string;
  onChangeBillNumber: (val: string) => void;
  reviewDriverName: string;
  onChangeDriverName: (val: string) => void;
  reviewPhoneNo: string;
  onChangePhoneNo: (val: string) => void;
  reviewLicenseNo: string;
  onChangeLicenseNo: (val: string) => void;
  reviewLicenseExpiry: string;
  onChangeLicenseExpiry: (val: string) => void;
  reviewVehicleNumber: string;
  onChangeVehicleNumber: (val: string) => void;
  reviewPlateColor: string;
  onChangePlateColor: (val: string) => void;
  reviewVehicleCategory: string;
  onChangeVehicleCategory: (val: string) => void;
  reviewVehicleType: string;
  onChangeVehicleType: (val: string) => void;
  reviewBrandName: string;
  onChangeBrandName: (val: string) => void;
  reviewModelName: string;
  onChangeModelName: (val: string) => void;
  reviewFuelName: string;
  onChangeFuelName: (val: string) => void;
  reviewTopSpeed: string;
  onChangeTopSpeed: (val: string) => void;
  reviewManufacturingYear: string;
  onChangeManufacturingYear: (val: string) => void;
  reviewSupportsImplements: boolean;
  onChangeSupportsImplements: (val: boolean) => void;
  reviewOwnershipType: string;
  onChangeOwnershipType: (val: string) => void;
  reviewImplementCategory: string;
  onChangeImplementCategory: (val: string) => void;
  reviewImplementName: string;
  onChangeImplementName: (val: string) => void;
  reviewCompatibleVehicleType: string;
  onChangeCompatibleVehicleType: (val: string) => void;
  reviewNotes: string;
  onChangeNotes: (val: string) => void;
  preparingMeterSave: boolean;
  onPrepareSave: () => void;
  onAttachToChat: () => void;
}

export const AiMeterPhotoModal: React.FC<AiMeterPhotoModalProps> = ({
  isOpen,
  onClose,
  meterKind,
  onChangeMeterKind,
  enrichmentClue,
  onChangeEnrichmentClue,
  enrichingAsset,
  onEnrichFromClue,
  assetEnrichment,
  analyzingPhoto,
  selectedFiles,
  onSelectFiles,
  onRemoveSelectedFile,
  onReanalyze,
  meterAnalysis,
  meterFileName,
  imageSelectionMode,
  onChangeImageSelectionMode,
  selectedMediaAssetId,
  onChangeSelectedMediaAssetId,
  selectedCatalogImageUrl,
  onChangeSelectedCatalogImageUrl,
  implementCards,
  onChangeImplementCards,
  onRefreshImplementCardPhotos,
  vehicles,
  maintenanceTypes,
  vehicleCategories,
  vehicleTypes,
  vehicleBrands,
  fuelTypes,
  implementationMasters,
  reviewTargetAction,
  onChangeTargetAction,
  reviewVehicleId,
  onChangeVehicleId,
  reviewReading,
  onChangeReading,
  reviewMaintenanceTypeId,
  onChangeMaintenanceTypeId,
  reviewServiceDate,
  onChangeServiceDate,
  reviewNextReading,
  onChangeNextReading,
  reviewTitle,
  onChangeTitle,
  reviewCategoryName,
  onChangeCategoryName,
  reviewAmount,
  onChangeAmount,
  reviewPaymentMode,
  onChangePaymentMode,
  reviewVendorName,
  onChangeVendorName,
  reviewBillNumber,
  onChangeBillNumber,
  reviewDriverName,
  onChangeDriverName,
  reviewPhoneNo,
  onChangePhoneNo,
  reviewLicenseNo,
  onChangeLicenseNo,
  reviewLicenseExpiry,
  onChangeLicenseExpiry,
  reviewVehicleNumber,
  onChangeVehicleNumber,
  reviewVehicleCategory,
  onChangeVehicleCategory,
  reviewVehicleType,
  onChangeVehicleType,
  reviewBrandName,
  onChangeBrandName,
  reviewModelName,
  onChangeModelName,
  reviewFuelName,
  onChangeFuelName,
  reviewTopSpeed,
  onChangeTopSpeed,
  reviewManufacturingYear,
  onChangeManufacturingYear,
  reviewSupportsImplements,
  onChangeSupportsImplements,
  reviewOwnershipType,
  onChangeOwnershipType,
  reviewImplementCategory,
  onChangeImplementCategory,
  reviewImplementName,
  onChangeImplementName,
  reviewCompatibleVehicleType,
  onChangeCompatibleVehicleType,
  reviewNotes,
  onChangeNotes,
  preparingMeterSave,
  onPrepareSave,
  onAttachToChat,
}) => {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const appendFileRef = useRef<HTMLInputElement | null>(null);
  const [findingCardId, setFindingCardId] = useState<string | null>(null);

  const effectiveImplementCards = useMemo<ImplementDraftCard[]>(() => {
    if (implementCards.length > 0) return implementCards;
    return [
      {
        id: 'impl-default-0',
        imageIndex: meterAnalysis?.primaryImageIndex ?? 0,
        implementCategory: reviewImplementCategory,
        implementName: reviewImplementName,
        compatibleVehicleType: reviewCompatibleVehicleType || 'Tractor',
        ownershipType: reviewOwnershipType || 'Own',
        count: 1,
        notes: reviewNotes,
        imageSelectionMode: imageSelectionMode === 'catalog' && Boolean(selectedCatalogImageUrl) ? 'catalog' : 'original',
        catalogPhotoKind: 'without_vehicle',
        selectedMediaAssetId: selectedMediaAssetId ?? meterAnalysis?.mediaAssetId ?? null,
        catalogImageUrl: selectedCatalogImageUrl,
        catalogCandidates: selectedCatalogImageUrl ? [selectedCatalogImageUrl] : [],
        catalogWithVehicleCandidates: [],
      },
    ];
  }, [
    implementCards,
    meterAnalysis,
    reviewImplementCategory,
    reviewImplementName,
    reviewCompatibleVehicleType,
    reviewOwnershipType,
    reviewNotes,
    imageSelectionMode,
    selectedCatalogImageUrl,
    selectedMediaAssetId,
  ]);

  const totalImplementCount = useMemo(
    () => effectiveImplementCards.reduce((sum, c) => sum + Math.max(1, Math.min(20, Math.round(c.count || 1))), 0),
    [effectiveImplementCards]
  );

  const updateImplementCard = (cardId: string, patch: Partial<ImplementDraftCard>) => {
    const base = effectiveImplementCards;
    const next = base.map((c) => (c.id === cardId ? { ...c, ...patch } : c));
    onChangeImplementCards(next);
    if (next[0]) {
      if (patch.implementCategory !== undefined && next[0].id === cardId) onChangeImplementCategory(patch.implementCategory);
      if (patch.implementName !== undefined && next[0].id === cardId) onChangeImplementName(patch.implementName);
      if (patch.compatibleVehicleType !== undefined && next[0].id === cardId) onChangeCompatibleVehicleType(patch.compatibleVehicleType);
      if (patch.ownershipType !== undefined && next[0].id === cardId) onChangeOwnershipType(patch.ownershipType);
      if (patch.notes !== undefined && next[0].id === cardId) onChangeNotes(patch.notes);
    }
  };

  const addImplementCard = (cloneFrom?: ImplementDraftCard) => {
    const base = effectiveImplementCards;
    if (base.length >= 10) return;
    const fallbackPreview = meterAnalysis?.imagePreviews?.[0];
    const newCard: ImplementDraftCard = cloneFrom
      ? { ...cloneFrom, id: `impl-${Date.now()}-${base.length}`, count: 1 }
      : {
          id: `impl-${Date.now()}-${base.length}`,
          imageIndex: 0,
          implementCategory: '',
          implementName: '',
          compatibleVehicleType: 'Tractor',
          ownershipType: 'Own',
          count: 1,
          notes: '',
          imageSelectionMode: 'original',
          catalogPhotoKind: 'without_vehicle',
          selectedMediaAssetId: fallbackPreview?.mediaAssetId ?? meterAnalysis?.mediaAssetId ?? null,
          catalogImageUrl: '',
          catalogCandidates: [],
          catalogWithVehicleCandidates: [],
        };
    onChangeImplementCards([...base, newCard]);
  };

  const removeImplementCard = (cardId: string) => {
    if (effectiveImplementCards.length <= 1) return;
    onChangeImplementCards(effectiveImplementCards.filter((c) => c.id !== cardId));
  };

  const localPreviews = useMemo(
    () =>
      selectedFiles.map((file, idx) => ({
        index: idx,
        name: file.name,
        url: URL.createObjectURL(file),
      })),
    [selectedFiles]
  );

  useEffect(() => {
    return () => {
      localPreviews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [localPreviews]);

  const uploadedPreviews = meterAnalysis?.imagePreviews ?? [];

  const catalogCandidates = useMemo(() => {
    const freshList = [
      ...(assetEnrichment?.catalogImageCandidates || []),
      assetEnrichment?.catalogImageUrl || '',
    ].map((u) => (u || '').trim()).filter((u) => u.startsWith('https://'));
    const raw = freshList.length > 0
      ? [selectedCatalogImageUrl, ...freshList]
      : [
          selectedCatalogImageUrl,
          ...(meterAnalysis?.catalogImageCandidates || []),
          meterAnalysis?.catalogImageUrl || '',
        ];
    return Array.from(new Set(raw.map((u) => (u || '').trim()).filter((u) => u.startsWith('https://')))).slice(0, 4);
  }, [selectedCatalogImageUrl, assetEnrichment, meterAnalysis]);

  const activeCatalogUrl =
    (selectedCatalogImageUrl && catalogCandidates.includes(selectedCatalogImageUrl) ? selectedCatalogImageUrl : '') ||
    catalogCandidates[0] ||
    '';

  const activeOriginalPreview = useMemo(() => {
    if (uploadedPreviews.length === 0) return null;
    if (imageSelectionMode === 'original' && selectedMediaAssetId) {
      const exact = uploadedPreviews.find((p) => p.mediaAssetId === selectedMediaAssetId);
      if (exact) return exact;
    }
    return uploadedPreviews.find((p) => p.isPrimary) || uploadedPreviews[0];
  }, [uploadedPreviews, imageSelectionMode, selectedMediaAssetId]);

  const hasCatalogPhoto = Boolean(activeCatalogUrl);
  const hasUploadedPhoto = uploadedPreviews.length > 0 || Boolean(meterAnalysis?.originalStorageUrl);
  const effectiveImageMode: 'catalog' | 'original' =
    imageSelectionMode === 'catalog' && hasCatalogPhoto
      ? 'catalog'
      : hasUploadedPhoto
        ? 'original'
        : 'catalog';

  const largePreviewUrl =
    effectiveImageMode === 'catalog'
      ? activeCatalogUrl
      : activeOriginalPreview?.storageUrl || meterAnalysis?.originalStorageUrl || meterAnalysis?.storageUrl || '';

  const showReviewPanel = Boolean(meterAnalysis || assetEnrichment);
  const isAssetOnboardingAction =
    reviewTargetAction === 'create_vehicle' || reviewTargetAction === 'create_implement';

  const effectiveRtoState = assetEnrichment?.rtoState || meterAnalysis?.rtoState;
  const effectiveRtoOffice = assetEnrichment?.rtoOffice || meterAnalysis?.rtoOffice;
  const effectivePower = assetEnrichment?.typicalPowerOrCapacity || meterAnalysis?.typicalPowerOrCapacity;
  const effectiveServiceInt = assetEnrichment?.serviceIntervalHint || meterAnalysis?.serviceIntervalHint;
  const effectiveConfidence = assetEnrichment?.confidence ?? meterAnalysis?.confidence ?? 0;

  const activeMissingPrompts = useMemo(() => {
    if (!showReviewPanel) return [];
    const list: string[] = [];
    if (reviewTargetAction === 'create_vehicle') {
      if (!reviewVehicleNumber.trim()) list.push('Vehicle / Asset Number');
      if (!reviewVehicleType.trim()) list.push('Vehicle Type');
      if (!reviewBrandName.trim()) list.push('Brand');
    } else if (reviewTargetAction === 'create_implement') {
      if (!reviewImplementCategory.trim()) list.push('Implement Category');
      if (!reviewImplementName.trim()) list.push('Implement Name');
    }
    return list;
  }, [
    showReviewPanel,
    reviewTargetAction,
    reviewVehicleNumber,
    reviewVehicleType,
    reviewBrandName,
    reviewImplementCategory,
    reviewImplementName,
  ]);

  const allFuelSuggestions = useMemo(
    () => Array.from(new Set([...FUEL_COMBINATION_OPTIONS, ...fuelTypes.map((f) => f.fuelName)])),
    [fuelTypes]
  );

  const clueSampleOptions = useMemo(() => {
    const dynamicSamples = vehicles
      .slice(0, 2)
      .map((v) => [v.vehicleNumber, v.brandName, v.modelName].filter(Boolean).join(' ').trim())
      .filter(Boolean);
    return Array.from(
      new Set([...dynamicSamples, 'Express 12674 Electric Train', 'AB12CD3456 Cargo EV', 'Heavy Plough Unit'])
    );
  }, [vehicles]);

  const hintPlateSamples = useMemo(() => {
    const firstVeh = vehicles.find((v) => Boolean(v.vehicleNumber))?.vehicleNumber;
    return firstVeh ? [firstVeh, 'Express 12674', 'AB12CD3456'] : ['Express 12674', 'AB12CD3456', 'TRK-104'];
  }, [vehicles]);

  const cleanWarnings = useMemo(() => {
    return (meterAnalysis?.warnings || []).filter((w) => {
      if (!w) return false;
      const low = w.toLowerCase();
      // Never surface raw secondary-provider billing/HTTP/studio fallback noise in UI
      return !low.includes('http 4') && !low.includes('exceeded your current quota') && !low.includes('credit balance') && !low.includes('studio cutout');
    });
  }, [meterAnalysis?.warnings]);

  const highlightTitle = useMemo(() => {
    if (reviewTargetAction === 'create_implement') {
      return [reviewImplementName, reviewImplementCategory].filter(Boolean).join(' · ') || meterAnalysis?.documentTitle || t('Implement Asset');
    }
    if (reviewTargetAction === 'create_vehicle') {
      return (
        [reviewBrandName, reviewModelName].filter(Boolean).join(' ') ||
        reviewVehicleNumber ||
        meterAnalysis?.documentTitle ||
        t('Vehicle Asset')
      );
    }
    return meterAnalysis?.documentTitle || reviewTitle || t('Scanned Document');
  }, [
    reviewTargetAction,
    reviewImplementName,
    reviewImplementCategory,
    reviewBrandName,
    reviewModelName,
    reviewVehicleNumber,
    meterAnalysis?.documentTitle,
    reviewTitle,
    t,
  ]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="AI Smart Scanner"
      subtitle="Upload 1–3 photos or search a plate, brand, or model."
    >
      <div className="space-y-4">
        {/* Single Clean Unified AI Input Bar */}
        <div className="rounded-2xl border border-line bg-elevated/50 p-3 space-y-2.5">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
            <select
              value={meterKind}
              onChange={(e) => onChangeMeterKind(e.target.value)}
              aria-label={t('Scan mode')}
              className="w-full lg:w-44 px-3 py-2 rounded-xl border border-line bg-surface text-xs font-medium text-ink shrink-0"
            >
              {METER_KIND_OPTIONS.map((k) => (
                <option key={k.value} value={k.value}>
                  {t(k.label)}
                </option>
              ))}
            </select>

            <div className="flex-1 min-w-0">
              <SampleTextField
                type="text"
                value={enrichmentClue}
                onChange={(e) => onChangeEnrichmentClue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && enrichmentClue.trim()) {
                    e.preventDefault();
                    onEnrichFromClue(false);
                  }
                }}
                sampleValue={clueSampleOptions}
                placeholder="Plate, brand, model, or implement..."
                className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs text-ink"
              />
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  onSelectFiles(e.target.files, false);
                  e.target.value = '';
                }}
              />
              <input
                ref={appendFileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  onSelectFiles(e.target.files, true);
                  e.target.value = '';
                }}
              />

              <Button
                type="button"
                variant="outline"
                onClick={() => fileRef.current?.click()}
                isLoading={analyzingPhoto}
                className="flex-1 sm:flex-none justify-center"
              >
                <Upload className="w-4 h-4" />
                {analyzingPhoto ? t('Analyzing...') : t('Upload Photos')}
              </Button>

              <Button
                type="button"
                isLoading={enrichingAsset}
                onClick={() => onEnrichFromClue(false)}
                className="flex-1 sm:flex-none justify-center"
              >
                <Sparkles className="w-4 h-4" />
                {t('AI Lookup')}
              </Button>
            </div>
          </div>

          {selectedFiles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/70">
              {localPreviews.map((p, idx) => (
                <div
                  key={`${p.name}-${idx}`}
                  className="relative group w-16 h-12 rounded-lg overflow-hidden border border-line bg-surface shrink-0"
                >
                  <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                  <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/70 text-[9px] font-bold text-white">
                    #{idx + 1}
                  </span>
                  {!analyzingPhoto && (
                    <button
                      type="button"
                      onClick={() => onRemoveSelectedFile(idx)}
                      title={t('Remove photo')}
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-danger"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              ))}
              {selectedFiles.length < 3 && !analyzingPhoto && (
                <button
                  type="button"
                  onClick={() => appendFileRef.current?.click()}
                  className="w-16 h-12 rounded-lg border border-dashed border-line-strong hover:border-accent flex flex-col items-center justify-center text-[10px] text-secondary hover:text-heading transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{t('Add')}</span>
                </button>
              )}
              <div className="ml-auto flex items-center gap-2">
                <span className="text-[11px] text-secondary">
                  {selectedFiles.length}/3 {t('photos')}
                </span>
                {!analyzingPhoto && (
                  <Button size="sm" variant="ghost" onClick={onReanalyze}>
                    <RefreshCw className="w-3.5 h-3.5" />
                    {t('Re-Scan')}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        {!showReviewPanel && !analyzingPhoto && !enrichingAsset && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-2xl border-2 border-dashed border-line-strong hover:border-accent bg-elevated/40 p-8 flex flex-col items-center justify-center text-center gap-2 transition-colors"
          >
            <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent-text flex items-center justify-center">
              <Camera className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-heading">
              {t('Drop 1–3 photos or search above')}
            </p>
            <p className="text-xs text-secondary max-w-sm">
              {t('Reads vehicles, implements, meters, bills, and licenses.')}
            </p>
          </button>
        )}

        {showReviewPanel && (
          <div className="space-y-3 border-t border-line pt-3">
            {meterAnalysis?.injectionDetected && (
              <div className="rounded-xl border border-danger/35 bg-danger/10 p-3 flex items-start gap-2.5 text-xs text-danger-text">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('Suspicious text detected and neutralized')}</p>
                  <p>{t('Image text is treated strictly as data before confirmation.')}</p>
                </div>
              </div>
            )}

            {assetEnrichment?.existingVehicleSummary && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('Already Registered in Fleet')}</p>
                  <p className="mt-0.5">{assetEnrichment.existingVehicleSummary}</p>
                </div>
              </div>
            )}

            {cleanWarnings.length > 0 && (
              <div className="rounded-xl border border-warning/35 bg-warning/10 p-2.5 text-xs text-warning-text space-y-1">
                {cleanWarnings.map((w, idx) => (
                  <p key={idx} className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}

            {reviewTargetAction === 'create_implement' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-heading">
                      {t('Verify Implements & Count')}
                    </h4>
                    <Badge color="blue">
                      {effectiveImplementCards.length} {effectiveImplementCards.length === 1 ? t('card') : t('cards')} · {totalImplementCount}{' '}
                      {totalImplementCount === 1 ? t('asset') : t('assets')}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <select
                      value={reviewTargetAction}
                      onChange={(e) => onChangeTargetAction(e.target.value as MeterPhotoTargetAction)}
                      aria-label={t('Target Action')}
                      className="flex-1 sm:w-56 px-3 py-1.5 rounded-xl border border-line bg-surface text-xs text-ink font-semibold"
                    >
                      <option value="create_vehicle">{t('Onboard New Vehicle')}</option>
                      <option value="create_implement">{t('Onboard New Implement')}</option>
                      <option value="create_expense">{t('Log Expense / Fuel Bill')}</option>
                      <option value="update_vehicle_meter_reading">{t('Update Vehicle Meter')}</option>
                      <option value="create_maintenance_reading">{t('Log Maintenance Service')}</option>
                      <option value="create_user">{t('Add Driver from License')}</option>
                    </select>
                    {effectiveImplementCards.length < 10 && (
                      <Button size="sm" variant="outline" onClick={() => addImplementCard()}>
                        <Plus className="w-3.5 h-3.5" />
                        {t('Add Card')}
                      </Button>
                    )}
                  </div>
                </div>

                <datalist id="ai-impl-masters">
                  {Array.from(
                    new Set([
                      'Rotavator',
                      'Kalappai',
                      'Spring Cultivator',
                      'Trailer',
                      'Disc Harrow',
                      'Leveller',
                      ...implementationMasters.map((m) => m.implementationName),
                    ])
                  ).map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                <datalist id="ai-impl-vtypes">
                  {Array.from(new Set(['Tractor', ...vehicleTypes.map((vt) => vt.typeName)])).map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>

                <div className="space-y-3 max-h-[58vh] sm:max-h-[54vh] overflow-y-auto pr-0.5 sm:pr-1">
                  {effectiveImplementCards.map((card, cardIdx) => {
                    const cardUploadedPreview =
                      uploadedPreviews.find((p) => p.mediaAssetId === card.selectedMediaAssetId) ||
                      uploadedPreviews[card.imageIndex] ||
                      uploadedPreviews[0];
                    const standaloneList = card.catalogCandidates || [];
                    const withVehList = card.catalogWithVehicleCandidates || [];
                    const hasStandalone = standaloneList.length > 0;
                    const hasWithVeh = withVehList.length > 0;
                    const activeBucketKind: 'without_vehicle' | 'with_vehicle' =
                      card.catalogPhotoKind === 'with_vehicle' && hasWithVeh
                        ? 'with_vehicle'
                        : hasStandalone
                          ? 'without_vehicle'
                          : 'with_vehicle';
                    const activeBucket = activeBucketKind === 'with_vehicle' ? withVehList : standaloneList;
                    const hasCardCatalog = activeBucket.length > 0;
                    const hasCardUploaded = Boolean(cardUploadedPreview?.storageUrl);
                    const effectiveCardMode: 'catalog' | 'original' =
                      card.imageSelectionMode === 'catalog' && hasCardCatalog
                        ? 'catalog'
                        : hasCardUploaded
                          ? 'original'
                          : hasCardCatalog
                            ? 'catalog'
                            : 'original';
                    const selectedCatalogSrc =
                      (card.catalogImageUrl && activeBucket.includes(card.catalogImageUrl) ? card.catalogImageUrl : '') ||
                      activeBucket[0] ||
                      '';
                    const cardImgUrl =
                      effectiveCardMode === 'catalog'
                        ? selectedCatalogSrc
                        : cardUploadedPreview?.storageUrl || '';
                    const safeCount = Math.max(1, Math.min(20, Math.round(card.count || 1)));

                    return (
                      <div
                        key={card.id}
                        className="rounded-2xl border border-line bg-surface p-3.5 space-y-3 shadow-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line/70">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-accent text-white text-[11px] font-bold">
                              {cardIdx + 1}
                            </span>
                            <span className="text-xs font-semibold text-heading">
                              {card.implementName.trim() || card.implementCategory.trim() || `${t('Implement')} #${cardIdx + 1}`}
                            </span>
                            {safeCount > 1 && (
                              <Badge color="green">
                                ×{safeCount} · {t('auto IMP codes')}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => addImplementCard(card)}
                              title={t('Duplicate card with count 1')}
                              className="px-2 py-1 rounded-lg border border-line bg-table-subtle hover:bg-subtle text-[11px] font-medium text-heading inline-flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              {t('Duplicate')}
                            </button>
                            {effectiveImplementCards.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeImplementCard(card.id)}
                                title={t('Remove card')}
                                className="p-1.5 rounded-lg border border-danger/30 text-danger-text hover:bg-danger/10"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
                          <div className="md:col-span-4 space-y-2">
                            <div className="relative rounded-xl border border-line bg-slate-50 dark:bg-slate-900/60 overflow-hidden h-36 flex items-center justify-center">
                              {cardImgUrl ? (
                                <img
                                  src={cardImgUrl}
                                  alt={card.implementName || `Implement ${cardIdx + 1}`}
                                  referrerPolicy="no-referrer"
                                  onError={() => {
                                    if (effectiveCardMode === 'catalog') {
                                      const nextCand = activeBucket.find((u) => u !== cardImgUrl);
                                      if (nextCand) {
                                        updateImplementCard(card.id, { catalogImageUrl: nextCand });
                                      } else if (hasCardUploaded) {
                                        updateImplementCard(card.id, { imageSelectionMode: 'original' });
                                      }
                                    }
                                  }}
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <ImageIcon className="w-8 h-8 text-secondary/50" />
                              )}
                              {cardImgUrl && (
                                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-semibold text-white">
                                  {effectiveCardMode === 'catalog'
                                    ? (activeBucketKind === 'with_vehicle' ? t('With Vehicle') : t('No Vehicle'))
                                    : `${t('Uploaded')} #${(cardUploadedPreview?.index ?? card.imageIndex) + 1}`}
                                </span>
                              )}
                              {onRefreshImplementCardPhotos && (
                                <button
                                  type="button"
                                  disabled={findingCardId === card.id}
                                  onClick={() => {
                                    setFindingCardId(card.id);
                                    void onRefreshImplementCardPhotos(card).finally(() => {
                                      setFindingCardId((cur) => (cur === card.id ? null : cur));
                                    });
                                  }}
                                  title={t('Find standalone & with-vehicle photos')}
                                  className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/70 hover:bg-black/85 text-[10px] font-semibold text-white inline-flex items-center gap-1 disabled:opacity-60"
                                >
                                  <RefreshCw className={`w-2.5 h-2.5 ${findingCardId === card.id ? 'animate-spin' : ''}`} />
                                  {findingCardId === card.id ? t('Finding...') : t('Find')}
                                </button>
                              )}
                            </div>

                            {(hasCardUploaded || hasStandalone || hasWithVeh) && (
                              <div className="flex flex-wrap gap-1 p-0.5 rounded-lg border border-line bg-table-subtle">
                                {hasCardUploaded && (
                                  <button
                                    type="button"
                                    onClick={() => updateImplementCard(card.id, { imageSelectionMode: 'original' })}
                                    className={`flex-1 min-w-[60px] px-1.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${
                                      effectiveCardMode === 'original' ? 'bg-accent text-white' : 'text-secondary hover:text-heading'
                                    }`}
                                  >
                                    {t('Uploaded')}
                                  </button>
                                )}
                                {hasStandalone && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateImplementCard(card.id, {
                                        imageSelectionMode: 'catalog',
                                        catalogPhotoKind: 'without_vehicle',
                                        catalogImageUrl: standaloneList[0],
                                      })
                                    }
                                    className={`flex-1 min-w-[66px] px-1.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${
                                      effectiveCardMode === 'catalog' && activeBucketKind === 'without_vehicle'
                                        ? 'bg-accent text-white'
                                        : 'text-secondary hover:text-heading'
                                    }`}
                                  >
                                    {t('No Vehicle')}
                                  </button>
                                )}
                                {hasWithVeh && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateImplementCard(card.id, {
                                        imageSelectionMode: 'catalog',
                                        catalogPhotoKind: 'with_vehicle',
                                        catalogImageUrl: withVehList[0],
                                      })
                                    }
                                    className={`flex-1 min-w-[70px] px-1.5 py-1 rounded-md text-[10px] font-semibold transition-colors ${
                                      effectiveCardMode === 'catalog' && activeBucketKind === 'with_vehicle'
                                        ? 'bg-accent text-white'
                                        : 'text-secondary hover:text-heading'
                                    }`}
                                  >
                                    {t('With Vehicle')}
                                  </button>
                                )}
                              </div>
                            )}

                            {effectiveCardMode === 'catalog' && activeBucket.length > 1 && (
                              <div className="flex flex-wrap gap-1">
                                {activeBucket.map((candUrl, cIdx) => {
                                  const selected = candUrl === selectedCatalogSrc;
                                  return (
                                    <button
                                      key={`${candUrl}-${cIdx}`}
                                      type="button"
                                      onClick={() =>
                                        updateImplementCard(card.id, {
                                          imageSelectionMode: 'catalog',
                                          catalogPhotoKind: activeBucketKind,
                                          catalogImageUrl: candUrl,
                                        })
                                      }
                                      className={`relative w-12 h-9 rounded-md overflow-hidden border-2 bg-white ${
                                        selected ? 'border-accent' : 'border-line'
                                      }`}
                                    >
                                      <img src={candUrl} alt={`Option ${cIdx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {uploadedPreviews.length > 1 && (
                              <div className="flex flex-wrap gap-1">
                                {uploadedPreviews.map((pv) => {
                                  const active =
                                    effectiveCardMode === 'original' &&
                                    (card.selectedMediaAssetId === pv.mediaAssetId ||
                                      (!card.selectedMediaAssetId && pv.index === card.imageIndex));
                                  return (
                                    <button
                                      key={pv.mediaAssetId}
                                      type="button"
                                      onClick={() =>
                                        updateImplementCard(card.id, {
                                          imageSelectionMode: 'original',
                                          imageIndex: pv.index,
                                          selectedMediaAssetId: pv.mediaAssetId,
                                        })
                                      }
                                      className={`relative w-12 h-9 rounded-md overflow-hidden border-2 ${
                                        active ? 'border-accent' : 'border-line'
                                      }`}
                                      title={pv.note || pv.fileName}
                                    >
                                      <img src={pv.storageUrl} alt={pv.fileName} className="w-full h-full object-cover" />
                                      <span className="absolute bottom-0 left-0 px-0.5 bg-black/70 text-[8px] text-white">
                                        #{pv.index + 1}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div>
                              <label className="block font-medium text-secondary mb-1">{t('Implement Category *')}</label>
                              <SampleTextField
                                type="text"
                                list="ai-impl-masters"
                                value={card.implementCategory}
                                onChange={(e) => updateImplementCard(card.id, { implementCategory: e.target.value })}
                                placeholder="e.g. Spring Cultivator, Rotavator"
                                className={`w-full px-3 py-1.5 rounded-xl border bg-surface text-ink font-semibold ${
                                  !card.implementCategory.trim() ? 'border-warning bg-warning/5' : 'border-line'
                                }`}
                              />
                            </div>
                            <div>
                              <label className="block font-medium text-secondary mb-1">{t('Implement Name *')}</label>
                              <SampleTextField
                                type="text"
                                value={card.implementName}
                                onChange={(e) => updateImplementCard(card.id, { implementName: e.target.value })}
                                placeholder="e.g. Spring Cultivator"
                                className={`w-full px-3 py-1.5 rounded-xl border bg-surface text-ink font-semibold ${
                                  !card.implementName.trim() ? 'border-warning bg-warning/5' : 'border-line'
                                }`}
                              />
                            </div>
                            <div>
                              <label className="block font-medium text-secondary mb-1">{t('Compatible Vehicle')}</label>
                              <SampleTextField
                                type="text"
                                list="ai-impl-vtypes"
                                value={card.compatibleVehicleType}
                                onChange={(e) => updateImplementCard(card.id, { compatibleVehicleType: e.target.value })}
                                placeholder="e.g. Tractor"
                                className="w-full px-3 py-1.5 rounded-xl border border-line bg-surface text-ink"
                              />
                            </div>
                            <div>
                              <label className="block font-medium text-secondary mb-1">{t('Ownership Type')}</label>
                              <select
                                value={card.ownershipType}
                                onChange={(e) => updateImplementCard(card.id, { ownershipType: e.target.value })}
                                className="w-full px-3 py-1.5 rounded-xl border border-line bg-surface text-ink"
                              >
                                <option value="Own">Own</option>
                                <option value="Rental">Rental</option>
                                <option value="Lease">Lease</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-medium text-secondary mb-1">
                                {t('Count / Quantity')} <span className="text-[10px] text-accent-text">({t('auto IDs')})</span>
                              </label>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => updateImplementCard(card.id, { count: Math.max(1, safeCount - 1) })}
                                  className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-line bg-table-subtle hover:bg-subtle flex items-center justify-center text-heading shrink-0"
                                  aria-label={t('Decrease count')}
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={20}
                                  value={safeCount}
                                  onChange={(e) => {
                                    const parsed = parseInt(e.target.value, 10);
                                    const nextCnt = Number.isFinite(parsed) ? Math.max(1, Math.min(20, parsed)) : 1;
                                    updateImplementCard(card.id, { count: nextCnt });
                                  }}
                                  className="w-16 h-9 sm:h-8 px-2 text-center rounded-lg border border-line bg-surface text-ink font-bold"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateImplementCard(card.id, { count: Math.min(20, safeCount + 1) })}
                                  className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg border border-line bg-table-subtle hover:bg-subtle flex items-center justify-center text-heading shrink-0"
                                  aria-label={t('Increase count')}
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <div>
                              <label className="block font-medium text-secondary mb-1">{t('Notes')}</label>
                              <input
                                type="text"
                                value={card.notes}
                                onChange={(e) => updateImplementCard(card.id, { notes: e.target.value })}
                                placeholder="Specs / color / remarks"
                                className="w-full px-3 py-1.5 rounded-xl border border-line bg-surface text-ink"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-line/70">
                  <p className="text-[11px] text-secondary">
                    {t('Codes are assigned automatically on save.')}
                  </p>
                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
                    <Button size="sm" variant="outline" className="w-full sm:w-auto justify-center" onClick={onAttachToChat}>
                      {t('Use in Chat')}
                    </Button>
                    <Button size="sm" className="w-full sm:w-auto justify-center" isLoading={preparingMeterSave} onClick={onPrepareSave}>
                      {t('Continue to Confirm')} ({totalImplementCount})
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Left Column: Brand Internet Photo / Uploaded Photo + Clean Highlights */}
              <div className="md:col-span-5 space-y-3">
                {(hasCatalogPhoto || hasUploadedPhoto) && (
                  <div className="space-y-2">
                    {hasCatalogPhoto && hasUploadedPhoto && (
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-line bg-table-subtle">
                        <button
                          type="button"
                          onClick={() => {
                            onChangeImageSelectionMode('catalog');
                            if (activeCatalogUrl) onChangeSelectedCatalogImageUrl(activeCatalogUrl);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                            effectiveImageMode === 'catalog'
                              ? 'bg-accent text-white shadow-sm'
                              : 'text-secondary hover:text-heading'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          {t('Brand Photo')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onChangeImageSelectionMode('original');
                            const origId = activeOriginalPreview?.mediaAssetId ?? meterAnalysis?.mediaAssetId ?? null;
                            onChangeSelectedMediaAssetId(origId);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                            effectiveImageMode === 'original'
                              ? 'bg-accent text-white shadow-sm'
                              : 'text-secondary hover:text-heading'
                          }`}
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          {t('Uploaded Photo')}
                        </button>
                      </div>
                    )}

                    {largePreviewUrl && (
                      <div className="relative rounded-2xl border border-line bg-slate-50 dark:bg-slate-900/60 overflow-hidden flex items-center justify-center min-h-[180px]">
                        <img
                          src={largePreviewUrl}
                          alt={highlightTitle || meterFileName || 'Asset preview'}
                          referrerPolicy="no-referrer"
                          onError={() => {
                            if (effectiveImageMode === 'catalog') {
                              const nextFallback = catalogCandidates.find((u) => u !== largePreviewUrl);
                              if (nextFallback) {
                                onChangeSelectedCatalogImageUrl(nextFallback);
                              } else if (hasUploadedPhoto) {
                                onChangeImageSelectionMode('original');
                              }
                            }
                          }}
                          className="w-full max-h-56 object-contain"
                        />
                        <span className="absolute bottom-2 left-2 px-2.5 py-0.5 rounded-full bg-black/70 text-[10px] font-semibold text-white inline-flex items-center gap-1">
                          {effectiveImageMode === 'catalog' ? (
                            <>
                              <Globe className="w-3 h-3 text-sky-300" />
                              {t('Internet Brand Photo')}
                            </>
                          ) : (
                            <>
                              <ImageIcon className="w-3 h-3" />
                              {t('Uploaded')} #{(activeOriginalPreview?.index ?? 0) + 1}
                            </>
                          )}
                        </span>
                        {isAssetOnboardingAction && (
                          <button
                            type="button"
                            disabled={enrichingAsset}
                            onClick={() => onEnrichFromClue(true)}
                            title={t('Refresh brand/model photo from internet')}
                            className="absolute bottom-2 right-2 px-2 py-1 rounded-full bg-black/70 hover:bg-black/85 text-[10px] font-semibold text-white inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                          >
                            <RefreshCw className={`w-3 h-3 ${enrichingAsset ? 'animate-spin' : ''}`} />
                            {t('Find Brand Photo')}
                          </button>
                        )}
                      </div>
                    )}

                    {effectiveImageMode === 'catalog' && catalogCandidates.length > 1 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-medium text-secondary">{t('Select brand photo:')}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {catalogCandidates.map((candUrl, idx) => {
                            const isSelected = candUrl === activeCatalogUrl;
                            return (
                              <button
                                key={`${candUrl}-${idx}`}
                                type="button"
                                onClick={() => {
                                  onChangeImageSelectionMode('catalog');
                                  onChangeSelectedCatalogImageUrl(candUrl);
                                }}
                                className={`relative w-16 h-12 rounded-lg overflow-hidden border-2 bg-surface transition-all ${
                                  isSelected
                                    ? 'border-accent ring-2 ring-accent/30'
                                    : 'border-line hover:border-line-strong'
                                }`}
                              >
                                <img src={candUrl} alt={`Brand option ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                                {isSelected && (
                                  <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-accent text-white flex items-center justify-center">
                                    <Check className="w-2.5 h-2.5" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {effectiveImageMode === 'original' && uploadedPreviews.length > 1 && meterAnalysis && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-medium text-secondary">{t('Uploaded photos:')}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {uploadedPreviews.map((pv) => {
                            const isSelected =
                              selectedMediaAssetId === pv.mediaAssetId ||
                              (!selectedMediaAssetId && pv.isPrimary);
                            return (
                              <button
                                key={pv.mediaAssetId}
                                type="button"
                                onClick={() => {
                                  onChangeImageSelectionMode('original');
                                  onChangeSelectedMediaAssetId(pv.mediaAssetId);
                                }}
                                className={`relative w-16 h-12 rounded-lg overflow-hidden border-2 transition-all ${
                                  isSelected
                                    ? 'border-accent ring-2 ring-accent/30'
                                    : 'border-line hover:border-line-strong'
                                }`}
                                title={pv.note || pv.fileName}
                              >
                                <img src={pv.storageUrl} alt={pv.fileName} className="w-full h-full object-cover" />
                                <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/70 text-[9px] font-bold text-white">
                                  #{pv.index + 1}
                                </span>
                                {isSelected && (
                                  <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-accent text-white flex items-center justify-center">
                                    <Check className="w-2.5 h-2.5" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {isAssetOnboardingAction && !hasCatalogPhoto && !hasUploadedPhoto && (
                  <div className="rounded-2xl border border-dashed border-line-strong bg-elevated/40 p-5 text-center space-y-2">
                    <Globe className="w-7 h-7 text-accent-text mx-auto" />
                    <p className="text-xs font-semibold text-heading">{t('No Brand Photo Found Yet')}</p>
                    <p className="text-[11px] text-secondary">
                      {t('Fill Brand & Model on the right, then search for an internet brand photo or upload your own.')}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={enrichingAsset}
                      onClick={() => onEnrichFromClue(true)}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {t('Find Brand Photo')}
                    </Button>
                  </div>
                )}

                {/* Concise Key Highlights Card */}
                <div className="rounded-2xl border border-line bg-table-subtle/40 p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-heading truncate flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-accent-text shrink-0" />
                      <span className="truncate">{highlightTitle}</span>
                    </span>
                    {effectiveConfidence > 0 && (
                      <Badge color={effectiveConfidence >= 0.7 ? 'green' : 'amber'}>
                        {Math.round(effectiveConfidence * 100)}%
                      </Badge>
                    )}
                  </div>

                  {(effectiveRtoOffice || effectiveRtoState) && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-secondary inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-accent-text" />
                        {t('RTO Region')}
                      </span>
                      <span className="font-medium text-heading text-right">
                        {[effectiveRtoOffice, effectiveRtoState].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  )}

                  {effectivePower && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-secondary inline-flex items-center gap-1">
                        <Fuel className="w-3 h-3 text-accent-text" />
                        {t('Power / Spec')}
                      </span>
                      <span className="font-medium text-heading text-right">{effectivePower}</span>
                    </div>
                  )}

                  {effectiveServiceInt && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-secondary">{t('Service Interval')}</span>
                      <span className="font-medium text-heading">{effectiveServiceInt}</span>
                    </div>
                  )}

                  {meterAnalysis?.readingValue !== null && meterAnalysis?.readingValue !== undefined && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-secondary">{t('Detected Reading')}</span>
                      <span className="font-bold text-heading">
                        {meterAnalysis.readingValue} {meterAnalysis.unit || ''}
                      </span>
                    </div>
                  )}

                  {meterAnalysis?.billAmount !== null && meterAnalysis?.billAmount !== undefined && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-secondary">{t('Bill Total')}</span>
                      <span className="font-bold text-heading">
                        ₹{meterAnalysis.billAmount}
                        {meterAnalysis.vendorName ? ` · ${meterAnalysis.vendorName}` : ''}
                      </span>
                    </div>
                  )}

                  {meterAnalysis?.licenseNo && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-secondary">{t('License No.')}</span>
                      <span className="font-mono font-semibold text-heading">{meterAnalysis.licenseNo}</span>
                    </div>
                  )}

                  {assetEnrichment?.knowledgeSummary && (
                    <p className="pt-1.5 border-t border-line/70 text-[11px] text-secondary leading-relaxed line-clamp-3">
                      {assetEnrichment.knowledgeSummary}
                    </p>
                  )}

                  {activeMissingPrompts.length > 0 && (
                    <div className="pt-1.5 border-t border-line/70 flex flex-wrap items-center gap-1">
                      <span className="text-[11px] font-medium text-warning-text mr-1">{t('Missing')}:</span>
                      {activeMissingPrompts.map((m) => (
                        <Badge key={m} color="amber">
                          {t(m)}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Clean Editable Form */}
              <div className="md:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-heading">
                    {t('Verify Details & Save')}
                  </h4>
                  <select
                    value={reviewTargetAction}
                    onChange={(e) => onChangeTargetAction(e.target.value as MeterPhotoTargetAction)}
                    aria-label={t('Target Action')}
                    className="w-full sm:w-64 px-3 py-1.5 rounded-xl border border-line bg-surface text-xs text-ink font-semibold"
                  >
                    <option value="create_vehicle">{t('Onboard New Vehicle')}</option>
                    <option value="create_implement">{t('Onboard New Implement')}</option>
                    <option value="create_expense">{t('Log Expense / Fuel Bill')}</option>
                    <option value="update_vehicle_meter_reading">{t('Update Vehicle Meter')}</option>
                    <option value="create_maintenance_reading">{t('Log Maintenance Service')}</option>
                    <option value="create_user">{t('Add Driver from License')}</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {(reviewTargetAction === 'create_expense' ||
                    reviewTargetAction === 'update_vehicle_meter_reading' ||
                    reviewTargetAction === 'create_maintenance_reading') && (
                    <div>
                      <label className="block font-medium text-secondary mb-1">
                        {reviewTargetAction === 'create_expense' ? t('Vehicle (Optional)') : t('Vehicle')}
                      </label>
                      <select
                        value={reviewVehicleId}
                        onChange={(e) => onChangeVehicleId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                      >
                        <option value="">{t('-- Select vehicle --')}</option>
                        {vehicles.map((v) => (
                          <option key={v.vehicleId} value={v.vehicleId}>
                            {v.modelName ? `${v.vehicleNumber} (${v.modelName})` : v.vehicleNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {reviewTargetAction === 'create_vehicle' && (
                    <>
                      <div>
                        <label className="block font-medium text-secondary mb-1">
                          {t('Vehicle / Asset Number *')}
                        </label>
                        <SampleTextField
                          type="text"
                          value={reviewVehicleNumber}
                          onChange={(e) => onChangeVehicleNumber(e.target.value.toUpperCase())}
                          sampleValue={hintPlateSamples}
                          placeholder="e.g. AB12CD3456 or Express 12674"
                          className={`w-full px-3 py-2 rounded-xl border bg-surface text-ink font-mono font-bold uppercase ${
                            !reviewVehicleNumber.trim()
                              ? 'border-warning bg-warning/5 ring-1 ring-warning/30'
                              : 'border-line'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Ownership Type')}</label>
                        <select
                          value={reviewOwnershipType}
                          onChange={(e) => onChangeOwnershipType(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        >
                          <option value="Own">Own</option>
                          <option value="Rental">Rental</option>
                          <option value="Lease">Lease</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Category')}</label>
                        <SampleTextField
                          type="text"
                          list="ai-veh-categories"
                          value={reviewVehicleCategory}
                          onChange={(e) => onChangeVehicleCategory(e.target.value)}
                          placeholder="e.g. Tractor, Commercial, Rail / Train"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                        <datalist id="ai-veh-categories">
                          {Array.from(new Set(vehicleCategories.map((c) => c.categoryName))).map((name) => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Vehicle Type *')}</label>
                        <SampleTextField
                          type="text"
                          list="ai-veh-types"
                          value={reviewVehicleType}
                          onChange={(e) => onChangeVehicleType(e.target.value)}
                          placeholder="e.g. Tractor, Lorry, Train, SUV"
                          className={`w-full px-3 py-2 rounded-xl border bg-surface text-ink font-semibold ${
                            !reviewVehicleType.trim() ? 'border-warning bg-warning/5' : 'border-line'
                          }`}
                        />
                        <datalist id="ai-veh-types">
                          {Array.from(new Set(vehicleTypes.map((vt) => vt.typeName))).map((name) => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Brand *')}</label>
                        <SampleTextField
                          type="text"
                          list="ai-veh-brands"
                          value={reviewBrandName}
                          onChange={(e) => onChangeBrandName(e.target.value)}
                          placeholder="e.g. Rail Transport, Atlas Motors"
                          className={`w-full px-3 py-2 rounded-xl border bg-surface text-ink font-semibold ${
                            !reviewBrandName.trim() ? 'border-warning bg-warning/5' : 'border-line'
                          }`}
                        />
                        <datalist id="ai-veh-brands">
                          {Array.from(new Set(vehicleBrands.map((b) => b.brandName))).map((name) => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Model Name')}</label>
                        <SampleTextField
                          type="text"
                          value={reviewModelName}
                          onChange={(e) => onChangeModelName(e.target.value)}
                          placeholder="e.g. Express 12674, Model X200"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="block font-medium text-secondary">{t('Fuel Type')}</label>
                        <SampleTextField
                          type="text"
                          list="ai-fuel-types"
                          value={reviewFuelName}
                          onChange={(e) => onChangeFuelName(e.target.value)}
                          placeholder="e.g. Electric, Diesel, Petrol, CNG, Petrol + CNG"
                          className={`w-full px-3 py-2 rounded-xl border bg-surface text-ink font-semibold ${
                            !reviewFuelName.trim() ? 'border-warning bg-warning/5' : 'border-line'
                          }`}
                        />
                        <datalist id="ai-fuel-types">
                          {allFuelSuggestions.map((name) => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>
                        <div className="flex flex-wrap gap-1">
                          {FUEL_COMBINATION_OPTIONS.map((fOpt) => (
                            <button
                              key={fOpt}
                              type="button"
                              onClick={() => onChangeFuelName(fOpt)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                                reviewFuelName.trim().toLowerCase() === fOpt.toLowerCase()
                                  ? 'border-accent bg-accent text-white'
                                  : 'border-line bg-table-subtle text-secondary hover:text-heading'
                              }`}
                            >
                              {fOpt}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">
                          {t('Current Reading (KM / Hrs)')}
                        </label>
                        <SampleTextField
                          type="number"
                          step="0.01"
                          value={reviewReading}
                          onChange={(e) => onChangeReading(e.target.value)}
                          placeholder="e.g. 1250"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Top Speed (km/h)')}</label>
                        <SampleTextField
                          type="number"
                          step="0.1"
                          min="1"
                          max="400"
                          value={reviewTopSpeed}
                          onChange={(e) => onChangeTopSpeed(e.target.value)}
                          placeholder="e.g. 80"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Manufacturing Year')}</label>
                        <input
                          type="number"
                          min="1970"
                          max="2035"
                          value={reviewManufacturingYear}
                          onChange={(e) => onChangeManufacturingYear(e.target.value)}
                          placeholder="e.g. 2024"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div className="flex items-end">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none px-3 py-2 rounded-xl border border-line bg-table-subtle/60 w-full">
                          <input
                            type="checkbox"
                            checked={reviewSupportsImplements}
                            onChange={(e) => onChangeSupportsImplements(e.target.checked)}
                            className="rounded border-line-strong text-accent focus:ring-accent"
                          />
                          <span className="font-medium text-ink">{t('Supports Implements')}</span>
                        </label>
                      </div>
                    </>
                  )}

                  {reviewTargetAction === 'create_expense' && (
                    <>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Expense Title')}</label>
                        <SampleTextField
                          type="text"
                          value={reviewTitle}
                          onChange={(e) => onChangeTitle(e.target.value)}
                          placeholder="Fuel Fill / Spare / Toll"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Amount (INR)')}</label>
                        <SampleTextField
                          type="number"
                          step="0.01"
                          value={reviewAmount}
                          onChange={(e) => onChangeAmount(e.target.value)}
                          placeholder="e.g. 2500"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Category')}</label>
                        <SampleTextField
                          type="text"
                          value={reviewCategoryName}
                          onChange={(e) => onChangeCategoryName(e.target.value)}
                          placeholder="Fuel / Maintenance / Toll"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Payment Mode')}</label>
                        <select
                          value={reviewPaymentMode}
                          onChange={(e) => onChangePaymentMode(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        >
                          {['Cash', 'UPI', 'Card', 'Bank Transfer', 'FASTag', 'Cheque'].map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Bill Date')}</label>
                        <input
                          type="date"
                          value={reviewServiceDate}
                          onChange={(e) => onChangeServiceDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Vendor Name')}</label>
                        <input
                          type="text"
                          value={reviewVendorName}
                          onChange={(e) => onChangeVendorName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Bill / Invoice No.')}</label>
                        <input
                          type="text"
                          value={reviewBillNumber}
                          onChange={(e) => onChangeBillNumber(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                    </>
                  )}

                  {(reviewTargetAction === 'update_vehicle_meter_reading' ||
                    reviewTargetAction === 'create_maintenance_reading') && (
                    <div>
                      <label className="block font-medium text-secondary mb-1">
                        {t('Verified Reading')} ({meterAnalysis?.unit || 'km / hrs'})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={reviewReading}
                        onChange={(e) => onChangeReading(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                      />
                    </div>
                  )}

                  {reviewTargetAction === 'create_maintenance_reading' && (
                    <>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Maintenance Type')}</label>
                        <select
                          value={reviewMaintenanceTypeId}
                          onChange={(e) => onChangeMaintenanceTypeId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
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
                          onChange={(e) => onChangeServiceDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">
                          {t('Next Service Reading (Optional)')}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={reviewNextReading}
                          onChange={(e) => onChangeNextReading(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                    </>
                  )}

                  {reviewTargetAction === 'create_user' && (
                    <>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Driver Name')}</label>
                        <input
                          type="text"
                          value={reviewDriverName}
                          onChange={(e) => onChangeDriverName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Mobile Number')}</label>
                        <input
                          type="text"
                          value={reviewPhoneNo}
                          onChange={(e) => onChangePhoneNo(e.target.value)}
                          placeholder="10-digit mobile"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('License No.')}</label>
                        <input
                          type="text"
                          value={reviewLicenseNo}
                          onChange={(e) => onChangeLicenseNo(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('License Expiry')}</label>
                        <input
                          type="date"
                          value={reviewLicenseExpiry}
                          onChange={(e) => onChangeLicenseExpiry(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                    </>
                  )}

                  <div className="sm:col-span-2">
                    <label className="block font-medium text-secondary mb-1">{t('Notes')}</label>
                    <input
                      type="text"
                      value={reviewNotes}
                      onChange={(e) => onChangeNotes(e.target.value)}
                      placeholder="Verified specs / description"
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                    />
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 pt-3 border-t border-line/70">
                  <Button size="sm" variant="outline" className="w-full sm:w-auto justify-center" onClick={onAttachToChat}>
                    {t('Use in Chat')}
                  </Button>
                  <Button size="sm" className="w-full sm:w-auto justify-center" isLoading={preparingMeterSave} onClick={onPrepareSave}>
                    {t('Continue to Confirm')}
                  </Button>
                </div>
              </div>
            </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
