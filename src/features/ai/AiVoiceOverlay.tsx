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

const WAVE_BAR_DELAYS = [0, 0.12, 0.24, 0.08, 0.32, 0.16, 0.28, 0.04, 0.2];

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

  const statusHeadline = (() => {
    if (confirmingProposal) return t('Executing confirmed change...');
    if (phase === 'thinking') return t('Thinking...');
    if (phase === 'speaking' || isSpeaking) return t('Speaking...');
    if (pendingProposal) {
      return pendingProposal.isDestructive
        ? t('Say "Confirm delete" or "Cancel"')
        : t('Say "Confirm" / "Yes" to save, or "Cancel"');
    }
    if (clarificationOptions.length > 0 && isListening) {
      return t('Say "Option 1", "Option 2", or tap below');
    }
    if (isListening) return t('Listening...');
    return t('Tap the orb and speak in English, Tamil, Hindi or Tanglish');
  })();

  const orbClass =
    phase === 'speaking' || isSpeaking
      ? 'trams-siri-orb-speaking scale-105'
      : isListening
        ? 'trams-siri-orb trams-siri-orb-listening scale-110'
        : phase === 'thinking'
          ? 'trams-siri-orb trams-siri-orb-listening opacity-90'
          : 'trams-siri-orb opacity-85 hover:opacity-100';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('TRAMS AI Voice Studio')}
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.97)' }}
      className="fixed inset-0 h-[100dvh] z-50 flex flex-col justify-between bg-slate-950/[0.97] backdrop-blur-2xl text-white p-3 sm:p-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] overflow-y-auto"
    >
      {/* Top Bar */}
      <div className="max-w-4xl w-full mx-auto flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full trams-siri-orb flex items-center justify-center shadow-lg">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight flex items-center gap-2 text-white">
              <span>TRAMS AI Live</span>
              <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-white/25 text-[10px] font-medium text-cyan-300">
                {t('Hands-Free Voice')}
              </span>
            </p>
            <p className="text-[11px] text-slate-200">
              {t('Apple Siri & Gemini-style hands-free voice workspace')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 max-w-full">
          <select
            aria-label={t('Voice language')}
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value)}
            style={{ colorScheme: 'dark' }}
            className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-slate-900 border border-white/25 text-[11px] sm:text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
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
                className="flex-1 min-w-[100px] sm:flex-initial max-w-[140px] sm:max-w-[170px] px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-slate-900 border border-white/25 text-[11px] sm:text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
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
                className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full bg-slate-900 border border-white/25 text-[11px] sm:text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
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
                className="inline-flex items-center gap-1 px-2.5 py-1 sm:py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 border border-white/25 text-[11px] sm:text-xs font-semibold text-cyan-300 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('Test')}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleAutoSpeak}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full border text-[11px] sm:text-xs font-semibold transition-colors ${
              autoSpeak
                ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                : 'bg-slate-900 border-white/25 text-slate-200'
            }`}
          >
            {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {autoSpeak ? t('Voice Replies On') : t('Muted')}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close voice mode')}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-900 hover:bg-slate-800 border border-white/25 inline-flex items-center justify-center text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Interactive Orb + Captions + Voice Confirmation Card */}
      <div className="max-w-2xl w-full mx-auto my-3 sm:my-6 flex flex-col items-center text-center space-y-4 sm:space-y-6">
        <div className="relative flex items-center justify-center">
          {/* Outer atmospheric glow */}
          <div
            aria-hidden="true"
            className={`absolute w-36 h-36 sm:w-64 sm:h-64 rounded-full blur-3xl transition-all duration-500 pointer-events-none ${
              isSpeaking
                ? 'bg-emerald-500/35 scale-110'
                : isListening
                  ? 'bg-cyan-500/40 scale-110'
                  : 'bg-indigo-500/25 scale-95'
            }`}
          />

          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onToggleMic}
            disabled={!voiceSupported || confirmingProposal || phase === 'thinking'}
            aria-label={isListening ? t('Stop listening') : t('Start listening')}
            className={`relative w-24 h-24 sm:w-40 sm:h-40 rounded-full flex items-center justify-center shadow-[0_0_60px_rgba(34,211,238,0.45)] transition-all duration-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 ${orbClass}`}
          >
            <span className="w-[72px] h-[72px] sm:w-28 sm:h-28 rounded-full bg-slate-950/85 backdrop-blur-md border border-white/30 flex flex-col items-center justify-center gap-1 sm:gap-1.5">
              {isSpeaking ? (
                <Volume2 className="w-6 h-6 sm:w-8 sm:h-8 text-emerald-300 animate-pulse" />
              ) : isListening ? (
                <Mic className="w-6 h-6 sm:w-8 sm:h-8 text-cyan-300" />
              ) : (
                <Mic className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
              )}
              <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-white">
                {isSpeaking ? t('Tap to interrupt') : isListening ? t('Tap to stop') : t('Tap to talk')}
              </span>
            </span>
          </button>
        </div>

        {/* Equalizer Wave Bars */}
        <div className="h-8 flex items-center justify-center gap-1.5" aria-hidden="true">
          {WAVE_BAR_DELAYS.map((delay, idx) => (
            <span
              key={idx}
              style={
                isListening || isSpeaking || phase === 'thinking'
                  ? { animationDelay: `${delay}s` }
                  : undefined
              }
              className={`w-1.5 rounded-full transition-all duration-200 ${
                isListening || isSpeaking || phase === 'thinking'
                  ? 'h-7 trams-wave-bar bg-gradient-to-t from-cyan-400 via-blue-400 to-purple-400'
                  : 'h-2 bg-white/30'
              }`}
            />
          ))}
        </div>

        <div className="space-y-2 w-full">
          <p className="text-sm font-semibold text-cyan-300 tracking-wide">{statusHeadline}</p>

          {(liveTranscript || lastUserPrompt) && (
            <div className="rounded-2xl bg-slate-900/95 border border-white/25 px-4 py-3 text-base sm:text-lg font-medium text-white shadow-lg flex items-center justify-between gap-3">
              <span className="flex-1 text-left">“{liveTranscript || lastUserPrompt}”</span>
              {!isListening && lastUserPrompt && onEditTranscript && (
                <button
                  type="button"
                  onClick={() => onEditTranscript(lastUserPrompt)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-[11px] font-semibold text-cyan-200 transition-colors"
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
          <div className="w-full text-left rounded-2xl border border-cyan-400/35 bg-slate-900/95 p-4 space-y-2.5 shadow-lg">
            <p className="text-xs font-semibold text-cyan-300">
              {t('Select an option by tapping or saying "Option 1", "Option 2"...')}
            </p>
            <div className="flex flex-wrap gap-2">
              {clarificationOptions.map((opt, idx) => (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  onClick={() => onSelectClarification(opt.value)}
                  className="px-3 py-2 rounded-xl border border-cyan-400/45 bg-cyan-950/75 hover:bg-cyan-900/80 text-xs font-semibold text-white text-left transition-colors"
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
          <div className="w-full text-left rounded-2xl bg-slate-900/95 border border-white/25 px-4 py-3.5 text-sm text-white leading-relaxed max-h-44 overflow-y-auto whitespace-pre-wrap shadow-lg">
            {lastAssistantReply}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="max-w-2xl w-full mx-auto flex flex-wrap items-center justify-center gap-3 pb-1">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 border border-white/25 text-xs font-semibold text-white transition-colors"
        >
          <Keyboard className="w-4 h-4" />
          {t('Switch to Keyboard Chat')}
        </button>

        {voiceSupported && (
          <button
            type="button"
            onClick={onToggleMic}
            disabled={confirmingProposal || phase === 'thinking'}
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold border transition-colors ${
              isListening
                ? 'bg-rose-600 hover:bg-rose-500 border-rose-300/60 text-white'
                : 'bg-cyan-400 hover:bg-cyan-300 border-cyan-200 text-slate-950'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {isListening ? t('Stop Mic') : t('Speak Again')}
          </button>
        )}

        {isSpeaking && (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-950/90 hover:bg-amber-900 border border-amber-400/50 text-xs font-semibold text-amber-200 transition-colors"
          >
            <VolumeX className="w-4 h-4" />
            {t('Mute Reply')}
          </button>
        )}
      </div>
    </div>
  );
};
