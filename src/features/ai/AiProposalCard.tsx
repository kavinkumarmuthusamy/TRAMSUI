import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Mic, Pencil, Save, X } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { useTranslation } from '@/hooks/useTranslation';
import { formatShortDateTime } from '@/utils';
import type {
  AiActionProposalDto,
  AiEditableFieldDto,
  CustomerDropdownDto,
  DriverOperatorDto,
  FuelTypeDto,
  ImplementAssetDto,
  ImplementationMasterDto,
  MaintenanceTypeDto,
  VehicleBrandDto,
  VehicleCategoryDto,
  VehicleDto,
  VehicleTypeDto,
} from '@/types';

export interface AiProposalLookups {
  vehicles?: VehicleDto[];
  vehicleTypes?: VehicleTypeDto[];
  vehicleCategories?: VehicleCategoryDto[];
  vehicleBrands?: VehicleBrandDto[];
  fuelTypes?: FuelTypeDto[];
  implementationMasters?: ImplementationMasterDto[];
  implementsList?: ImplementAssetDto[];
  customersList?: CustomerDropdownDto[];
  driversList?: DriverOperatorDto[];
  maintenanceTypes?: MaintenanceTypeDto[];
}

const stripMasterSuffix = (val?: string | null): string =>
  (val ?? '').replace(/\s*\((?:new(?:\s+master)?)\)\s*$/i, '').trim();

const cleanPreviewVal = (val?: string | null): string | null => {
  const trimmed = (val ?? '').trim();
  if (!trimmed || trimmed === '-') return null;
  if (/^(?:auto-generated|assigned automatically|set from request|linked in drivers)/i.test(trimmed)) {
    return null;
  }
  return stripMasterSuffix(trimmed) || null;
};

const extractNumberToken = (val?: string | null): string | null => {
  const cleaned = cleanPreviewVal(val);
  if (!cleaned) return null;
  const m = cleaned.match(/₹?\s*([\d,]+(?:\.\d+)?)/);
  if (!m) return null;
  const raw = m[1].replace(/,/g, '');
  const n = Number(raw);
  return Number.isFinite(n) ? String(n) : raw;
};

const extractCodeBeforeDash = (val?: string | null): string =>
  (val ?? '').split(/\s+[—–]\s+|\s+-\s+/)[0]?.trim() || '';

const normalizeFieldLabel = (key: string, label: string): string => {
  if (key === 'implementCategory' && label.toLowerCase() === 'implementation master') {
    return 'Category';
  }
  if (key === 'compatibleVehicleType' && label.toLowerCase() === 'compatible vehicle type') {
    return 'Compatible Vehicle';
  }
  return label;
};

const getMatchedPreviewValue = (proposal: AiActionProposalDto, key: string, fieldLabel?: string): string | null => {
  const findChange = (...fieldNames: string[]) =>
    proposal.changes.find((c) => fieldNames.some((n) => c.field.trim().toLowerCase() === n.toLowerCase()))?.after;

  const toolLower = (proposal.toolName || '').toLowerCase();
  const ownStatus = findChange('Ownership / Status');
  const [ownPart, statusPart] = (ownStatus ?? '').split('/').map((s) => s.trim());

  switch (key) {
    case 'rateCardName':
      return cleanPreviewVal(findChange('Rate Card Name'));
    case 'implementCategory':
      return cleanPreviewVal(findChange('Implement Category', 'Category'));
    case 'implementName': {
      const raw = cleanPreviewVal(findChange('Implement Asset', 'Implement'));
      if (toolLower === 'create_rate_card' || toolLower === 'update_rate_card') {
        return raw ? extractCodeBeforeDash(raw) : null;
      }
      return cleanPreviewVal(findChange('Implement Name')) ?? (raw ? extractCodeBeforeDash(raw) : null);
    }
    case 'categoryName':
      return cleanPreviewVal(findChange('Category'));
    case 'typeName':
    case 'vehicleTypeName':
      return cleanPreviewVal(findChange('Vehicle Type'));
    case 'vehicleNumber': {
      const rawVeh = cleanPreviewVal(findChange('Vehicle', 'Vehicle No.', 'Vehicle Number'));
      if (!rawVeh) return null;
      const plateHit = rawVeh.match(/\b([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{3,4}|\d{2}BH\d{4}[A-Z]{1,2})\b/i);
      return plateHit ? plateHit[1].toUpperCase() : rawVeh;
    }
    case 'customerName': {
      const rawCust = cleanPreviewVal(findChange('Client / Scope', 'Customer', 'Client'));
      if (!rawCust) return null;
      return /general\s*\(all customers\)/i.test(rawCust) ? '' : rawCust;
    }
    case 'unitType': {
      const rateRaw = findChange('Unit Rate', 'Rate Line #1');
      if (!rateRaw) return cleanPreviewVal(findChange('Unit Type'));
      const m = rateRaw.match(/\/\s*([A-Za-z]+)\s*$/);
      return m ? m[1] : cleanPreviewVal(findChange('Unit Type'));
    }
    case 'ratePerUnit': {
      const rateRaw = findChange('Unit Rate', 'Rate Line #1');
      return extractNumberToken(rateRaw ?? findChange('Rate / Unit', 'Rate / Unit (INR)'));
    }
    case 'waitingChargePerHour':
      return extractNumberToken(findChange('Waiting Charge / Hr', 'Waiting Charge / Hr (INR)'));
    case 'brandName':
      return cleanPreviewVal(findChange('Brand'));
    case 'modelName':
      return cleanPreviewVal(findChange('Model'));
    case 'fuelName':
      return cleanPreviewVal(findChange('Fuel Type'));
    case 'currentKilometers':
    case 'readingValue':
      return extractNumberToken(findChange('Current KM / Hours', 'Current Meter Reading', 'Meter Reading'));
    case 'topSpeed':
      return extractNumberToken(findChange('Top Speed'));
    case 'manufacturingYear':
      return extractNumberToken(findChange('Manufacturing Year'));
    case 'supportsImplements':
      return cleanPreviewVal(findChange('Supports Implements'));
    case 'compatibleVehicleType':
      return cleanPreviewVal(findChange('Compatible Vehicle', 'Compatible Vehicle Type'));
    case 'count': {
      const qty = cleanPreviewVal(findChange('Quantity / Count'));
      return qty && /^\d+$/.test(qty) ? qty : null;
    }
    case 'ownershipType':
      return cleanPreviewVal(findChange('Ownership')) ?? (ownPart && ownPart !== '-' ? ownPart : null);
    case 'status':
    case 'vehicleStatus':
      return cleanPreviewVal(findChange('Status')) ?? (statusPart && statusPart !== '-' ? statusPart : null);
    case 'isActive':
      return cleanPreviewVal(findChange('Status'));
    case 'description':
    case 'notes':
      return cleanPreviewVal(findChange('Notes', 'Description'));
    case 'title':
      return cleanPreviewVal(findChange('Title', 'Expense Title'));
    case 'amount':
      return extractNumberToken(findChange('Amount', 'Amount (INR)'));
    case 'paymentMode':
    case 'paymentType':
      return cleanPreviewVal(findChange('Payment Mode', 'Payment Method', 'Payment Type'));
    case 'expenseDate':
      return cleanPreviewVal(findChange('Date', 'Expense Date'));
    case 'vendorName':
      return cleanPreviewVal(findChange('Vendor'));
    case 'name':
      return cleanPreviewVal(findChange('Full Name', 'Name'));
    case 'roleName':
      return cleanPreviewVal(findChange('Assigned Role', 'Role'));
    case 'phoneNo':
      return cleanPreviewVal(findChange('Mobile Number', 'Phone'));
    case 'alternatePhoneNo':
      return cleanPreviewVal(findChange('Alternate Phone'));
    case 'email':
      return cleanPreviewVal(findChange('Login Email', 'Email'));
    case 'address':
      return cleanPreviewVal(findChange('Address'));
    case 'licenseNo': {
      const direct = cleanPreviewVal(findChange('License No.'));
      if (direct) return direct;
      const drvProf = cleanPreviewVal(findChange('Driver Profile'));
      return drvProf ? drvProf.replace(/^License\s+/i, '').trim() : null;
    }
    case 'licenseExpiryDate':
      return cleanPreviewVal(findChange('License Expiry'));
    case 'experienceYears':
      return extractNumberToken(findChange('Experience Years'));
    case 'specialization':
      return cleanPreviewVal(findChange('Specialization'));
    case 'maintenanceTypeName':
      return cleanPreviewVal(findChange('Service Type', 'Maintenance Type'));
    case 'serviceDate':
      return cleanPreviewVal(findChange('Service Date'));
    case 'serviceReading':
      return extractNumberToken(findChange('Service Reading'));
    case 'nextServiceReading':
      return extractNumberToken(findChange('Next Service Reading'));
    case 'serviceProviderName':
      return cleanPreviewVal(findChange('Service Center'));
    case 'crewName':
      return cleanPreviewVal(findChange('Driver / Crew', 'Staff Name', 'Crew'));
    case 'workLocation':
      return cleanPreviewVal(findChange('Location', 'Work Location'));
    case 'jobStartDate':
      return cleanPreviewVal(findChange('Start Date', 'Dates'))?.split(' to ')[0]?.trim() || null;
    case 'jobEndDate': {
      const rawEnd = cleanPreviewVal(findChange('End Date'));
      if (rawEnd) return rawEnd;
      const span = cleanPreviewVal(findChange('Dates'));
      return span && span.includes(' to ') ? span.split(' to ')[1]?.trim() || null : null;
    }
    case 'quantity':
      return extractNumberToken(findChange('Quantity'));
    case 'startReading':
      return extractNumberToken(findChange('Start Reading'));
    case 'endReading':
      return extractNumberToken(findChange('End Reading'));
    case 'jobStatus':
      return cleanPreviewVal(findChange('Job Status', 'Status'));
    case 'collectedAmount':
      return extractNumberToken(findChange('Collected Amount', 'Collected Amount (INR)'));
    case 'discount':
      return extractNumberToken(findChange('Discount', 'Discount (INR)'));
    case 'settlementStatus':
      return cleanPreviewVal(findChange('Settlement Status'));
    case 'transactionType':
      return cleanPreviewVal(findChange('Type', 'Transaction Type'));
    case 'incentive':
      return extractNumberToken(findChange('Bata / Incentive', 'Incentive'));
    case 'salaryBasis':
      return cleanPreviewVal(findChange('Salary Basis'));
    case 'salaryAmount':
      return extractNumberToken(findChange('Rate / Salary Amount', 'Salary Amount'));
    case 'defaultBata':
      return extractNumberToken(findChange('Default Bata', 'Default Bata (INR)'));
    case 'effectiveFrom':
      return cleanPreviewVal(findChange('Effective From'));
    case 'effectiveTo':
      return cleanPreviewVal(findChange('Effective To'));
    default: {
      // Generic fallback: match exact normalized Preview label so future fields never show blank in Edit
      if (!fieldLabel) return null;
      const cleanLabel = fieldLabel.replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase();
      const hit = proposal.changes.find(
        (c) => c.field.replace(/\s*\([^)]*\)\s*/g, '').trim().toLowerCase() === cleanLabel
      );
      return cleanPreviewVal(hit?.after);
    }
  }
};

interface DynamicOption {
  value: string;
  label: string;
}

const STRICT_SELECT_TOOLS = new Set([
  'create_rate_card',
  'update_rate_card',
  'update_vehicle',
  'update_implement',
  'create_job',
  'update_job',
  'create_expense',
  'update_expense',
  'create_maintenance_reading',
  'update_vehicle_meter_reading',
  'settle_crew_payout',
  'create_salary_config',
]);

interface AiProposalCardProps {
  proposal: AiActionProposalDto;
  confirmingProposal: boolean;
  revisingProposal: boolean;
  liveVoiceSupported: boolean;
  isLiveListening: boolean;
  voiceConfirmArmed: boolean;
  liveTranscript: string;
  lookups?: AiProposalLookups;
  onToggleInlineVoiceConfirm: () => void;
  onReviseProposal: (updatedArguments: Record<string, string | null>) => Promise<boolean>;
  onConfirmProposal: () => void;
  onCancelProposal: () => void;
}

export const AiProposalCard: React.FC<AiProposalCardProps> = ({
  proposal,
  confirmingProposal,
  revisingProposal,
  liveVoiceSupported,
  isLiveListening,
  voiceConfirmArmed,
  liveTranscript,
  lookups,
  onToggleInlineVoiceConfirm,
  onReviseProposal,
  onConfirmProposal,
  onCancelProposal,
}) => {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  // Reconcile editable fields with Preview table labels & resolved DB master names
  const effectiveEditableFields = useMemo<AiEditableFieldDto[]>(() => {
    const base = (proposal.editableFields || []).map((f) => ({
      ...f,
      label: normalizeFieldLabel(f.key, f.label),
    }));
    const hasCount = base.some((f) => f.key === 'count');
    const previewCount = getMatchedPreviewValue(proposal, 'count');
    if (!hasCount && previewCount !== null) {
      const insertAt = Math.min(2, base.length);
      base.splice(insertAt, 0, {
        key: 'count',
        label: 'Quantity / Count',
        inputType: 'number',
        value: previewCount,
      });
    }
    return base;
  }, [proposal]);

  const savedPhotoLabel = useMemo(
    () =>
      proposal.changes.find((c) => {
        const name = c.field.trim().toLowerCase();
        return name === 'saved photo' || name === 'saved vehicle photo';
      })?.after ?? null,
    [proposal.changes]
  );

  useEffect(() => {
    setIsEditing(false);
    setValidationError(null);
    const initial: Record<string, string> = {};
    for (const f of effectiveEditableFields) {
      const matchedPreview = getMatchedPreviewValue(proposal, f.key, f.label);
      // Prefer the resolved DB value shown in Preview so Edit matches Preview identically
      initial[f.key] = matchedPreview !== null ? matchedPreview : (f.value ?? '');
    }
    setDraftValues(initial);
  }, [proposal.proposalId, effectiveEditableFields, proposal]);

  const canEdit = !proposal.isDestructive && effectiveEditableFields.length > 0;
  const toolKey = (proposal.toolName || '').toLowerCase();
  const useStrictDropdowns = STRICT_SELECT_TOOLS.has(toolKey);

  // Map live TRAMS screen lookups to dropdown / datalist options per field key
  const getFieldLookupOptions = (key: string): { options: DynamicOption[]; emptyLabel: string } | null => {
    if (!lookups) return null;
    switch (key) {
      case 'vehicleTypeName':
      case 'typeName':
      case 'compatibleVehicleType': {
        const list = (lookups.vehicleTypes || []).map((vt) => ({ value: vt.typeName, label: vt.typeName }));
        return list.length > 0 ? { options: list, emptyLabel: '-- All / None --' } : null;
      }
      case 'vehicleNumber': {
        const list = (lookups.vehicles || []).map((v) => {
          const extra = [v.modelName || v.brandName, v.typeName].filter(Boolean).join(' · ');
          return { value: v.vehicleNumber, label: extra ? `${v.vehicleNumber} — ${extra}` : v.vehicleNumber };
        });
        return list.length > 0 ? { options: list, emptyLabel: '-- None / Skip --' } : null;
      }
      case 'implementCategory': {
        const list = (lookups.implementationMasters || [])
          .filter((m) => m.isActive)
          .map((m) => ({
            value: m.implementationName,
            label: m.typeName ? `${m.implementationName} (${m.typeName})` : m.implementationName,
          }));
        return list.length > 0 ? { options: list, emptyLabel: '-- All / None --' } : null;
      }
      case 'implementName': {
        const list = (lookups.implementsList || []).map((i) => ({
          value: i.implementCode,
          label: i.name ? `${i.implementCode} — ${i.name}` : i.implementCode,
        }));
        return list.length > 0 ? { options: list, emptyLabel: '-- None / Skip --' } : null;
      }
      case 'customerName': {
        const list = (lookups.customersList || []).map((c) => ({
          value: c.name,
          label: c.phoneNo ? `${c.name} (${c.phoneNo})` : c.name,
        }));
        return list.length > 0
          ? {
              options: list,
              emptyLabel:
                toolKey === 'create_rate_card' || toolKey === 'update_rate_card'
                  ? 'General (All Customers)'
                  : '-- Select Customer --',
            }
          : null;
      }
      case 'crewName': {
        const list = (lookups.driversList || [])
          .filter((d) => Boolean(d.driverName && d.driverName.trim()))
          .map((d) => {
            const name = d.driverName!.trim();
            return { value: name, label: name };
          });
        return list.length > 0 ? { options: list, emptyLabel: toolKey === 'create_salary_config' ? 'Role Default (All Staff)' : '-- Select Staff --' } : null;
      }
      case 'maintenanceTypeName': {
        const list = (lookups.maintenanceTypes || []).map((m) => ({
          value: m.maintenanceName,
          label: m.maintenanceName,
        }));
        return list.length > 0 ? { options: list, emptyLabel: '-- Select Service Type --' } : null;
      }
      case 'categoryName': {
        const list = (lookups.vehicleCategories || []).map((c) => ({
          value: c.categoryName,
          label: c.categoryName,
        }));
        return list.length > 0 ? { options: list, emptyLabel: '-- Select Category --' } : null;
      }
      case 'brandName': {
        const list = (lookups.vehicleBrands || []).map((b) => ({
          value: b.brandName,
          label: b.brandName,
        }));
        return list.length > 0 ? { options: list, emptyLabel: '-- Select Brand --' } : null;
      }
      case 'fuelName': {
        const list = (lookups.fuelTypes || []).map((f) => ({
          value: f.fuelName,
          label: f.fuelName,
        }));
        return list.length > 0 ? { options: list, emptyLabel: '-- Select Fuel Type --' } : null;
      }
      default:
        return null;
    }
  };

  // Validate editable card values against the real TRAMS screen validation rules before revising
  const validateDraft = (values: Record<string, string>): string | null => {
    const val = (k: string) => (values[k] ?? '').trim();
    const num = (k: string) => {
      const s = val(k);
      if (!s) return null;
      const n = Number(s);
      return Number.isFinite(n) ? n : NaN;
    };

    if (toolKey === 'create_rate_card' || toolKey === 'update_rate_card') {
      if (val('rateCardName').length > 150) return 'Rate Card Name cannot exceed 150 characters.';
      const hasTarget = Boolean(
        val('vehicleTypeName') || val('vehicleNumber') || val('implementCategory') || val('implementName')
      );
      if (!hasTarget) {
        return 'Select at least ONE target: Vehicle Type, Vehicle No., Implement Category, or Implement Asset.';
      }
      const rate = num('ratePerUnit');
      if (rate === null || Number.isNaN(rate) || rate <= 0) {
        return 'Rate / Unit (INR) must be a valid positive number greater than 0.';
      }
      const waiting = num('waitingChargePerHour');
      if (waiting !== null && (Number.isNaN(waiting) || waiting < 0)) {
        return 'Waiting Charge / Hr cannot be negative.';
      }
    } else if (toolKey === 'update_vehicle') {
      if (!val('vehicleNumber')) return 'Vehicle Number is required.';
      const km = num('currentKilometers');
      if (km !== null && (Number.isNaN(km) || km < 0)) return 'Current KM / Hours cannot be negative.';
      const sp = num('topSpeed');
      if (sp !== null && (Number.isNaN(sp) || sp < 0 || sp > 400)) return 'Top speed must be between 0 and 400 km/h.';
      const yr = num('manufacturingYear');
      if (yr !== null && (Number.isNaN(yr) || yr < 1950 || yr > 2100)) return 'Manufacturing year must be between 1950 and 2100.';
    } else if (toolKey === 'create_expense' || toolKey === 'update_expense') {
      if (effectiveEditableFields.some((f) => f.key === 'title') && !val('title')) return 'Expense Title is required.';
      const amt = num('amount');
      if (amt === null || Number.isNaN(amt) || amt <= 0) return 'Amount (INR) must be greater than 0.';
    } else if (toolKey === 'create_job' || toolKey === 'update_job') {
      const qty = num('quantity');
      if (qty !== null && (Number.isNaN(qty) || qty <= 0)) return 'Quantity must be greater than 0.';
      const rate = num('ratePerUnit');
      if (rate !== null && (Number.isNaN(rate) || rate <= 0)) return 'Rate / Unit (INR) must be greater than 0.';
      if (val('jobStartDate') && val('jobEndDate') && val('jobEndDate') < val('jobStartDate')) {
        return 'End Date cannot be earlier than Start Date.';
      }
      const sRead = num('startReading');
      const eRead = num('endReading');
      if (sRead !== null && eRead !== null && !Number.isNaN(sRead) && !Number.isNaN(eRead) && eRead < sRead) {
        return 'End Reading cannot be less than Start Reading.';
      }
    } else if (toolKey === 'create_maintenance_reading') {
      const sRead = num('serviceReading');
      const nRead = num('nextServiceReading');
      if (sRead !== null && nRead !== null && !Number.isNaN(sRead) && !Number.isNaN(nRead) && nRead < sRead) {
        return 'Next Service Reading must be greater than or equal to Service Reading.';
      }
    } else if (toolKey === 'update_vehicle_meter_reading') {
      if (!val('vehicleNumber')) return 'Vehicle No. is required.';
      const read = num('readingValue');
      if (read === null || Number.isNaN(read) || read < 0) return 'Meter Reading must be 0 or greater.';
    } else if (toolKey === 'create_user' || toolKey === 'update_user') {
      if (!val('name')) return 'Full Name is required.';
      const ph = val('phoneNo').replace(/\D/g, '');
      if (val('phoneNo') && ph.length !== 10) return 'Mobile Number must be a valid 10-digit number.';
      const altPh = val('alternatePhoneNo').replace(/\D/g, '');
      if (val('alternatePhoneNo') && altPh.length !== 10) return 'Alternate Phone must be a valid 10-digit number.';
      const yrs = num('experienceYears');
      if (yrs !== null && (Number.isNaN(yrs) || yrs < 0 || yrs > 80)) return 'Experience years must be between 0 and 80.';
    } else if (toolKey === 'create_implement') {
      const cnt = num('count');
      if (cnt !== null && (Number.isNaN(cnt) || cnt < 1 || cnt > 20 || !Number.isInteger(cnt))) {
        return 'Quantity / Count must be a whole number between 1 and 20.';
      }
    }
    return null;
  };

  const updateDraftField = (key: string, value: string) => {
    setValidationError(null);
    setDraftValues((prev) => {
      const next = { ...prev, [key]: value };
      if ((toolKey === 'create_rate_card' || toolKey === 'update_rate_card') && value.trim()) {
        if (key === 'implementName') next.implementCategory = '';
        else if (key === 'implementCategory') next.implementName = '';
        else if (key === 'vehicleNumber') next.vehicleTypeName = '';
        else if (key === 'vehicleTypeName') next.vehicleNumber = '';
      }
      return next;
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateDraft(draftValues);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    const payload: Record<string, string | null> = {};
    for (const f of effectiveEditableFields) {
      const val = (draftValues[f.key] ?? '').trim();
      payload[f.key] = val.length > 0 ? val : null;
    }
    const ok = await onReviseProposal(payload);
    if (ok) setIsEditing(false);
  };

  const isFieldRequiredHint = (key: string): boolean => {
    if (toolKey === 'create_rate_card' || toolKey === 'update_rate_card') return key === 'ratePerUnit' || key === 'unitType';
    if (toolKey === 'update_vehicle') return key === 'vehicleNumber';
    if (toolKey === 'create_expense' || toolKey === 'update_expense') return key === 'title' || key === 'amount';
    if (toolKey === 'update_vehicle_meter_reading') return key === 'vehicleNumber' || key === 'readingValue';
    if (toolKey === 'create_user' || toolKey === 'update_user') return key === 'name';
    return false;
  };

  return (
    <div
      className={`rounded-2xl border-2 p-3 sm:p-4 shadow-card space-y-3 min-w-0 ${
        proposal.isDestructive
          ? 'border-danger/60 bg-danger/5'
          : 'border-orange/70 bg-orange/10'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Badge color={proposal.isDestructive ? 'red' : 'orange'}>
              {proposal.isDestructive ? 'Confirm Deletion' : 'Confirmation Required'}
            </Badge>
            <span className="text-[11px] text-secondary break-words">
              {proposal.companyName}
            </span>
          </div>
          <h3 className="text-sm font-bold text-heading mt-1.5 break-words">{proposal.summary}</h3>
          <p className="text-xs text-secondary mt-0.5 break-words">
            {t('Record')}: <span className="font-semibold text-ink">{proposal.recordLabel}</span> ·{' '}
            {t('Expires')}: {formatShortDateTime(proposal.expiresAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {canEdit && isEditing && (
            <button
              type="button"
              disabled={confirmingProposal || revisingProposal}
              onClick={() => {
                setValidationError(null);
                setIsEditing(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all bg-accent text-accent-ink border-transparent"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('Close Edit')}</span>
            </button>
          )}

          {liveVoiceSupported && !isEditing && (
            <button
              type="button"
              onClick={onToggleInlineVoiceConfirm}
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
                    {proposal.isDestructive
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
      </div>

      {liveTranscript && voiceConfirmArmed && (
        <div className="rounded-xl bg-surface/90 border border-accent-border px-3 py-1.5 text-xs text-heading">
          <span className="text-secondary mr-1.5">{t('Heard')}:</span>“{liveTranscript}”
        </div>
      )}

      {isEditing && effectiveEditableFields.length > 0 ? (
        <form onSubmit={(e) => void handleSaveEdit(e)} className="rounded-xl border border-line bg-surface p-3 space-y-3">
          {validationError && (
            <div className="rounded-lg border border-danger/50 bg-danger/10 px-3 py-2 text-xs font-medium text-danger-text flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{t(validationError)}</span>
            </div>
          )}

          {(toolKey === 'create_rate_card' || toolKey === 'update_rate_card') && (
            <p className="text-[11px] text-secondary">
              {t('Select any ONE target (Vehicle Type, Vehicle No., Implement Category, or Implement Asset) + optional pairing + rate.')}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {effectiveEditableFields.map((field) => {
              const currentVal = draftValues[field.key] ?? '';
              const lookupMeta = getFieldLookupOptions(field.key);
              const isStaticSelect = field.inputType === 'select' && field.options && field.options.length > 0;
              const isStrictLookupSelect = Boolean(lookupMeta && useStrictDropdowns);
              const datalistId = `ai-prop-list-${proposal.proposalId}-${field.key}`;

              // Keep existing value selectable if not yet inside the first 100 loaded rows
              const mergedLookupOptions: DynamicOption[] = lookupMeta
                ? currentVal && !lookupMeta.options.some((o) => o.value.toLowerCase() === currentVal.toLowerCase())
                  ? [{ value: currentVal, label: currentVal }, ...lookupMeta.options]
                  : lookupMeta.options
                : [];

              return (
                <label key={field.key} className="block space-y-1 min-w-0">
                  <span className="text-[11px] font-semibold text-secondary">
                    {t(field.label)}
                    {isFieldRequiredHint(field.key) && <span className="text-danger-text ml-0.5">*</span>}
                  </span>

                  {isStaticSelect ? (
                    <select
                      value={currentVal}
                      onChange={(e) => updateDraftField(field.key, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-input-border bg-input-bg text-xs text-heading focus:outline-none focus:ring-2 focus:ring-accent/40"
                    >
                      <option value="">-- {t('Select')} --</option>
                      {field.options!.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : isStrictLookupSelect ? (
                    <select
                      value={currentVal}
                      onChange={(e) => updateDraftField(field.key, e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-input-border bg-input-bg text-xs text-heading focus:outline-none focus:ring-2 focus:ring-accent/40"
                    >
                      <option value="">{t(lookupMeta!.emptyLabel)}</option>
                      {mergedLookupOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <>
                      <input
                        type={field.inputType === 'number' ? 'number' : field.inputType === 'date' ? 'date' : 'text'}
                        list={lookupMeta ? datalistId : undefined}
                        min={
                          field.key === 'count'
                            ? 1
                            : field.key === 'ratePerUnit' || field.key === 'amount' || field.key === 'quantity'
                              ? 0.01
                              : field.inputType === 'number'
                                ? 0
                                : undefined
                        }
                        max={field.key === 'count' ? 20 : undefined}
                        maxLength={field.key === 'rateCardName' ? 150 : undefined}
                        step={field.key === 'count' ? 1 : field.inputType === 'number' ? 'any' : undefined}
                        value={currentVal}
                        onChange={(e) => updateDraftField(field.key, e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-input-border bg-input-bg text-xs text-heading focus:outline-none focus:ring-2 focus:ring-accent/40"
                      />
                      {lookupMeta && (
                        <datalist id={datalistId}>
                          {lookupMeta.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </datalist>
                      )}
                    </>
                  )}
                </label>
              );
            })}
          </div>
          {savedPhotoLabel && (
            <p className="text-[11px] text-secondary break-words">
              <span className="font-semibold text-heading">{t('Saved Photo')}:</span> {savedPhotoLabel}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-line">
            <Button
              size="sm"
              type="button"
              variant="outline"
              disabled={revisingProposal}
              onClick={() => {
                setValidationError(null);
                setIsEditing(false);
              }}
            >
              {t('Back to Preview')}
            </Button>
            <Button size="sm" type="submit" isLoading={revisingProposal}>
              <Save className="w-3.5 h-3.5" />
              {t('Save Changes & Update Card')}
            </Button>
          </div>
        </form>
      ) : (
        proposal.changes.length > 0 && (
          <div className="rounded-xl border border-line bg-surface overflow-x-auto">
            <table className="w-full min-w-[320px] text-left text-xs border-collapse">
              <thead>
                <tr className="bg-table-subtle border-b border-line text-secondary">
                  <th className="py-1.5 px-2.5 sm:px-3">{t('Field')}</th>
                  <th className="py-1.5 px-2.5 sm:px-3">{t('Before')}</th>
                  <th className="py-1.5 px-2.5 sm:px-3">{t('After')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {proposal.changes.map((ch, idx) => (
                  <tr key={`${ch.field}-${idx}`}>
                    <td className="py-1.5 px-2.5 sm:px-3 font-medium text-heading break-words">{ch.field}</td>
                    <td className="py-1.5 px-2.5 sm:px-3 text-secondary break-words">{ch.before ?? '-'}</td>
                    <td
                      className={`py-1.5 px-2.5 sm:px-3 font-semibold break-words ${
                        proposal.isDestructive ? 'text-danger-text' : 'text-orange-text'
                      }`}
                    >
                      {ch.after ?? '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {!isEditing && (
        <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            className="w-full sm:w-auto justify-center"
            disabled={confirmingProposal || revisingProposal}
            onClick={onCancelProposal}
          >
            {t('Cancel')}
          </Button>
          {canEdit && (
            <Button
              size="sm"
              variant="outline"
              className="w-full sm:w-auto justify-center"
              disabled={confirmingProposal || revisingProposal}
              onClick={() => setIsEditing(true)}
            >
              <Pencil className="w-3.5 h-3.5" />
              {t('Edit Details')}
            </Button>
          )}
          <Button
            size="sm"
            variant={proposal.isDestructive ? 'danger' : 'primary'}
            className={`w-full sm:w-auto justify-center ${proposal.isDestructive ? '' : 'bg-orange hover:bg-orange/90 text-white'}`}
            isLoading={confirmingProposal}
            disabled={revisingProposal}
            onClick={onConfirmProposal}
          >
            <CheckCircle2 className="w-4 h-4" />
            {proposal.isDestructive ? t('Confirm Delete') : t('Confirm & Save Change')}
          </Button>
        </div>
      )}
    </div>
  );
};
