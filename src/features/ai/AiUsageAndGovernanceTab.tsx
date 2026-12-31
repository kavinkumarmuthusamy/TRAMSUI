import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Coins,
  Cpu,
  Globe,
  MessageSquareHeart,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Card, SampleTextField } from '@/components/ui';
import { useTranslation } from '@/hooks/useTranslation';
import { aiService } from '@/services/ai.service';
import { useToastStore } from '@/store';
import type { AiAuditLogDto, AiFeedbackDto, AiKeepAliveStatusDto, AiOpenDataSourceItemDto, AiUsageReportDto } from '@/types';
import { extractErrorMessage } from '@/utils';

interface AiUsageAndGovernanceTabProps {
  canModerateFeedback: boolean;
  canViewAudit: boolean;
  canViewUsage: boolean;
}

function getFeedbackStatusColor(status: number): 'green' | 'red' | 'amber' {
  if (status === 2) return 'green';
  if (status === 3) return 'red';
  return 'amber';
}

function getFeedbackStatusText(item: AiFeedbackDto): string {
  if (item.approvalStatusLabel) return item.approvalStatusLabel;
  if (item.approvalStatus === 2) return 'Approved';
  if (item.approvalStatus === 3) return 'Rejected';
  return 'Pending';
}

function getAuditOutcomeColor(outcome: string): 'green' | 'red' | 'amber' | 'slate' {
  const lower = outcome.toLowerCase();
  if (lower.includes('executed') || lower.includes('approved') || lower.includes('prepared') || lower.includes('success')) {
    return 'green';
  }
  if (lower.includes('denied') || lower.includes('fail') || lower.includes('reject')) {
    return 'red';
  }
  if (lower.includes('stale') || lower.includes('expired') || lower.includes('cancel')) {
    return 'amber';
  }
  return 'slate';
}

export const AiUsageAndGovernanceTab: React.FC<AiUsageAndGovernanceTabProps> = ({
  canModerateFeedback,
  canViewAudit,
  canViewUsage,
}) => {
  const { t } = useTranslation();
  const toast = useToastStore();

  const [days, setDays] = useState<number>(30);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<AiUsageReportDto | null>(null);
  const [feedbackList, setFeedbackList] = useState<AiFeedbackDto[]>([]);
  const [audits, setAudits] = useState<AiAuditLogDto[]>([]);
  const [keepAlive, setKeepAlive] = useState<AiKeepAliveStatusDto | null>(null);
  const [openSources, setOpenSources] = useState<AiOpenDataSourceItemDto[]>([]);
  const [wakingAi, setWakingAi] = useState<boolean>(false);
  const [trainPrompt, setTrainPrompt] = useState<string>('');
  const [trainGuidance, setTrainGuidance] = useState<string>('');
  const [savingTraining, setSavingTraining] = useState<boolean>(false);
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usageData, feedbackData, auditData, healthData, openDataCatalog] = await Promise.all([
        canViewUsage ? aiService.getUsage(days) : Promise.resolve(null),
        aiService.listFeedback(),
        canViewAudit ? aiService.getAudits() : Promise.resolve([]),
        aiService.getHealthStatus().catch(() => null),
        aiService.getOpenDataCatalog().catch(() => []),
      ]);
      setUsage(usageData);
      setFeedbackList(feedbackData);
      setAudits(auditData);
      setOpenSources(openDataCatalog);
      if (healthData) setKeepAlive(healthData);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load AI usage and governance logs.'));
    } finally {
      setLoading(false);
    }
  }, [canViewAudit, canViewUsage, days]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleWakeUpAi = async (probeProvider: boolean) => {
    setWakingAi(true);
    try {
      const res = await aiService.wakeUp(probeProvider);
      if (res.data) setKeepAlive(res.data);
      if (res.data?.isReachable) {
        toast.success(res.data.message || 'TRAMSAI is awake and responding.');
      } else {
        toast.error(res.data?.message || 'TRAMSAI did not respond.');
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to ping TRAMSAI engine.'));
    } finally {
      setWakingAi(false);
    }
  };

  const handleSaveTrainingRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const promptExample = trainPrompt.trim();
    const guidanceRule = trainGuidance.trim();
    if (!promptExample || !guidanceRule) {
      toast.error('Enter both an example user phrase and the AI entry rule.');
      return;
    }
    setSavingTraining(true);
    try {
      const saved = await aiService.createTrainingExample({ promptExample, guidanceRule });
      setFeedbackList((prev) => [saved, ...prev]);
      setTrainPrompt('');
      setTrainGuidance('');
      toast.success('Training rule saved and active for TRAMS AI.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to save training rule.'));
    } finally {
      setSavingTraining(false);
    }
  };

  const handleReviewFeedback = async (feedbackId: number, approve: boolean) => {
    setReviewingId(feedbackId);
    try {
      const updated = await aiService.reviewFeedback(feedbackId, approve);
      setFeedbackList((prev) => prev.map((f) => (f.feedbackId === feedbackId ? updated : f)));
      toast.success(approve ? 'Feedback approved for RAG guidance.' : 'Feedback rejected.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Unable to update feedback status.'));
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-heading">{t('AI Usage, Feedback & Audit Trail')}</h2>
          <p className="text-xs text-secondary">
            {t('Track token spend per model, moderate user corrections before RAG use, and inspect action approvals.')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canViewUsage && (
            <select
              aria-label={t('Usage window')}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="px-3 py-1.5 rounded-lg border border-line bg-surface text-xs font-medium text-ink"
            >
              <option value={7}>{t('Last 7 days')}</option>
              <option value={30}>{t('Last 30 days')}</option>
              <option value={90}>{t('Last 90 days')}</option>
            </select>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            isLoading={loading}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t('Refresh')}
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger-text">
          {error}
        </div>
      )}

      {keepAlive && (
        <Card
          title="AI Engine Keep-Alive & Connection Test"
          subtitle={`Scheduled every ${keepAlive.intervalMinutes} min to prevent free-tier idle sleep`}
          icon={<Activity className="w-4 h-4 text-accent-text" />}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge color={keepAlive.isReachable ? 'green' : keepAlive.status === 'Pending' ? 'amber' : 'red'}>
                {keepAlive.status}
              </Badge>
              <span className="text-secondary">
                {t('Latency')}: <strong className="text-heading">{keepAlive.latencyMs} ms</strong>
              </span>
              <span className="text-secondary">·</span>
              <span className="text-secondary">
                {t('RAG Docs')}: <strong className="text-heading">{keepAlive.ragChunksLoaded}</strong>
              </span>
              <span className="text-secondary">·</span>
              <span className="text-secondary">
                {t('Providers')}:{' '}
                <strong className="text-heading">
                  {keepAlive.enabledProviders.length > 0 ? keepAlive.enabledProviders.join(', ') : t('None')}
                </strong>
              </span>
              {keepAlive.nextScheduledCheckUtc && (
                <>
                  <span className="text-secondary">·</span>
                  <span className="text-secondary">
                    {t('Next Auto Check')}:{' '}
                    <strong className="text-heading">
                      {new Date(keepAlive.nextScheduledCheckUtc).toLocaleTimeString()}
                    </strong>
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                isLoading={wakingAi}
                onClick={() => void handleWakeUpAi(false)}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t('Wake & Ping API')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={wakingAi}
                onClick={() => void handleWakeUpAi(true)}
              >
                <Cpu className="w-3.5 h-3.5" />
                {t('Test Live AI Reply')}
              </Button>
            </div>
          </div>

          {(keepAlive.message || keepAlive.probeReply || keepAlive.fallbackNotice) && (
            <div className="mt-3 rounded-xl border border-line bg-table-subtle/40 px-3 py-2 text-xs text-ink space-y-1">
              {keepAlive.message && <p>{keepAlive.message}</p>}
              {keepAlive.probeReply && (
                <p className="text-secondary">
                  {t('AI Probe')}:{' '}
                  <span className="font-mono text-heading">
                    [{keepAlive.activeProviderKey}/{keepAlive.activeModelName}] {keepAlive.probeReply}
                  </span>
                </p>
              )}
              {keepAlive.fallbackNotice && (
                <p className="text-warning-text">{keepAlive.fallbackNotice}</p>
              )}
            </div>
          )}
        </Card>
      )}

      {openSources.length > 0 && (
        <Card
          title="Live Open-Source Data APIs (0 LLM Tokens)"
          subtitle="Zero-key public APIs integrated directly into TRAMS AI for weather, routing, PIN verification, VIN specs, knowledge, FX & holidays"
          icon={<Globe className="w-4 h-4 text-accent-text" />}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {openSources.map((src) => (
              <div
                key={src.source_id}
                className="rounded-xl border border-line bg-table-subtle/40 p-3 flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-1.5">
                    <p className="font-semibold text-heading leading-snug">{src.name}</p>
                    <Badge color="green">{src.category}</Badge>
                  </div>
                  <p className="text-secondary text-[11px] leading-relaxed">{src.benefit}</p>
                </div>
                <p className="text-[10px] font-mono text-accent-text bg-accent-soft/40 rounded-lg px-2 py-1 truncate" title={src.example_prompt}>
                  {src.example_prompt}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {canViewUsage && usage && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-line bg-surface p-4 shadow-card flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-secondary">{t('AI Requests')}</p>
                <p className="text-2xl font-bold text-heading mt-1">{usage.totalRequests.toLocaleString()}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-accent/10 text-accent-text flex items-center justify-center">
                <Activity className="w-5 h-5" />
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 shadow-card flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-secondary">{t('Total Tokens')}</p>
                <p className="text-2xl font-bold text-heading mt-1">{usage.totalTokens.toLocaleString()}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-info/10 text-info-text flex items-center justify-center">
                <Cpu className="w-5 h-5" />
              </div>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 shadow-card flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-secondary">{t('Estimated Cost (USD)')}</p>
                <p className="text-2xl font-bold text-heading mt-1">
                  ${usage.totalEstimatedCostUsd.toFixed(4)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-full bg-success/10 text-success-text flex items-center justify-center">
                <Coins className="w-5 h-5" />
              </div>
            </div>
          </div>

          <Card
            title="Provider & Model Usage Breakdown"
            subtitle={`Aggregated server telemetry for the last ${days} days`}
            icon={<Cpu className="w-4 h-4 text-accent-text" />}
          >
            {usage.breakdown.length === 0 ? (
              <p className="text-sm text-secondary py-4 text-center">
                {t('No AI requests recorded for this period yet.')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-line text-secondary uppercase tracking-wider text-[11px]">
                      <th className="py-2 pr-3">{t('Provider')}</th>
                      <th className="py-2 px-3">{t('Model')}</th>
                      <th className="py-2 px-3">{t('Purpose')}</th>
                      <th className="py-2 px-3 text-right">{t('Requests')}</th>
                      <th className="py-2 px-3 text-right">{t('Prompt / Completion')}</th>
                      <th className="py-2 px-3 text-right">{t('Total Tokens')}</th>
                      <th className="py-2 px-3 text-right">{t('Avg Latency')}</th>
                      <th className="py-2 pl-3 text-right">{t('Est. Cost')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {usage.breakdown.map((row, idx) => (
                      <tr key={`${row.providerKey}-${row.modelName}-${row.purpose}-${idx}`} className="hover:bg-subtle/40">
                        <td className="py-2.5 pr-3 font-medium text-heading capitalize">
                          {row.providerKey === 'local-cache'
                            ? 'Local Learned AI (0 Token)'
                            : row.providerKey === 'local-inbuilt'
                              ? 'In-Built TRAMS AI (0 Token)'
                              : row.providerKey === 'local'
                                ? 'Local Ollama LLM'
                                : row.providerKey}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-ink">{row.modelName}</td>
                        <td className="py-2.5 px-3">
                          <Badge color="slate">{row.purpose}</Badge>
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold">{row.requestCount}</td>
                        <td className="py-2.5 px-3 text-right text-secondary">
                          {row.promptTokens.toLocaleString()} / {row.completionTokens.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-medium">{row.totalTokens.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right text-secondary">{Math.round(row.avgLatencyMs)} ms</td>
                        <td className="py-2.5 pl-3 text-right font-mono">${row.totalEstimatedCostUsd.toFixed(5)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {canModerateFeedback && (
        <Card
          title="Train AI on Company Entry Rules & Shortcuts"
          subtitle="Teach custom Tanglish/English shortcuts, default categories, or naming rules — active immediately for future AI entries"
          icon={<MessageSquareHeart className="w-4 h-4 text-accent-text" />}
        >
          <form onSubmit={(e) => void handleSaveTrainingRule(e)} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-secondary mb-1">
                  {t('When user says / types (example phrase)')}
                </label>
                <SampleTextField
                  type="text"
                  value={trainPrompt}
                  onChange={(e) => setTrainPrompt(e.target.value)}
                  placeholder="e.g. log fuel 2500 for Express 12674"
                  className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-xs text-heading"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-secondary mb-1">
                  {t('How TRAMS AI should enter / resolve it')}
                </label>
                <SampleTextField
                  type="text"
                  value={trainGuidance}
                  onChange={(e) => setTrainGuidance(e.target.value)}
                  placeholder="e.g. Map Express 12674 under Fuel category (City Pump)"
                  className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-xs text-heading"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" isLoading={savingTraining}>
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('Save & Activate AI Rule')}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card
        title="User Corrections & Feedback"
        subtitle="Only admin-approved corrections are injected into future RAG prompts"
        icon={<MessageSquareHeart className="w-4 h-4 text-accent-text" />}
      >
        {feedbackList.length === 0 ? (
          <p className="text-sm text-secondary py-4 text-center">{t('No feedback submissions yet.')}</p>
        ) : (
          <div className="space-y-3">
            {feedbackList.map((fb) => (
              <div
                key={fb.feedbackId}
                className="rounded-xl border border-line bg-table-subtle/40 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Badge color={getFeedbackStatusColor(fb.approvalStatus)}>
                      {getFeedbackStatusText(fb)}
                    </Badge>
                    <Badge color={fb.rating > 0 ? 'green' : fb.rating < 0 ? 'red' : 'amber'}>
                      {fb.rating > 0 ? t('Helpful (+1)') : fb.rating < 0 ? t('Needs Correction (-1)') : t('Neutral (0)')}
                    </Badge>
                    <span className="text-[11px] text-secondary">
                      #{fb.feedbackId} · {new Date(fb.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {canModerateFeedback && fb.approvalStatus === 1 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={reviewingId === fb.feedbackId}
                        onClick={() => void handleReviewFeedback(fb.feedbackId, true)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-success-text" />
                        {t('Approve')}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={reviewingId === fb.feedbackId}
                        onClick={() => void handleReviewFeedback(fb.feedbackId, false)}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {t('Reject')}
                      </Button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-secondary mb-0.5">{t('User Prompt')}</p>
                    <p className="text-ink bg-surface border border-line rounded-lg p-2 break-words">{fb.userPrompt}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-secondary mb-0.5">{t('Assistant Reply')}</p>
                    <p className="text-ink bg-surface border border-line rounded-lg p-2 break-words line-clamp-4">
                      {fb.assistantResponse}
                    </p>
                  </div>
                </div>

                {fb.correctedGuidance && (
                  <div className="text-xs">
                    <p className="font-semibold text-accent-text mb-0.5">{t('Proposed Correction / Guidance')}</p>
                    <p className="text-heading bg-accent-soft/40 border border-accent-border rounded-lg p-2 break-words">
                      {fb.correctedGuidance}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {canViewAudit && (
        <Card
          title="AI Action Execution Audit"
          subtitle="Immutable server record of AI proposals, permission denials, stale blocks, and commits"
          icon={<ShieldCheck className="w-4 h-4 text-accent-text" />}
        >
          {audits.length === 0 ? (
            <p className="text-sm text-secondary py-4 text-center">{t('No AI audit events recorded yet.')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-line text-secondary uppercase tracking-wider text-[11px]">
                    <th className="py-2 pr-3">{t('Time')}</th>
                    <th className="py-2 px-3">{t('Event')}</th>
                    <th className="py-2 px-3">{t('Tool / Permission')}</th>
                    <th className="py-2 px-3">{t('Target')}</th>
                    <th className="py-2 px-3">{t('Outcome')}</th>
                    <th className="py-2 pl-3">{t('Details')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {audits.map((row) => (
                    <tr key={row.aiAuditLogId} className="hover:bg-subtle/40">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-secondary">
                        {new Date(row.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-heading">{row.eventType}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        {row.toolName} ({row.menuKey}:{row.requiredAction})
                      </td>
                      <td className="py-2.5 px-3 text-secondary">
                        {row.targetEntityType || '-'}
                        {row.targetEntityId ? ` #${row.targetEntityId}` : ''}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge color={getAuditOutcomeColor(row.outcome)}>{row.outcome}</Badge>
                      </td>
                      <td className="py-2.5 pl-3 text-secondary max-w-xs break-words">{row.detail || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
