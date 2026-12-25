import React, { useRef } from 'react';
import { AlertTriangle, Camera, Gauge, ShieldAlert, Upload } from 'lucide-react';
import { Badge, Button, Modal } from '@/components/ui';
import { useTranslation } from '@/hooks/useTranslation';
import type {
  AiMeterAnalyzeResponseDto,
  MaintenanceTypeDto,
  VehicleDto,
} from '@/types';

const METER_KIND_OPTIONS = [
  { value: 'auto', label: 'Auto Detect (Meter / Bill)' },
  { value: 'odometer', label: 'Odometer (KM)' },
  { value: 'hour_meter', label: 'Hour Meter (Hours)' },
  { value: 'fuel_gauge', label: 'Fuel Gauge (%)' },
  { value: 'expense_bill', label: 'Expense Bill / Receipt' },
] as const;

interface AiMeterPhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
  meterKind: string;
  onChangeMeterKind: (kind: string) => void;
  meterVehicleHint: string;
  onChangeVehicleHint: (hint: string) => void;
  analyzingPhoto: boolean;
  onUploadFile: (file: File | undefined) => void;
  meterAnalysis: AiMeterAnalyzeResponseDto | null;
  meterFileName: string;
  vehicles: VehicleDto[];
  maintenanceTypes: MaintenanceTypeDto[];
  reviewTargetAction: 'update_vehicle_meter_reading' | 'create_maintenance_reading';
  onChangeTargetAction: (val: 'update_vehicle_meter_reading' | 'create_maintenance_reading') => void;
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
  analyzingPhoto,
  onUploadFile,
  meterAnalysis,
  meterFileName,
  vehicles,
  maintenanceTypes,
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
  reviewNotes,
  onChangeNotes,
  preparingMeterSave,
  onPrepareSave,
  onAttachToChat,
}) => {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="Meter Gauge & Bill Photo Reader"
      subtitle="Verify AI-extracted readings carefully before preparing an audited save proposal."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1">{t('Photo Type')}</label>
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
              placeholder="e.g. TN56 1234"
              className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-xs text-ink"
            />
          </div>

          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => onUploadFile(e.target.files?.[0])}
            />
            <Button
              className="w-full"
              onClick={() => fileRef.current?.click()}
              isLoading={analyzingPhoto}
            >
              <Upload className="w-4 h-4" />
              {analyzingPhoto ? t('Analyzing Photo...') : t('Select & Extract Photo')}
            </Button>
          </div>
        </div>

        {!meterAnalysis && !analyzingPhoto && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-2xl border-2 border-dashed border-line-strong hover:border-accent bg-elevated/60 p-8 flex flex-col items-center justify-center text-center gap-2 transition-colors"
          >
            <div className="w-12 h-12 rounded-2xl bg-accent-soft text-accent-text flex items-center justify-center">
              <Camera className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-heading">
              {t('Upload Odometer, Hour Meter, Fuel Gauge or Expense Receipt')}
            </p>
            <p className="text-xs text-secondary max-w-md">
              {t('Supports JPEG, PNG, or WEBP up to 8 MB. Nothing is saved to PostgreSQL without your review and explicit confirmation.')}
            </p>
          </button>
        )}

        {meterAnalysis && (
          <div className="space-y-4 border-t border-line pt-4">
            {meterAnalysis.injectionDetected && (
              <div className="rounded-xl border border-danger/35 bg-danger/10 p-3 flex items-start gap-2.5 text-xs text-danger-text">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('Prompt-injection pattern detected in uploaded image text')}</p>
                  <p>{t('Text inside the photo is treated strictly as untrusted OCR data and cannot trigger actions.')}</p>
                </div>
              </div>
            )}

            {meterAnalysis.fallbackNotice && (
              <div className="rounded-xl border border-warning/35 bg-warning/10 p-3 flex items-start gap-2.5 text-xs text-warning-text">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{t('Automatic provider failover used')}</p>
                  <p>{meterAnalysis.fallbackNotice}</p>
                </div>
              </div>
            )}

            {(() => {
              const remainingWarnings = meterAnalysis.warnings.filter(
                (w) => w && w !== meterAnalysis.fallbackNotice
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
                {meterAnalysis.storageUrl && (
                  <img
                    src={meterAnalysis.storageUrl}
                    alt={meterFileName || 'Uploaded meter preview'}
                    className="w-full max-h-52 object-contain rounded-xl border border-line bg-elevated"
                  />
                )}
                <div className="rounded-xl border border-line bg-table-subtle/50 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-secondary">{t('Type')}:</span>
                    <span className="font-semibold text-heading flex items-center gap-1">
                      <Gauge className="w-3.5 h-3.5 text-accent-text" />
                      {meterAnalysis.meterType}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary">{t('Extracted Value')}:</span>
                    <span className="font-bold text-heading">
                      {meterAnalysis.readingValue ?? '-'} {meterAnalysis.unit || ''}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-secondary">{t('Confidence')}:</span>
                    <Badge color={(meterAnalysis.confidence || 0) >= 0.7 ? 'green' : 'amber'}>
                      {Math.round((meterAnalysis.confidence || 0) * 100)}%
                    </Badge>
                  </div>
                  {meterAnalysis.billAmount !== null && meterAnalysis.billAmount !== undefined && (
                    <div className="flex items-center justify-between">
                      <span className="text-secondary">{t('Bill Total')}:</span>
                      <span className="font-semibold text-heading">₹{meterAnalysis.billAmount}</span>
                    </div>
                  )}
                  {meterAnalysis.detectedText && (
                    <p className="text-[11px] text-secondary pt-1.5 border-t border-line break-words">
                      <span className="font-semibold">{t('Raw Text')}: </span>
                      {meterAnalysis.detectedText}
                    </p>
                  )}
                </div>
              </div>

              <div className="md:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-heading">
                    {t('Human Verification (Not Saved Yet)')}
                  </h4>
                  <Badge color="amber">{t('Review Required')}</Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-secondary mb-1">{t('Target Action')}</label>
                    <select
                      value={reviewTargetAction}
                      onChange={(e) =>
                        onChangeTargetAction(
                          e.target.value as 'update_vehicle_meter_reading' | 'create_maintenance_reading'
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                    >
                      <option value="update_vehicle_meter_reading">{t('Update Vehicle Odometer / Hours')}</option>
                      <option value="create_maintenance_reading">{t('Log Maintenance Reading')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-secondary mb-1">{t('Vehicle')}</label>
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

                  <div>
                    <label className="block font-medium text-secondary mb-1">
                      {t('Verified Reading')} ({meterAnalysis.unit || 'km / hrs'})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={reviewReading}
                      onChange={(e) => onChangeReading(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink font-semibold"
                    />
                  </div>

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

                  <div className="sm:col-span-2">
                    <label className="block font-medium text-secondary mb-1">{t('Notes')}</label>
                    <input
                      type="text"
                      value={reviewNotes}
                      onChange={(e) => onChangeNotes(e.target.value)}
                      placeholder="Verified from photo"
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={onAttachToChat}>
                    {t('Ask AI About Photo')}
                  </Button>
                  <Button size="sm" isLoading={preparingMeterSave} onClick={onPrepareSave}>
                    {t('Prepare Save Preview')}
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
