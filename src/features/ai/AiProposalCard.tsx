import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mic, Pencil, Save, X } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { useTranslation } from '@/hooks/useTranslation';
import type { AiActionProposalDto } from '@/types';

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

  useEffect(() => {
    setIsEditing(false);
    const initial: Record<string, string> = {};
    for (const f of proposal.editableFields || []) {
      initial[f.key] = f.value ?? '';
    }
    setDraftValues(initial);
  }, [proposal.proposalId, proposal.editableFields]);

  const canEdit = !proposal.isDestructive && (proposal.editableFields?.length ?? 0) > 0;

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, string | null> = {};
    for (const f of proposal.editableFields || []) {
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
            <span className="text-[11px] font-mono text-secondary break-all sm:break-normal">
              {proposal.companyName} · {proposal.menuKey}:{proposal.requiredAction}
            </span>
          </div>
          <h3 className="text-sm font-bold text-heading mt-1.5 break-words">{proposal.summary}</h3>
          <p className="text-xs text-secondary mt-0.5 break-words">
            {t('Record')}: <span className="font-semibold text-ink">{proposal.recordLabel}</span> ·{' '}
            {t('Expires')}: {new Date(proposal.expiresAt).toLocaleTimeString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {canEdit && (
            <button
              type="button"
              disabled={confirmingProposal || revisingProposal}
              onClick={() => setIsEditing((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                isEditing
                  ? 'bg-accent text-accent-ink border-transparent'
                  : 'bg-surface border-line hover:border-accent text-heading'
              }`}
            >
              {isEditing ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5 text-accent-text" />}
              <span>{isEditing ? t('Close Edit') : t('Edit Details')}</span>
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

      {isEditing && proposal.editableFields && proposal.editableFields.length > 0 ? (
        <form onSubmit={(e) => void handleSaveEdit(e)} className="rounded-xl border border-line bg-surface p-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {proposal.editableFields.map((field) => (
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
                    step={field.inputType === 'number' ? 'any' : undefined}
                    value={draftValues[field.key] ?? ''}
                    onChange={(e) => setDraftValues((p) => ({ ...p, [field.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-input-border bg-input-bg text-xs text-heading focus:outline-none focus:ring-2 focus:ring-accent/40"
                  />
                )}
              </label>
            ))}
          </div>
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
              {t('Edit')}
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
