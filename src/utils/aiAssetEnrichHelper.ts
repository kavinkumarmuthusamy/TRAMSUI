import { aiService } from '@/services/ai.service';
import type {
  AiAssetEnrichResponseDto,
  FuelTypeDto,
  ImplementationMasterDto,
  VehicleBrandDto,
  VehicleTypeDto,
} from '@/types';

export const FUEL_COMBINATION_OPTIONS = [
  'Diesel',
  'Petrol',
  'Electric',
  'CNG',
  'LPG',
  'Petrol + CNG',
  'Petrol + LPG',
  'Petrol + Electric',
  'Diesel + Electric',
] as const;

export const PLATE_COLOR_OPTIONS = [
  { value: '', label: 'Auto Detect' },
  { value: 'White', label: 'White (Private / Agri)' },
  { value: 'Yellow', label: 'Yellow (Commercial)' },
  { value: 'Green', label: 'Green (Electric EV)' },
  { value: 'Black', label: 'Black (Self-Drive Rental)' },
  { value: 'Red', label: 'Red (Temporary / Dealer)' },
] as const;

export function isEmptyFormValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') return val.trim() === '';
  return false;
}

const _pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function waitDebouncedKey(key: string, delayMs = 480): Promise<boolean> {
  const prev = _pendingTimers.get(key);
  if (prev) clearTimeout(prev);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (_pendingTimers.get(key) === timer) {
        _pendingTimers.delete(key);
        resolve(true);
      } else {
        resolve(false);
      }
    }, delayMs);
    _pendingTimers.set(key, timer);
  });
}

function findMasterIdByName<T>(
  list: T[],
  getId: (item: T) => number,
  getName: (item: T) => string,
  targetName: string | null | undefined,
  allowSubstring = true
): number | undefined {
  if (!targetName || !targetName.trim()) return undefined;
  const target = targetName.trim().toLowerCase();
  const exact = list.find((item) => getName(item).trim().toLowerCase() === target);
  if (exact) return getId(exact);

  const isCombined = target.includes('+') || target.includes('/') || target.includes('hybrid');
  if (isCombined || !allowSubstring) return undefined;

  const partial = list.find((item) => {
    const n = getName(item).trim().toLowerCase();
    const nComb = n.includes('+') || n.includes('/');
    if (nComb) return false;
    return n.includes(target) || target.includes(n);
  });
  return partial ? getId(partial) : undefined;
}

export async function runVehicleFormAiEnrich(params: {
  debounceKey: string;
  triggerField: 'vehicleNumber' | 'modelName';
  triggerValue: string;
  form: Record<string, unknown>;
  types: VehicleTypeDto[];
  brands: VehicleBrandDto[];
  fuels: FuelTypeDto[];
  onEnriched?: (res: AiAssetEnrichResponseDto, missingMasterHints: string[]) => void;
}): Promise<((curr: Record<string, unknown>) => Record<string, unknown>) | undefined> {
  const { debounceKey, triggerField, triggerValue, form, types, brands, fuels, onEnriched } = params;
  const clean = (triggerValue || '').trim();
  if (triggerField === 'vehicleNumber' && clean.replace(/[^A-Za-z0-9]/g, '').length < 6) return undefined;
  if (triggerField === 'modelName' && clean.length < 3) return undefined;

  const shouldProceed = await waitDebouncedKey(debounceKey, 500);
  if (!shouldProceed) return undefined;

  const existingBrand = brands.find((b) => String(b.vehicleBrandId) === String(form.vehicleBrandId ?? ''))?.brandName;
  const existingType = types.find((t) => String(t.vehicleTypeId) === String(form.vehicleTypeId ?? ''))?.typeName;
  const existingFuel = fuels.find((f) => String(f.fuelTypeId) === String(form.fuelTypeId ?? ''))?.fuelName;

  const plateStr = triggerField === 'vehicleNumber' ? clean : String(form.vehicleNumber ?? '').trim();
  const modelStr = triggerField === 'modelName' ? clean : String(form.modelName ?? '').trim();
  const combinedQuery = [existingBrand, modelStr, plateStr].filter(Boolean).join(' ');
  if (combinedQuery.length < 3) return undefined;

  const res = await aiService.enrichAssetSpecs({
    assetKind: 'vehicle',
    query: combinedQuery,
    vehicleNumber: plateStr || undefined,
    brandName: existingBrand,
    modelName: modelStr || undefined,
    vehicleTypeName: existingType,
    fuelName: existingFuel,
    useMultiAi: true,
  });

  const missingHints: string[] = [];
  const typeId =
    res.matchedVehicleTypeId ??
    findMasterIdByName(types, (t) => t.vehicleTypeId, (t) => t.typeName, res.vehicleTypeName);
  if (!typeId && res.vehicleTypeName) missingHints.push(`Vehicle Type "${res.vehicleTypeName}"`);

  const brandId =
    res.matchedVehicleBrandId ??
    findMasterIdByName(brands, (b) => b.vehicleBrandId, (b) => b.brandName, res.brandName);
  if (!brandId && res.brandName) missingHints.push(`Brand "${res.brandName}"`);

  const fuelId =
    res.matchedFuelTypeId ??
    findMasterIdByName(fuels, (f) => f.fuelTypeId, (f) => f.fuelName, res.fuelTypeName);
  if (!fuelId && res.fuelTypeName) missingHints.push(`Fuel Type "${res.fuelTypeName}"`);

  onEnriched?.(res, missingHints);

  return (curr) => {
    const patch: Record<string, unknown> = {};
    if (isEmptyFormValue(curr.vehicleTypeId) && typeId) patch.vehicleTypeId = typeId;
    if (isEmptyFormValue(curr.vehicleBrandId) && brandId) patch.vehicleBrandId = brandId;
    if (isEmptyFormValue(curr.fuelTypeId) && fuelId) patch.fuelTypeId = fuelId;
    if (isEmptyFormValue(curr.modelName) && res.modelName) patch.modelName = res.modelName;
    if (isEmptyFormValue(curr.topSpeed) && res.recommendedTopSpeed != null) patch.topSpeed = res.recommendedTopSpeed;
    if (isEmptyFormValue(curr.manufacturingYear) && res.manufacturingYearHint != null) {
      patch.manufacturingYear = res.manufacturingYearHint;
    }
    if (curr.isImplement !== true && res.supportsImplements === true) patch.isImplement = true;
    if (isEmptyFormValue(curr.description) && res.description) patch.description = res.description;
    return patch;
  };
}

export async function runImplementFormAiEnrich(params: {
  debounceKey: string;
  implementName: string;
  masters: ImplementationMasterDto[];
  onEnriched?: (res: AiAssetEnrichResponseDto) => void;
}): Promise<((curr: Record<string, unknown>) => Record<string, unknown>) | undefined> {
  const { debounceKey, implementName, masters, onEnriched } = params;
  const clean = (implementName || '').trim();
  if (clean.length < 3) return undefined;

  const shouldProceed = await waitDebouncedKey(debounceKey, 500);
  if (!shouldProceed) return undefined;

  const res = await aiService.enrichAssetSpecs({
    assetKind: 'implement',
    query: clean,
    implementName: clean,
    useMultiAi: true,
  });

  const masterId =
    res.matchedImplementationMasterId ??
    findMasterIdByName(
      masters,
      (m) => m.implementationMasterId,
      (m) => m.implementationName,
      res.implementCategory
    );

  onEnriched?.(res);

  return (curr) => {
    const patch: Record<string, unknown> = {};
    if (isEmptyFormValue(curr.implementMasterId) && masterId) patch.implementMasterId = masterId;
    if (isEmptyFormValue(curr.description) && res.description) patch.description = res.description;
    return patch;
  };
}
