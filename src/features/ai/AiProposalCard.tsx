import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Mic, Pencil, Save, X } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { useTranslation } from '@/hooks/useTranslation';
import { formatShortDateTime } from '@/utils';
import type { AiActionProposalDto, AiEditableFieldDto } from '@/types';

const stripMasterSuffix = (val?: string | null): string =>
  (val ?? '').replace(/\s*\((?:new(?:\s+master)?)\)\s*$/i, '').trim();

const normalizeFieldLabel = (key: string, label: string): string => {
  if (key === 'implementCategory' && label.toLowerCase() === 'implementation master') {
    return 'Category';
  }
  if (key === 'compatibleVehicleType' && label.toLowerCase() === 'compatible vehicle type') {
    return 'Compatible Vehicle';
  }
  return label;
};

const getMatchedPreviewValue = (proposal: AiActionProposalDto, key: string): string | null => {
  const findChange = (...fieldNames: string[]) =>
    proposal.changes.find((c) => fieldNames.some((n) => c.field.trim().toLowerCase() === n.toLowerCase()))?.after;

  const ownStatus = findChange('Ownership / Status');
  const [ownPart, statusPart] = (ownStatus ?? '').split('/').map((s) => s.trim());

  switch (key) {
    case 'implementCategory':
      return stripMasterSuffix(findChange('Category')) || null;
    case 'categoryName':
      return stripMasterSuffix(findChange('Category')) || null;
    case 'typeName':
      return stripMasterSuffix(findChange('Vehicle Type')) || null;
    case 'brandName':
      return stripMasterSuffix(findChange('Brand')) || null;
    case 'fuelName':
      return stripMasterSuffix(findChange('Fuel Type')) || null;
    case 'count': {
      const qty = findChange('Quantity / Count');
      return qty && /^\d+$/.test(qty.trim()) ? qty.trim() : null;
    }
    case 'ownershipType':
      return ownPart || null;
    case 'status':
    case 'vehicleStatus':
      return statusPart || null;
    default:
      return null;
  }
};

interface AiProposalCardProps {
  proposal: AiActionProposalDto;
  confirmingProposal: boolean;
  revisingProposal: boolean;
  liveVoiceSupported: boolean;
  isLiveListening: boolean;
  voiceConfirmArmed: boolean;
  liveTranscript: string;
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
  onToggleInlineVoiceConfirm,
  onReviseProposal,
  onConfirmProposal,
  onCancelProposal,
}) => {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});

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
    const initial: Record<string, string> = {};
    for (const f of effectiveEditableFields) {
      const matchedPreview = getMatchedPreviewValue(proposal, f.key);
      // Prefer the resolved DB value shown in Preview so Edit matches Preview identically
      initial[f.key] = matchedPreview ?? f.value ?? '';
    }
    setDraftValues(initial);
  }, [proposal.proposalId, effectiveEditableFields, proposal]);

  const canEdit = !proposal.isDestructive && effectiveEditableFields.length > 0;

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, string | null> = {};
    for (const f of effectiveEditableFields) {
      const val = (draftValues[f.key] ?? '').trim();
      payload[f.key] = val.length > 0 ? val : null;
    }
    const ok = await onReviseProposal(payload);
    if (ok) setIsEditing(false);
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
              onClick={() => setIsEditing(false)}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {effectiveEditableFields.map((field) => (
              <label key={field.key} className="block space-y-1">
                <span className="text-[11px] font-semibold text-secondary">{t(field.label)}</span>
                {field.inputType === 'select' && field.options && field.options.length > 0 ? (
                  <select
                    value={draftValues[field.key] ?? ''}
                    onChange={(e) => setDraftValues((p) => ({ ...p, [field.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-input-border bg-input-bg text-xs text-heading focus:outline-none focus:ring-2 focus:ring-accent/40"
                  >
                    <option value="">-- {t('Select')} --</option>
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.inputType === 'number' ? 'number' : field.inputType === 'date' ? 'date' : 'text'}
                    min={field.key === 'count' ? 1 : undefined}
                    max={field.key === 'count' ? 20 : undefined}
                    step={field.key === 'count' ? 1 : field.inputType === 'number' ? 'any' : undefined}
                    value={draftValues[field.key] ?? ''}
                    onChange={(e) => setDraftValues((p) => ({ ...p, [field.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-input-border bg-input-bg text-xs text-heading focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                )}
              </label>
            ))}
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
              onClick={() => setIsEditing(false)}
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
