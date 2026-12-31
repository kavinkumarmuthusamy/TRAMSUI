import React, { useEffect, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Cpu,
  Fuel,
  Gauge,
  Image as ImageIcon,
  ImagePlus,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { Badge, Button, Modal } from '@/components/ui';
import { useTranslation } from '@/hooks/useTranslation';
import {
  FUEL_COMBINATION_OPTIONS,
  PLATE_COLOR_OPTIONS,
} from '@/utils/aiAssetEnrichHelper';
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
  { value: 'auto', label: 'Auto Detect (Vehicle / Implement / Meter / Bill)' },
  { value: 'vehicle', label: 'New Vehicle (1–3 Photos Auto-Fill + Cutout)' },
  { value: 'implement', label: 'New Implement (1–3 Photos Auto-Fill + Cutout)' },
  { value: 'odometer', label: 'Odometer (KM)' },
  { value: 'hour_meter', label: 'Hour Meter (Hours)' },
  { value: 'fuel_gauge', label: 'Fuel Gauge (%)' },
  { value: 'expense_bill', label: 'Expense Bill / Diesel Slip' },
  { value: 'driver_license', label: 'Driver License / ID' },
] as const;

export type MeterPhotoTargetAction =
  | 'update_vehicle_meter_reading'
  | 'create_maintenance_reading'
  | 'create_expense'
  | 'create_user'
  | 'create_vehicle'
  | 'create_implement';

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
  imageSelectionMode: 'studio' | 'original';
  onChangeImageSelectionMode: (mode: 'studio' | 'original') => void;
  selectedMediaAssetId: number | null;
  onChangeSelectedMediaAssetId: (mediaAssetId: number | null) => void;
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
  meterVehicleHint,
  onChangeVehicleHint,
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
  reviewPlateColor,
  onChangePlateColor,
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

  const hasStudioCutout = Boolean(meterAnalysis?.studioStorageUrl);
  const uploadedPreviews = meterAnalysis?.imagePreviews ?? [];
  const activeOriginalPreview = useMemo(() => {
    if (uploadedPreviews.length === 0) return null;
    if (imageSelectionMode === 'original' && selectedMediaAssetId) {
      const exact = uploadedPreviews.find((p) => p.mediaAssetId === selectedMediaAssetId);
      if (exact) return exact;
    }
    return uploadedPreviews.find((p) => p.isPrimary) || uploadedPreviews[0];
  }, [uploadedPreviews, imageSelectionMode, selectedMediaAssetId]);

  const largePreviewUrl =
    imageSelectionMode === 'studio' && meterAnalysis?.studioStorageUrl
      ? meterAnalysis.studioStorageUrl
      : activeOriginalPreview?.storageUrl || meterAnalysis?.originalStorageUrl || meterAnalysis?.storageUrl || '';

  const showReviewPanel = Boolean(meterAnalysis || assetEnrichment);

  const effectiveRtoState = assetEnrichment?.rtoState || meterAnalysis?.rtoState;
  const effectiveRtoOffice = assetEnrichment?.rtoOffice || meterAnalysis?.rtoOffice;
  const effectiveSeries = assetEnrichment?.plateSeriesType || meterAnalysis?.plateSeriesType;
  const effectivePower = assetEnrichment?.typicalPowerOrCapacity || meterAnalysis?.typicalPowerOrCapacity;
  const effectiveServiceInt = assetEnrichment?.serviceIntervalHint || meterAnalysis?.serviceIntervalHint;
  const effectiveProviders = Array.from(
    new Set([...(assetEnrichment?.contributingProviders || []), ...(meterAnalysis?.contributingProviders || [])])
  );
  const effectiveFuelSignals = Array.from(
    new Set([...(assetEnrichment?.fuelSignals || []), ...(meterAnalysis?.fuelSignals || [])])
  );

  const activeMissingPrompts = useMemo(() => {
    if (!showReviewPanel) return [];
    const baseList = assetEnrichment?.missingFields ?? meterAnalysis?.missingFields ?? [];
    const list: string[] = [...baseList];
    const addIfMissing = (cond: boolean, label: string) => {
      if (cond && !list.some((x) => x.toLowerCase().includes(label.toLowerCase()))) {
        list.push(label);
      }
    };
    const removeIfFilled = (filled: boolean, keyword: string) => {
      if (!filled) return;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i].toLowerCase().includes(keyword.toLowerCase())) {
          list.splice(i, 1);
        }
      }
    };

    if (reviewTargetAction === 'create_vehicle') {
      removeIfFilled(Boolean(reviewVehicleNumber.trim()), 'vehicle number');
      removeIfFilled(Boolean(reviewVehicleCategory.trim()), 'category');
      removeIfFilled(Boolean(reviewVehicleType.trim()), 'vehicle type');
      removeIfFilled(Boolean(reviewBrandName.trim()), 'brand');
      removeIfFilled(Boolean(reviewModelName.trim()), 'model');
      removeIfFilled(Boolean(reviewFuelName.trim()), 'fuel');
      addIfMissing(!reviewVehicleNumber.trim(), 'Vehicle Number (Registration Plate)');
      addIfMissing(!reviewVehicleType.trim(), 'Vehicle Type');
      addIfMissing(!reviewBrandName.trim(), 'Brand');
    } else if (reviewTargetAction === 'create_implement') {
      removeIfFilled(Boolean(reviewImplementCategory.trim()), 'category');
      removeIfFilled(Boolean(reviewImplementName.trim()), 'name');
      addIfMissing(!reviewImplementCategory.trim(), 'Implement Category / Master');
      addIfMissing(!reviewImplementName.trim(), 'Implement Name');
    }
    return list;
  }, [
    showReviewPanel,
    assetEnrichment,
    meterAnalysis,
    reviewTargetAction,
    reviewVehicleNumber,
    reviewVehicleCategory,
    reviewVehicleType,
    reviewBrandName,
    reviewModelName,
    reviewFuelName,
    reviewImplementCategory,
    reviewImplementName,
  ]);

  const isAssetOnboardingAction =
    reviewTargetAction === 'create_vehicle' || reviewTargetAction === 'create_implement';

  const allFuelSuggestions = useMemo(
    () =>
      Array.from(
        new Set([...FUEL_COMBINATION_OPTIONS, ...fuelTypes.map((f) => f.fuelName)])
      ),
    [fuelTypes]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="AI Multi-Photo Asset Onboarding, 3rd-Party Spec Lookup & Meter Reader"
      subtitle="Upload 1–3 photos OR type any Plate / Brand / Model clue. AI decodes Indian RTOs, confirms EV / Diesel / Petrol / CNG / Combined fuels across configured 3rd-party AIs, removes backgrounds cleanly, and highlights missing details before saving."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1">{t('Photo / Onboarding Mode')}</label>
            <select
              value={meterKind}
              onChange={(e) => onChangeMeterKind(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs text-ink"
            >
              {METER_KIND_OPTIONS.map((k) => (
                <option key={k.value} value={k.value}>
                  {t(k.label)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-1">
              {t('Vehicle Registration Hint (Optional)')}
            </label>
            <input
              type="text"
              value={meterVehicleHint}
              onChange={(e) => onChangeVehicleHint(e.target.value)}
              placeholder="e.g. TN36AT4609"
              className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs text-ink uppercase font-mono"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-1 flex items-center gap-2">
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
              className="flex-1"
              onClick={() => fileRef.current?.click()}
              isLoading={analyzingPhoto}
            >
              <Upload className="w-4 h-4" />
              {analyzingPhoto ? t('Analyzing Photos...') : t('Select 1–3 Photos')}
            </Button>
            {selectedFiles.length > 0 && selectedFiles.length < 3 && !analyzingPhoto && (
              <Button
                type="button"
                variant="outline"
                title={t('Add another angle / plate / meter photo (max 3)')}
                onClick={() => appendFileRef.current?.click()}
              >
                <ImagePlus className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Single-Input Progressive Enrichment Strip (Works even without uploading a photo first!) */}
        <div className="rounded-xl border border-accent/25 bg-accent-soft/20 p-3 flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
          <div className="flex-1">
            <label className="block text-[11px] font-semibold text-heading mb-1 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-accent-text" />
              {t('Quick 1-Clue AI Collector (Plate, Plate Color, Brand, Model, Fuel, or Implement)')}
            </label>
            <input
              type="text"
              value={enrichmentClue}
              onChange={(e) => onChangeEnrichmentClue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && enrichmentClue.trim()) {
                  e.preventDefault();
                  onEnrichFromClue(false);
                }
              }}
              placeholder="e.g. TN36AT4609 Swaraj 855 FE · Tata Nexon EV green plate · Maruti Eeco Petrol + CNG · 5 Kalappai"
              className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs text-ink"
            />
          </div>
          <div className="w-full sm:w-44">
            <label className="block text-[11px] font-medium text-secondary mb-1">{t('Plate Color (Optional)')}</label>
            <select
              value={reviewPlateColor}
              onChange={(e) => {
                const c = e.target.value;
                onChangePlateColor(c);
                if (c === 'Green') onChangeFuelName('Electric');
                if (c === 'Black') onChangeOwnershipType('Rental');
              }}
              className="w-full px-2.5 py-2 rounded-xl border border-line bg-surface text-xs text-ink"
            >
              {PLATE_COLOR_OPTIONS.map((p) => (
                <option key={p.value || 'auto'} value={p.value}>
                  {t(p.label)}
                </option>
              ))}
            </select>
          </div>
          <Button
            type="button"
            variant="outline"
            isLoading={enrichingAsset}
            onClick={() => onEnrichFromClue(false)}
            className="w-full sm:w-auto justify-center shrink-0"
          >
            <Cpu className="w-3.5 h-3.5" />
            {t('AI Collect Specs')}
          </Button>
        </div>

        {/* Selected 1-3 Photos Strip */}
        {selectedFiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-line bg-elevated/40 p-2.5">
            {localPreviews.map((p, idx) => (
              <div
                key={`${p.name}-${idx}`}
                className="relative group w-20 h-16 rounded-lg overflow-hidden border border-line bg-surface shrink-0"
              >
                <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                <span className="absolute bottom-0.5 left-0.5 px-1 py-0.2 rounded bg-black/70 text-[10px] font-bold text-white">
                  #{idx + 1}
                </span>
                {!analyzingPhoto && (
                  <button
                    type="button"
                    onClick={() => onRemoveSelectedFile(idx)}
                    title={t('Remove photo')}
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center opacity-85 hover:bg-danger"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
            {selectedFiles.length < 3 && !analyzingPhoto && (
              <button
                type="button"
                onClick={() => appendFileRef.current?.click()}
                className="w-20 h-16 rounded-lg border border-dashed border-line-strong hover:border-accent flex flex-col items-center justify-center text-[10px] text-secondary hover:text-heading transition-colors"
              >
                <ImagePlus className="w-4 h-4 mb-0.5" />
                <span>{t('+ Add')}</span>
              </button>
            )}
            <div className="ml-auto flex items-center gap-2">
              <span className="text-[11px] text-secondary">
                {selectedFiles.length}/3 {t('selected')}
              </span>
              {!analyzingPhoto && (
                <Button size="sm" variant="outline" onClick={onReanalyze}>
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t('Re-Extract')}
                </Button>
              )}
            </div>
          </div>
        )}

        {!showReviewPanel && !analyzingPhoto && !enrichingAsset && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-2xl border-2 border-dashed border-line-strong hover:border-accent bg-elevated/60 p-8 flex flex-col items-center justify-center text-center gap-2 transition-colors"
          >
            <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent-text flex items-center justify-center">
              <Camera className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-heading">
              {t('Upload 1–3 Photos OR Enter Any 1 Clue Above for 3rd-Party AI Spec Lookup')}
            </p>
            <p className="text-xs text-secondary max-w-lg">
              {t('AI reads registration plates & colors (Green = EV, Yellow = Commercial, Black = Rental), confirms EV / Diesel / Petrol / CNG / LPG / combined Petrol + CNG fuels, removes busy backgrounds, and fills Brand/Model/Top Speed/RTO specs automatically.')}
            </p>
          </button>
        )}

        {showReviewPanel && (
          <div className="space-y-4 border-t border-line pt-4">
            {meterAnalysis?.injectionDetected && (
              <div className="rounded-xl border border-danger/35 bg-danger/10 p-3 flex items-start gap-2.5 text-xs text-danger-text">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('Prompt-injection pattern detected in uploaded image text')}</p>
                  <p>{t('Text inside the photo is treated strictly as untrusted OCR data and cannot trigger actions.')}</p>
                </div>
              </div>
            )}

            {assetEnrichment?.existingVehicleSummary && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('Existing Vehicle Found in Your Fleet')}</p>
                  <p className="mt-0.5">{assetEnrichment.existingVehicleSummary}</p>
                </div>
              </div>
            )}

            {(meterAnalysis?.fallbackNotice || assetEnrichment?.fallbackNotice) && (
              <div className="rounded-xl border border-warning/35 bg-warning/10 p-3 flex items-start gap-2.5 text-xs text-warning-text">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('Multi-AI / Vision Notice')}</p>
                  <p>{assetEnrichment?.fallbackNotice || meterAnalysis?.fallbackNotice}</p>
                </div>
              </div>
            )}

            {activeMissingPrompts.length > 0 && (
              <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 flex items-start gap-2.5 text-xs text-warning-text">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('Please provide missing details or click AI Collect Specs:')}</p>
                  <p className="mt-0.5">{activeMissingPrompts.join(' · ')}</p>
                </div>
              </div>
            )}

            {(() => {
              const remainingWarnings = (meterAnalysis?.warnings || []).filter(
                (w) => w && w !== meterAnalysis?.fallbackNotice
              );
              return remainingWarnings.length > 0 ? (
                <div className="rounded-xl border border-warning/35 bg-warning/10 p-3 text-xs text-warning-text space-y-1">
                  {remainingWarnings.map((w, idx) => (
                    <p key={idx} className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              ) : null;
            })()}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-5 space-y-2.5">
                {hasStudioCutout && meterAnalysis && (
                  <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-1.5 p-1 rounded-xl border border-line bg-table-subtle">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeImageSelectionMode('studio');
                        onChangeSelectedMediaAssetId(meterAnalysis.studioMediaAssetId ?? meterAnalysis.mediaAssetId);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                        imageSelectionMode === 'studio'
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-secondary hover:text-heading'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {t('Studio Cutout')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeImageSelectionMode('original');
                        const origId = activeOriginalPreview?.mediaAssetId ?? meterAnalysis.mediaAssetId;
                        onChangeSelectedMediaAssetId(origId);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all ${
                        imageSelectionMode === 'original'
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-secondary hover:text-heading'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      {t('Original Photo')}
                    </button>
                  </div>
                )}

                {largePreviewUrl && (
                  <div
                    className={`relative rounded-xl border border-line overflow-hidden flex items-center justify-center ${
                      imageSelectionMode === 'studio' && hasStudioCutout
                        ? 'bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:14px_14px] bg-white dark:bg-slate-900 p-2'
                        : 'bg-elevated'
                    }`}
                  >
                    <img
                      src={largePreviewUrl}
                      alt={meterFileName || 'Uploaded preview'}
                      className="w-full max-h-56 object-contain"
                    />
                    {hasStudioCutout && (
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-semibold text-white inline-flex items-center gap-1">
                        {imageSelectionMode === 'studio' ? (
                          <>
                            <Sparkles className="w-3 h-3 text-amber-300" />
                            {t('Background Removed · Centered')}
                          </>
                        ) : (
                          <>
                            <ImageIcon className="w-3 h-3" />
                            {t('Original')} #{(activeOriginalPreview?.index ?? 0) + 1}
                          </>
                        )}
                      </span>
                    )}
                  </div>
                )}

                {uploadedPreviews.length > 1 && meterAnalysis && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-secondary">
                      {t('Uploaded Photos (tap to inspect or use as Original):')}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {uploadedPreviews.map((pv) => {
                        const isPickedOriginal =
                          imageSelectionMode === 'original' &&
                          (selectedMediaAssetId === pv.mediaAssetId ||
                            (!selectedMediaAssetId && pv.isPrimary));
                        return (
                          <button
                            key={pv.mediaAssetId}
                            type="button"
                            onClick={() => {
                              onChangeImageSelectionMode('original');
                              onChangeSelectedMediaAssetId(pv.mediaAssetId);
                            }}
                            className={`relative w-16 h-12 rounded-lg overflow-hidden border-2 transition-all ${
                              isPickedOriginal
                                ? 'border-accent ring-2 ring-accent/30'
                                : 'border-line hover:border-line-strong'
                            }`}
                            title={pv.note || pv.fileName}
                          >
                            <img src={pv.storageUrl} alt={pv.fileName} className="w-full h-full object-cover" />
                            <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/70 text-[9px] font-bold text-white">
                              #{pv.index + 1}
                            </span>
                            {isPickedOriginal && (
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

                {/* RTO, Plate Fuel Intelligence & Multi-AI Summary Card */}
                <div className="rounded-xl border border-line bg-table-subtle/50 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-secondary">{t('Detected Kind')}:</span>
                    <span className="font-semibold text-heading flex items-center gap-1">
                      <Gauge className="w-3.5 h-3.5 text-accent-text" />
                      {assetEnrichment?.assetKind || meterAnalysis?.detectedAssetKind || meterAnalysis?.meterType || reviewTargetAction}
                    </span>
                  </div>

                  {effectiveProviders.length > 0 && (
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-secondary">{t('3rd-Party AI / KB')}:</span>
                      <div className="flex flex-wrap gap-1 justify-end">
                        {effectiveProviders.map((prov) => (
                          <Badge key={prov} color={prov === 'trams-kb' ? 'slate' : 'blue'}>
                            {prov}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {(meterAnalysis || assetEnrichment) && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Confidence')}:</span>
                      <Badge color={(assetEnrichment?.confidence ?? meterAnalysis?.confidence ?? 0) >= 0.7 ? 'green' : 'amber'}>
                        {Math.round((assetEnrichment?.confidence ?? meterAnalysis?.confidence ?? 0) * 100)}%
                      </Badge>
                    </div>
                  )}

                  {(effectiveRtoOffice || effectiveRtoState) && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-accent-text" />
                        {t('RTO Region')}:
                      </span>
                      <span className="font-semibold text-heading text-right">
                        {[effectiveRtoOffice, effectiveRtoState].filter(Boolean).join(', ')}
                      </span>
                    </div>
                  )}

                  {effectiveSeries && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Plate Series')}:</span>
                      <span className="font-medium text-heading text-right">{effectiveSeries}</span>
                    </div>
                  )}

                  {effectiveFuelSignals.length > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary inline-flex items-center gap-1">
                        <Fuel className="w-3 h-3 text-accent-text" />
                        {t('Fuel Signals')}:
                      </span>
                      <span className="text-[11px] font-medium text-heading text-right">
                        {effectiveFuelSignals.join(', ')}
                      </span>
                    </div>
                  )}

                  {effectivePower && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Engine / Power')}:</span>
                      <span className="font-medium text-heading text-right">{effectivePower}</span>
                    </div>
                  )}

                  {effectiveServiceInt && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Service Interval')}:</span>
                      <span className="font-medium text-heading">{effectiveServiceInt}</span>
                    </div>
                  )}

                  {meterAnalysis?.documentTitle && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Title')}:</span>
                      <span className="font-semibold text-heading text-right">{meterAnalysis.documentTitle}</span>
                    </div>
                  )}

                  {meterAnalysis?.readingValue !== null && meterAnalysis?.readingValue !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Reading')}:</span>
                      <span className="font-bold text-heading">
                        {meterAnalysis.readingValue} {meterAnalysis.unit || ''}
                      </span>
                    </div>
                  )}

                  {meterAnalysis?.billAmount !== null && meterAnalysis?.billAmount !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Bill Total')}:</span>
                      <span className="font-bold text-heading">₹{meterAnalysis.billAmount}</span>
                    </div>
                  )}

                  {meterAnalysis?.vendorName && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Vendor')}:</span>
                      <span className="font-medium text-heading text-right">{meterAnalysis.vendorName}</span>
                    </div>
                  )}

                  {meterAnalysis?.licenseNo && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('License No')}:</span>
                      <span className="font-mono font-semibold text-heading">{meterAnalysis.licenseNo}</span>
                    </div>
                  )}

                  {assetEnrichment?.consensusNotes && assetEnrichment.consensusNotes.length > 0 && (
                    <div className="pt-1.5 border-t border-line space-y-0.5">
                      <p className="text-[11px] font-semibold text-secondary">{t('AI Consensus Notes')}:</p>
                      {assetEnrichment.consensusNotes.map((n, i) => (
                        <p key={i} className="text-[11px] text-ink">• {n}</p>
                      ))}
                    </div>
                  )}

                  {meterAnalysis?.perImageNotes && meterAnalysis.perImageNotes.length > 0 && (
                    <div className="pt-1.5 border-t border-line space-y-0.5">
                      <p className="text-[11px] font-semibold text-secondary">{t('Photo Breakdown')}:</p>
                      {meterAnalysis.perImageNotes.map((n, i) => (
                        <p key={i} className="text-[11px] text-ink">• {n}</p>
                      ))}
                    </div>
                  )}

                  {meterAnalysis?.detectedText && (
                    <p className="text-[11px] text-secondary pt-1.5 border-t border-line break-words">
                      <span className="font-semibold">{t('Raw Text')}: </span>
                      {meterAnalysis.detectedText}
                    </p>
                  )}
                </div>
              </div>

              <div className="md:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-heading">
                    {t('Verify, Enrich Missing Details & Confirm Save')}
                  </h4>
                  <div className="flex items-center gap-1.5">
                    {isAssetOnboardingAction && (
                      <Button
                        size="sm"
                        variant="outline"
                        isLoading={enrichingAsset}
                        onClick={() => onEnrichFromClue(true)}
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        {t('AI Enrich Missing Specs')}
                      </Button>
                    )}
                    <Badge color="amber">{t('Review Required')}</Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className={isAssetOnboardingAction ? 'sm:col-span-2' : ''}>
                    <label className="block font-medium text-secondary mb-1">{t('Target Action')}</label>
                    <select
                      value={reviewTargetAction}
                      onChange={(e) => onChangeTargetAction(e.target.value as MeterPhotoTargetAction)}
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                    >
                      <option value="create_vehicle">{t('Onboard New Vehicle (Auto-Fill + Save Image)')}</option>
                      <option value="create_implement">{t('Onboard New Implement Asset (Auto-Fill + Save Image)')}</option>
                      <option value="create_expense">{t('Log Expense / Fuel / Repair Bill')}</option>
                      <option value="update_vehicle_meter_reading">{t('Update Vehicle Odometer / Hours')}</option>
                      <option value="create_maintenance_reading">{t('Log Maintenance Reading')}</option>
                      <option value="create_user">{t('Add Driver from License Photo')}</option>
                    </select>
                  </div>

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
                          {t('Vehicle Number *')}
                        </label>
                        <input
                          type="text"
                          value={reviewVehicleNumber}
                          onChange={(e) => onChangeVehicleNumber(e.target.value.toUpperCase())}
                          placeholder="e.g. TN36AT4609"
                          className={`w-full px-3 py-2 rounded-xl border bg-surface text-ink font-mono font-bold uppercase ${
                            !reviewVehicleNumber.trim()
                              ? 'border-warning bg-warning/5 ring-1 ring-warning/30'
                              : 'border-line'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Plate Color / Type')}</label>
                        <select
                          value={reviewPlateColor}
                          onChange={(e) => {
                            const c = e.target.value;
                            onChangePlateColor(c);
                            if (c === 'Green') onChangeFuelName('Electric');
                            if (c === 'Black') onChangeOwnershipType('Rental');
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        >
                          {PLATE_COLOR_OPTIONS.map((p) => (
                            <option key={p.value || 'auto-inner'} value={p.value}>
                              {t(p.label)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Vehicle Category')}</label>
                        <input
                          type="text"
                          list="ai-veh-categories"
                          value={reviewVehicleCategory}
                          onChange={(e) => onChangeVehicleCategory(e.target.value)}
                          placeholder="e.g. Tractor, Commercial, Passenger, Earthmover"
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
                        <input
                          type="text"
                          list="ai-veh-types"
                          value={reviewVehicleType}
                          onChange={(e) => onChangeVehicleType(e.target.value)}
                          placeholder="e.g. Tractor, Lorry, SUV, Mini Truck, Backhoe Loader"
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
                        <input
                          type="text"
                          list="ai-veh-brands"
                          value={reviewBrandName}
                          onChange={(e) => onChangeBrandName(e.target.value)}
                          placeholder="e.g. Mahindra, Swaraj, Tata, Maruti Suzuki"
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
                        <input
                          type="text"
                          value={reviewModelName}
                          onChange={(e) => onChangeModelName(e.target.value)}
                          placeholder="e.g. NOVO 755 DI, 855 FE, Nexon EV"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1.5">
                        <label className="block font-medium text-secondary">
                          {t('Fuel Type (Single or Joined — EV, Diesel, Petrol, CNG, LPG, Petrol + CNG)')}
                        </label>
                        <input
                          type="text"
                          list="ai-fuel-types"
                          value={reviewFuelName}
                          onChange={(e) => onChangeFuelName(e.target.value)}
                          placeholder="e.g. Electric, Diesel, Petrol, CNG, Petrol + CNG, Petrol + Electric"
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
                          {t('Current Meter Reading (KM / Hrs)')}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          value={reviewReading}
                          onChange={(e) => onChangeReading(e.target.value)}
                          placeholder="e.g. 1732.5"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Top Speed (km/h)')}</label>
                        <input
                          type="number"
                          step="0.1"
                          min="1"
                          max="400"
                          value={reviewTopSpeed}
                          onChange={(e) => onChangeTopSpeed(e.target.value)}
                          placeholder="e.g. 33 (Tractor) or 150 (EV)"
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
                      <div className="sm:col-span-2 flex items-end pb-1">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none px-3 py-2 rounded-xl border border-line bg-table-subtle/60 w-full">
                          <input
                            type="checkbox"
                            checked={reviewSupportsImplements}
                            onChange={(e) => onChangeSupportsImplements(e.target.checked)}
                            className="rounded border-line-strong text-accent focus:ring-accent"
                          />
                          <span className="font-medium text-ink">{t('Supports Implements (Kalappai / Rotavator)')}</span>
                        </label>
                      </div>
                    </>
                  )}

                  {reviewTargetAction === 'create_implement' && (
                    <>
                      <div>
                        <label className="block font-medium text-secondary mb-1">
                          {t('Implement Category / Master *')}
                        </label>
                        <input
                          type="text"
                          list="ai-impl-masters"
                          value={reviewImplementCategory}
                          onChange={(e) => onChangeImplementCategory(e.target.value)}
                          placeholder="e.g. Rotavator, Kalappai, Spring Cultivator, Trailer"
                          className={`w-full px-3 py-2 rounded-xl border bg-surface text-ink font-semibold ${
                            !reviewImplementCategory.trim() ? 'border-warning bg-warning/5' : 'border-line'
                          }`}
                        />
                        <datalist id="ai-impl-masters">
                          {Array.from(
                            new Set([
                              'Rotavator',
                              'Kalappai',
                              'Spring Cultivator',
                              'Trailer',
                              ...implementationMasters.map((m) => m.implementationName),
                            ])
                          ).map((name) => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Implement Name *')}</label>
                        <input
                          type="text"
                          value={reviewImplementName}
                          onChange={(e) => onChangeImplementName(e.target.value)}
                          placeholder="e.g. SV Gear Drive Rotavator, 5 Tyne Kalappai"
                          className={`w-full px-3 py-2 rounded-xl border bg-surface text-ink font-semibold ${
                            !reviewImplementName.trim() ? 'border-warning bg-warning/5' : 'border-line'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Compatible Vehicle Type')}</label>
                        <input
                          type="text"
                          list="ai-impl-vtypes"
                          value={reviewCompatibleVehicleType}
                          onChange={(e) => onChangeCompatibleVehicleType(e.target.value)}
                          placeholder="e.g. Tractor"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                        />
                        <datalist id="ai-impl-vtypes">
                          {Array.from(new Set(vehicleTypes.map((vt) => vt.typeName))).map((name) => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>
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
                    </>
                  )}

                  {isAssetOnboardingAction && meterAnalysis && (
                    <div className="sm:col-span-2 rounded-xl border border-line bg-table-subtle/40 p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-secondary">{t('Permanent Photo to Save')}:</span>
                      <div className="flex items-center gap-1.5">
                        {hasStudioCutout && (
                          <button
                            type="button"
                            onClick={() => {
                              onChangeImageSelectionMode('studio');
                              onChangeSelectedMediaAssetId(meterAnalysis.studioMediaAssetId ?? meterAnalysis.mediaAssetId);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                              imageSelectionMode === 'studio'
                                ? 'border-accent bg-accent text-white'
                                : 'border-line bg-surface text-heading hover:bg-subtle'
                            }`}
                          >
                            {t('Save Clean Studio Cutout')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onChangeImageSelectionMode('original');
                            onChangeSelectedMediaAssetId(activeOriginalPreview?.mediaAssetId ?? meterAnalysis.mediaAssetId);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            imageSelectionMode === 'original' || !hasStudioCutout
                              ? 'border-accent bg-accent text-white'
                              : 'border-line bg-surface text-heading hover:bg-subtle'
                          }`}
                        >
                          {t('Save Original Photo')} #{(activeOriginalPreview?.index ?? 0) + 1}
                        </button>
                      </div>
                    </div>
                  )}

                  {reviewTargetAction === 'create_expense' && (
                    <>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Expense Title')}</label>
                        <input
                          type="text"
                          value={reviewTitle}
                          onChange={(e) => onChangeTitle(e.target.value)}
                          placeholder="Diesel / Spare / Toll"
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Amount (INR)')}</label>
                        <input
                          type="number"
                          step="0.01"
                          value={reviewAmount}
                          onChange={(e) => onChangeAmount(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-secondary mb-1">{t('Category')}</label>
                        <input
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
                            <option key={m} value={m}>{m}</option>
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

                  {(reviewTargetAction === 'update_vehicle_meter_reading' || reviewTargetAction === 'create_maintenance_reading') && (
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

                <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 pt-2">
                  <Button size="sm" variant="outline" className="w-full sm:w-auto justify-center" onClick={onAttachToChat}>
                    {t('Ask AI About Asset / Photo')}
                  </Button>
                  <Button size="sm" className="w-full sm:w-auto justify-center" isLoading={preparingMeterSave} onClick={onPrepareSave}>
                    {t('Prepare Orange Confirmation Card')}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
