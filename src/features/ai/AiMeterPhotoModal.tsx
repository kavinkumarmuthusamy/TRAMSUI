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
  { value: 'auto', label: 'Auto Detect (Meter / Bill / DL)' },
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
  | 'create_user';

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
      title="Meter Gauge, Bill & Document OCR Reader"
      subtitle="Extracts maximum TRAMS fields automatically and escalates to Vision AI when deeper reading is needed."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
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

          <div className="sm:col-span-2 lg:col-span-1">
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
              {t('Upload Odometer, Hour Meter, Fuel Bill, Workshop Invoice or Driver License')}
            </p>
            <p className="text-xs text-secondary max-w-md">
              {t('Supports JPEG, PNG, or WEBP up to 8 MB. Extracts maximum data cleanly and lets you verify or edit before saving.')}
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
                  <p className="font-semibold">{t('Smart AI Vision escalation used')}</p>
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
                    alt={meterFileName || 'Uploaded preview'}
                    className="w-full max-h-52 object-contain rounded-xl border border-line bg-elevated"
                  />
                )}
                <div className="rounded-xl border border-line bg-table-subtle/50 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-secondary">{t('Type')}:</span>
                    <span className="font-semibold text-heading flex items-center gap-1">
                      <Gauge className="w-3.5 h-3.5 text-accent-text" />
                      {meterAnalysis.meterType}
                    </span>
                  </div>
                  {(meterAnalysis.providerKey || meterAnalysis.modelName) && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Analyzer')}:</span>
                      <span className="text-[11px] font-mono text-heading">
                        {meterAnalysis.providerKey} {meterAnalysis.modelName ? `(${meterAnalysis.modelName})` : ''}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-secondary">{t('Confidence')}:</span>
                    <Badge color={(meterAnalysis.confidence || 0) >= 0.7 ? 'green' : 'amber'}>
                      {Math.round((meterAnalysis.confidence || 0) * 100)}%
                    </Badge>
                  </div>
                  {meterAnalysis.documentTitle && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Title')}:</span>
                      <span className="font-semibold text-heading text-right">{meterAnalysis.documentTitle}</span>
                    </div>
                  )}
                  {meterAnalysis.readingValue !== null && meterAnalysis.readingValue !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Reading')}:</span>
                      <span className="font-bold text-heading">
                        {meterAnalysis.readingValue} {meterAnalysis.unit || ''}
                      </span>
                    </div>
                  )}
                  {meterAnalysis.billAmount !== null && meterAnalysis.billAmount !== undefined && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Bill Total')}:</span>
                      <span className="font-bold text-heading">₹{meterAnalysis.billAmount}</span>
                    </div>
                  )}
                  {(meterAnalysis.subtotalAmount || meterAnalysis.taxAmount) && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-secondary">{t('Subtotal / Tax')}:</span>
                      <span className="text-ink">
                        ₹{meterAnalysis.subtotalAmount ?? '-'} / GST ₹{meterAnalysis.taxAmount ?? '-'}
                      </span>
                    </div>
                  )}
                  {meterAnalysis.vendorName && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Vendor')}:</span>
                      <span className="font-medium text-heading text-right">{meterAnalysis.vendorName}</span>
                    </div>
                  )}
                  {meterAnalysis.billNumber && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Bill No')}:</span>
                      <span className="font-mono text-heading">{meterAnalysis.billNumber}</span>
                    </div>
                  )}
                  {(meterAnalysis.fuelLiters || meterAnalysis.pricePerLiter) && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Fuel Qty / Rate')}:</span>
                      <span className="font-medium text-heading">
                        {meterAnalysis.fuelLiters ?? '-'} L @ ₹{meterAnalysis.pricePerLiter ?? '-'}/L
                      </span>
                    </div>
                  )}
                  {meterAnalysis.paymentMode && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('Payment Mode')}:</span>
                      <span className="font-medium text-heading">{meterAnalysis.paymentMode}</span>
                    </div>
                  )}
                  {meterAnalysis.licenseNo && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-secondary">{t('License No')}:</span>
                      <span className="font-mono font-semibold text-heading">{meterAnalysis.licenseNo}</span>
                    </div>
                  )}
                  {meterAnalysis.lineItems && meterAnalysis.lineItems.length > 0 && (
                    <div className="pt-1.5 border-t border-line space-y-0.5">
                      <p className="text-[11px] font-semibold text-secondary">{t('Extracted Items')}:</p>
                      {meterAnalysis.lineItems.map((it, i) => (
                        <p key={i} className="text-[11px] text-ink truncate">• {it}</p>
                      ))}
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
                    {t('Verify & Prepare Save Proposal')}
                  </h4>
                  <Badge color="amber">{t('Review Required')}</Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-secondary mb-1">{t('Target Action')}</label>
                    <select
                      value={reviewTargetAction}
                      onChange={(e) => onChangeTargetAction(e.target.value as MeterPhotoTargetAction)}
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                    >
                      <option value="create_expense">{t('Log Expense / Fuel / Repair Bill')}</option>
                      <option value="update_vehicle_meter_reading">{t('Update Vehicle Odometer / Hours')}</option>
                      <option value="create_maintenance_reading">{t('Log Maintenance Reading')}</option>
                      <option value="create_user">{t('Add Driver from License Photo')}</option>
                    </select>
                  </div>

                  {reviewTargetAction !== 'create_user' && (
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
                      placeholder="Verified from photo"
                      className="w-full px-3 py-2 rounded-xl border border-line bg-surface text-ink"
                    />
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 pt-2">
                  <Button size="sm" variant="outline" className="w-full sm:w-auto justify-center" onClick={onAttachToChat}>
                    {t('Ask AI About Photo')}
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
