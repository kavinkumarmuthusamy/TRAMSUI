import React from 'react';
import {
  CheckCircle2,
  Keyboard,
  Mic,
  MicOff,
  Pencil,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { useTranslation } from '@/hooks/useTranslation';
import type {
  AiActionProposalDto,
  AiClarificationOptionDto,
} from '@/types';
import {
  VOICE_PRESET_OPTIONS,
  type AiVoiceOption,
  type AiVoicePreset,
} from './useAiVoiceAssistant';

export type VoiceOverlayPhase =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'confirming'
  | 'clarifying';

interface AiVoiceOverlayProps {
  isOpen: boolean;
  phase: VoiceOverlayPhase;
  language: string;
  languageOptions: ReadonlyArray<{ value: string; label: string; voiceLang: string }>;
  onChangeLanguage: (lang: string) => void;
  liveTranscript: string;
  lastUserPrompt: string;
  lastAssistantReply: string;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  isTtsSupported: boolean;
  availableVoices: AiVoiceOption[];
  selectedVoiceURI: string;
  onChangeVoiceURI: (uri: string) => void;
  voicePreset: AiVoicePreset;
  onChangeVoicePreset: (preset: AiVoicePreset) => void;
  onPreviewVoice: () => void;
  isListening: boolean;
  isSpeaking: boolean;
  voiceSupported: boolean;
  onToggleMic: () => void;
  onStopSpeaking: () => void;
  onClose: () => void;
  pendingProposal: AiActionProposalDto | null;
  confirmingProposal: boolean;
  onConfirmProposal: () => void;
  onCancelProposal: () => void;
  onEditTranscript?: (text: string) => void;
  onEditProposalInChat?: () => void;
  clarificationOptions: AiClarificationOptionDto[];
  onSelectClarification: (value: string) => void;
  voiceError?: string | null;
}

const CENTER_WAVE_BARS = [
  { height: 'h-6', delay: 0.0 },
  { height: 'h-10', delay: 0.14 },
  { height: 'h-14', delay: 0.28 },
  { height: 'h-9', delay: 0.08 },
  { height: 'h-12', delay: 0.22 },
  { height: 'h-7', delay: 0.34 },
  { height: 'h-5', delay: 0.12 },
];

export const AiVoiceOverlay: React.FC<AiVoiceOverlayProps> = ({
  isOpen,
  phase,
  language,
  languageOptions,
  onChangeLanguage,
  liveTranscript,
  lastUserPrompt,
  lastAssistantReply,
  autoSpeak,
  onToggleAutoSpeak,
  isTtsSupported,
  availableVoices,
  selectedVoiceURI,
  onChangeVoiceURI,
  voicePreset,
  onChangeVoicePreset,
  onPreviewVoice,
  isListening,
  isSpeaking,
  voiceSupported,
  onToggleMic,
  onStopSpeaking,
  onClose,
  pendingProposal,
  confirmingProposal,
  onConfirmProposal,
  onCancelProposal,
  onEditTranscript,
  onEditProposalInChat,
  clarificationOptions,
  onSelectClarification,
  voiceError,
}) => {
  const { t } = useTranslation();

  if (!isOpen) return null;

  const isThinking = phase === 'thinking' || confirmingProposal;
  const isActiveWave = isListening || isSpeaking;

  const statusHeadline = (() => {
    if (confirmingProposal) return t('Saving confirmed change...');
    if (phase === 'thinking') return t('Thinking...');
    if (phase === 'speaking' || isSpeaking) return t('Speaking — tap orb to interrupt');
    if (pendingProposal) {
      return pendingProposal.isDestructive
        ? t('Say "Confirm delete" or "Cancel"')
        : t('Say "Confirm" / "Yes" to save, or "Cancel"');
    }
    if (clarificationOptions.length > 0 && isListening) {
      return t('Say "Option 1", "Option 2", or tap below');
    }
    if (isListening) return t('Listening...');
    return t('English · Tamil · Hindi · Tanglish');
  })();

  const actionPillLabel = isThinking
    ? t('Thinking...')
    : isSpeaking
      ? t('Tap to interrupt')
      : isListening
        ? t('Tap to stop')
        : t('Tap to talk');

  const orbStateClass =
    isSpeaking
      ? 'trams-aurora-orb-speaking trams-orb-active scale-[1.06]'
      : isListening
        ? 'trams-aurora-orb-listening trams-orb-active scale-[1.08]'
        : isThinking
          ? 'trams-aurora-orb-thinking trams-orb-active scale-[1.03]'
          : 'hover:scale-[1.04]';

  const lobePalette = isSpeaking
    ? [
        'radial-gradient(circle at 30% 30%, rgba(52,211,153,0.95), transparent 64%)',
        'radial-gradient(circle at 70% 65%, rgba(34,211,238,0.9), transparent 62%)',
        'radial-gradient(circle at 48% 82%, rgba(99,102,241,0.85), transparent 60%)',
      ]
    : isThinking
      ? [
          'radial-gradient(circle at 32% 28%, rgba(167,139,250,0.95), transparent 62%)',
          'radial-gradient(circle at 70% 64%, rgba(56,189,248,0.9), transparent 62%)',
          'radial-gradient(circle at 44% 80%, rgba(251,191,36,0.65), transparent 60%)',
        ]
      : [
          'radial-gradient(circle at 28% 28%, rgba(34,211,238,0.95), transparent 62%)',
          'radial-gradient(circle at 72% 40%, rgba(99,102,241,0.92), transparent 62%)',
          'radial-gradient(circle at 48% 78%, rgba(236,72,153,0.85), transparent 60%)',
        ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('TRAMS AI Voice Studio')}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(14, 116, 144, 0.22) 0%, rgba(15, 23, 42, 0.96) 44%, rgba(3, 7, 18, 0.99) 100%)',
      }}
      className="fixed inset-0 h-[100dvh] z-50 flex flex-col justify-between backdrop-blur-2xl text-white p-3.5 sm:p-6 pb-[max(0.85rem,env(safe-area-inset-bottom))] overflow-y-auto"
    >
      {/* Minimal Glass Top Bar */}
      <div className="max-w-4xl w-full mx-auto flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full trams-aurora-orb trams-orb-mini flex items-center justify-center overflow-hidden shrink-0">
            <span className="trams-orb-lobe trams-orb-lobe-a" style={{ background: lobePalette[0] }} />
            <span className="trams-orb-lobe trams-orb-lobe-b" style={{ background: lobePalette[1] }} />
            <Sparkles className="relative z-10 w-3.5 h-3.5 text-white drop-shadow" />
          </div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold tracking-tight text-white">TRAMS AI</p>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/[0.14] text-[10px] font-medium text-cyan-200">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isListening ? 'bg-cyan-400 animate-pulse' : isSpeaking ? 'bg-emerald-400 animate-pulse' : 'bg-white/60'
                }`}
              />
              {t('Live Voice')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-full">
          <select
            aria-label={t('Voice language')}
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value)}
            style={{ colorScheme: 'dark' }}
            className="px-2.5 py-1.5 sm:px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.14] backdrop-blur-xl text-[11px] sm:text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/70 transition-colors"
          >
            {languageOptions.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                {opt.label}
              </option>
            ))}
          </select>

          {isTtsSupported && (
            <>
              <select
                aria-label={t('Assistant Voice')}
                value={selectedVoiceURI}
                onChange={(e) => onChangeVoiceURI(e.target.value)}
                style={{ colorScheme: 'dark' }}
                className="flex-1 min-w-[100px] sm:flex-initial max-w-[140px] sm:max-w-[170px] px-2.5 py-1.5 sm:px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.14] backdrop-blur-xl text-[11px] sm:text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/70 transition-colors"
              >
                <option value="auto" className="bg-slate-900 text-white">
                  {t('Auto Voice')}
                </option>
                {availableVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI} className="bg-slate-900 text-white">
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>

              <select
                aria-label={t('Voice Tone')}
                value={voicePreset}
                onChange={(e) => onChangeVoicePreset(e.target.value as AiVoicePreset)}
                style={{ colorScheme: 'dark' }}
                className="px-2.5 py-1.5 sm:px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.14] backdrop-blur-xl text-[11px] sm:text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-cyan-400/70 transition-colors"
              >
                {VOICE_PRESET_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value} className="bg-slate-900 text-white">
                    {t(p.label)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onPreviewVoice}
                title={t('Test selected voice')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.14] backdrop-blur-xl text-[11px] sm:text-xs font-medium text-cyan-200 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('Test')}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleAutoSpeak}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-full border backdrop-blur-xl text-[11px] sm:text-xs font-medium transition-colors ${
              autoSpeak
                ? 'bg-cyan-400/20 border-cyan-300/45 text-cyan-100'
                : 'bg-white/[0.07] border-white/[0.14] text-slate-300'
            }`}
          >
            {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{autoSpeak ? t('Replies On') : t('Muted')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close voice mode')}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.16] border border-white/[0.14] backdrop-blur-xl inline-flex items-center justify-center text-white/90 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Luminous Aurora Glass Orb + Clean Pill Action */}
      <div className="max-w-2xl w-full mx-auto my-4 sm:my-8 flex flex-col items-center text-center space-y-5 sm:space-y-6">
        <div className="relative flex flex-col items-center justify-center gap-5">
          <div className="relative flex items-center justify-center w-44 h-44 sm:w-56 sm:h-56">
            {/* Soft feathered atmospheric bloom */}
            <div
              aria-hidden="true"
              className={`absolute inset-2 rounded-full blur-3xl transition-all duration-700 pointer-events-none ${
                isSpeaking
                  ? 'bg-emerald-400/35 scale-110'
                  : isListening
                    ? 'bg-cyan-400/40 scale-[1.15]'
                    : isThinking
                      ? 'bg-violet-500/35 scale-105'
                      : 'bg-indigo-500/25 scale-95'
              }`}
            />

            {/* Delicate expanding pulse rings only when active */}
            {isActiveWave && (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute w-32 h-32 sm:w-40 sm:h-40 rounded-full border pointer-events-none trams-orb-ripple ${
                    isSpeaking ? 'border-emerald-300/40' : 'border-cyan-300/45'
                  }`}
                />
                <span
                  aria-hidden="true"
                  style={{ animationDelay: '1.2s' }}
                  className={`absolute w-32 h-32 sm:w-40 sm:h-40 rounded-full border pointer-events-none trams-orb-ripple ${
                    isSpeaking ? 'border-cyan-300/35' : 'border-violet-300/40'
                  }`}
                />
              </>
            )}

            {/* Fluid Luminous Glass Sphere (NO chunky donut ring, NO cramped inside label) */}
            <button
              type="button"
              onClick={isSpeaking ? onStopSpeaking : onToggleMic}
              disabled={!voiceSupported || confirmingProposal || phase === 'thinking'}
              aria-label={actionPillLabel}
              className={`group trams-aurora-orb w-32 h-32 sm:w-40 sm:h-40 overflow-hidden flex items-center justify-center cursor-pointer transition-all duration-500 ease-out focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/60 disabled:opacity-75 disabled:cursor-not-allowed ${orbStateClass}`}
            >
              {/* Drifting plasma aurora lobes inside the sphere */}
              <span
                aria-hidden="true"
                className="trams-orb-lobe trams-orb-lobe-a"
                style={{ background: lobePalette[0] }}
              />
              <span
                aria-hidden="true"
                className="trams-orb-lobe trams-orb-lobe-b"
                style={{ background: lobePalette[1] }}
              />
              <span
                aria-hidden="true"
                className="trams-orb-lobe trams-orb-lobe-c"
                style={{ background: lobePalette[2] }}
              />

              {/* Subtle top specular glass reflection */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-2 h-10 sm:h-12 rounded-full bg-gradient-to-b from-white/35 via-white/10 to-transparent blur-[2px]"
              />

              {/* Soft inner vignette so icon/bars pop sharply */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(2,6,23,0.18)_0%,rgba(2,6,23,0.34)_75%,rgba(2,6,23,0.62)_100%)]"
              />

              {/* Minimal center symbol: pure waveform when active, crisp Mic when idle, Sparkles when thinking */}
              <span className="relative z-10 flex items-center justify-center">
                {isActiveWave ? (
                  <span className="flex items-center justify-center gap-1.5" aria-hidden="true">
                    {CENTER_WAVE_BARS.map((bar, idx) => (
                      <span
                        key={idx}
                        style={{ animationDelay: `${bar.delay}s` }}
                        className={`w-1 sm:w-[5px] ${bar.height} rounded-full trams-wave-bar bg-white shadow-[0_0_12px_rgba(255,255,255,0.65)]`}
                      />
                    ))}
                  </span>
                ) : isThinking ? (
                  <Sparkles className="w-9 h-9 sm:w-11 sm:h-11 text-white drop-shadow-[0_0_16px_rgba(255,255,255,0.75)] animate-pulse" />
                ) : (
                  <Mic className="w-9 h-9 sm:w-11 sm:h-11 stroke-[1.7] text-white drop-shadow-[0_2px_14px_rgba(255,255,255,0.55)] transition-transform duration-300 group-hover:scale-110" />
                )}
              </span>
            </button>
          </div>

          {/* Spacious Glass Pill CTA & Subtitle Below Orb */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={isSpeaking ? onStopSpeaking : onToggleMic}
              disabled={!voiceSupported || confirmingProposal || phase === 'thinking'}
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-full border backdrop-blur-xl text-xs sm:text-[13px] font-semibold tracking-wide transition-all disabled:opacity-60 ${
                isSpeaking
                  ? 'bg-emerald-400/20 border-emerald-300/45 text-emerald-100 hover:bg-emerald-400/30'
                  : isListening
                    ? 'bg-cyan-400/20 border-cyan-300/50 text-cyan-100 hover:bg-cyan-400/30'
                    : 'bg-white/[0.10] border-white/[0.20] text-white hover:bg-white/[0.16]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isSpeaking
                    ? 'bg-emerald-300 animate-pulse'
                    : isListening
                      ? 'bg-cyan-300 animate-pulse'
                      : isThinking
                        ? 'bg-violet-300 animate-pulse'
                        : 'bg-white/80'
                }`}
              />
              <span>{actionPillLabel}</span>
            </button>
            <p className="text-xs sm:text-sm font-medium text-slate-300/90 tracking-wide">
              {statusHeadline}
            </p>
          </div>
        </div>

        <div className="space-y-2 w-full">
          {(liveTranscript || lastUserPrompt) && (
            <div className="rounded-3xl bg-white/[0.06] border border-white/[0.14] backdrop-blur-xl px-5 py-3.5 text-base sm:text-lg font-medium text-white shadow-[0_8px_30px_rgba(0,0,0,0.3)] flex items-center justify-between gap-3">
              <span className="flex-1 text-left">“{liveTranscript || lastUserPrompt}”</span>
              {!isListening && lastUserPrompt && onEditTranscript && (
                <button
                  type="button"
                  onClick={() => onEditTranscript(lastUserPrompt)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.10] hover:bg-white/[0.18] border border-white/[0.18] text-[11px] font-semibold text-cyan-200 transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{t('Edit')}</span>
                </button>
              )}
            </div>
          )}

          {voiceError && (
            <p className="text-xs font-medium text-rose-200 bg-rose-950/90 border border-rose-400/50 rounded-xl px-3 py-2">
              {voiceError}
            </p>
          )}

          {!voiceSupported && (
            <p className="text-xs font-medium text-amber-100 bg-amber-950/90 border border-amber-400/50 rounded-xl px-3 py-2">
              {t('Live browser speech recognition is unavailable here. Open over HTTPS in Google Chrome, Edge, or Safari with mic access enabled, or switch to Keyboard Chat.')}
            </p>
          )}
        </div>

        {/* Voice Confirmation Card inside Overlay */}
        {pendingProposal && (
          <div
            className={`w-full text-left rounded-2xl border p-4 sm:p-5 backdrop-blur-xl space-y-3 shadow-xl ${
              pendingProposal.isDestructive
                ? 'bg-rose-950/90 border-rose-400/60'
                : 'bg-amber-950/65 border-orange/80'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge color={pendingProposal.isDestructive ? 'red' : 'orange'}>
                  {pendingProposal.isDestructive ? 'Voice Destructive Confirm' : 'Voice Confirmation'}
                </Badge>
                <span className="text-xs text-slate-200 font-mono">
                  {pendingProposal.companyName} · {pendingProposal.recordLabel}
                </span>
              </div>
              {isListening && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  {t('Listening for voice command...')}
                </span>
              )}
            </div>

            <p className="text-sm font-semibold text-white">{pendingProposal.summary}</p>

            {pendingProposal.changes.length > 0 && (
              <div className="rounded-xl border border-white/20 bg-slate-950/90 overflow-x-auto text-xs">
                <table className="w-full min-w-[300px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/15 text-slate-200">
                      <th className="py-1.5 px-3">{t('Field')}</th>
                      <th className="py-1.5 px-3">{t('Before')}</th>
                      <th className="py-1.5 px-3">{t('After')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {pendingProposal.changes.map((c, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-3 font-medium text-slate-100">{c.field}</td>
                        <td className="py-1.5 px-3 text-slate-300">{c.before ?? '-'}</td>
                        <td
                          className={`py-1.5 px-3 font-semibold ${
                            pendingProposal.isDestructive ? 'text-rose-300' : 'text-amber-300'
                          }`}
                        >
                          {c.after ?? '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 pt-1">
              <p className="text-[11px] text-slate-200">
                {pendingProposal.isDestructive
                  ? t('Say "Confirm delete" or tap Confirm Delete below')
                  : t('Say "Confirm" / "Yes" / "Seri" to save, or "Cancel" / "Venaam"')}
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto">
                {!pendingProposal.isDestructive && onEditProposalInChat && (
                  <Button size="sm" variant="secondary" className="flex-1 sm:flex-initial justify-center" disabled={confirmingProposal} onClick={onEditProposalInChat}>
                    <Pencil className="w-3.5 h-3.5" />
                    {t('Edit')}
                  </Button>
                )}
                <Button size="sm" variant="secondary" className="flex-1 sm:flex-initial justify-center" disabled={confirmingProposal} onClick={onCancelProposal}>
                  <XCircle className="w-3.5 h-3.5" />
                  {t('Cancel')}
                </Button>
                <Button
                  size="sm"
                  variant={pendingProposal.isDestructive ? 'danger' : 'primary'}
                  className={`w-full sm:w-auto justify-center ${pendingProposal.isDestructive ? '' : 'bg-orange hover:bg-orange/90 text-white'}`}
                  isLoading={confirmingProposal}
                  onClick={onConfirmProposal}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {pendingProposal.isDestructive ? t('Confirm Delete') : t('Confirm & Save')}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Voice Clarification Chips */}
        {clarificationOptions.length > 0 && !pendingProposal && (
          <div className="w-full text-left rounded-3xl border border-cyan-300/25 bg-white/[0.06] backdrop-blur-xl p-4 space-y-2.5 shadow-lg">
            <p className="text-xs font-medium text-cyan-200">
              {t('Select an option by tapping or saying "Option 1", "Option 2"...')}
            </p>
            <div className="flex flex-wrap gap-2">
              {clarificationOptions.map((opt, idx) => (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  onClick={() => onSelectClarification(opt.value)}
                  className="px-3.5 py-2 rounded-2xl border border-white/[0.16] bg-white/[0.08] hover:bg-cyan-400/20 hover:border-cyan-300/45 text-xs font-medium text-white text-left transition-colors"
                >
                  <span className="text-cyan-300 mr-1.5 font-mono">#{idx + 1}</span>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Assistant Reply Caption */}
        {lastAssistantReply && !pendingProposal && (
          <div className="w-full text-left rounded-3xl bg-white/[0.06] border border-white/[0.14] backdrop-blur-xl px-5 py-3.5 text-sm text-white/95 leading-relaxed max-h-44 overflow-y-auto whitespace-pre-wrap shadow-lg">
            {lastAssistantReply}
          </div>
        )}
      </div>

      {/* Floating Glass Bottom Control Dock */}
      <div className="max-w-2xl w-full mx-auto flex justify-center pb-1">
        <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.07] backdrop-blur-xl p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-transparent hover:bg-white/[0.10] text-xs font-medium text-white/90 transition-colors"
          >
            <Keyboard className="w-4 h-4" />
            <span>{t('Keyboard Chat')}</span>
          </button>

          {voiceSupported && (
            <button
              type="button"
              onClick={onToggleMic}
              disabled={confirmingProposal || phase === 'thinking'}
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold transition-all disabled:opacity-60 ${
                isListening
                  ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-[0_0_24px_rgba(244,63,94,0.45)]'
                  : 'bg-white text-slate-950 hover:bg-cyan-100 shadow-[0_0_24px_rgba(255,255,255,0.28)]'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{isListening ? t('Stop Mic') : t('Speak')}</span>
            </button>
          )}

          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-medium text-amber-100 transition-colors"
            >
              <VolumeX className="w-4 h-4" />
              <span>{t('Mute')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
