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
import { isDarkTheme, usePreferencesStore } from '@/store';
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
  { height: 'h-4', delay: 0.0 },
  { height: 'h-7', delay: 0.14 },
  { height: 'h-11', delay: 0.24 },
  { height: 'h-8', delay: 0.06 },
  { height: 'h-14', delay: 0.18 },
  { height: 'h-9', delay: 0.30 },
  { height: 'h-11', delay: 0.10 },
  { height: 'h-6', delay: 0.22 },
  { height: 'h-4', delay: 0.34 },
];

const DIAL_TICKS = Array.from({ length: 48 }, (_, i) => i);
const EQUALIZER_SPIKES = Array.from({ length: 20 }, (_, i) => i);

/** Unique sculpted microphone glyph with breathing acoustic flanks. */
const SculptedMicGlyph: React.FC = () => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-14 h-14 sm:w-[74px] sm:h-[74px] drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:scale-105"
    aria-hidden="true"
  >
    {/* Subtle side soundwave flanks that breathe gently */}
    <rect
      x="13"
      y="30"
      width="3.6"
      height="16"
      rx="1.8"
      fill="rgb(var(--trams-sidebar-accent))"
      className="trams-mic-flank"
      style={{ animationDelay: '0s' }}
    />
    <rect
      x="20.5"
      y="24"
      width="3.6"
      height="28"
      rx="1.8"
      fill="#FFFFFF"
      fillOpacity="0.82"
      className="trams-mic-flank"
      style={{ animationDelay: '0.35s' }}
    />
    <rect
      x="55.9"
      y="24"
      width="3.6"
      height="28"
      rx="1.8"
      fill="#FFFFFF"
      fillOpacity="0.82"
      className="trams-mic-flank"
      style={{ animationDelay: '0.2s' }}
    />
    <rect
      x="63.4"
      y="30"
      width="3.6"
      height="16"
      rx="1.8"
      fill="rgb(var(--trams-sidebar-accent))"
      className="trams-mic-flank"
      style={{ animationDelay: '0.55s' }}
    />

    {/* Sculpted capsule condenser body */}
    <rect
      x="30"
      y="14"
      width="20"
      height="32"
      rx="10"
      fill="url(#tramsMicCapsule)"
    />
    {/* Precision grille slits */}
    <line x1="34.5" y1="24" x2="45.5" y2="24" stroke="rgb(var(--trams-sidebar-deep))" strokeOpacity="0.32" strokeWidth="2.1" strokeLinecap="round" />
    <line x1="34.5" y1="30" x2="45.5" y2="30" stroke="rgb(var(--trams-sidebar-deep))" strokeOpacity="0.32" strokeWidth="2.1" strokeLinecap="round" />
    <line x1="34.5" y1="36" x2="45.5" y2="36" stroke="rgb(var(--trams-sidebar-deep))" strokeOpacity="0.32" strokeWidth="2.1" strokeLinecap="round" />

    {/* U-shaped cradle arc */}
    <path
      d="M24 38C24 46.8366 31.1634 54 40 54C48.8366 54 56 46.8366 56 38"
      stroke="#FFFFFF"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    {/* Sculpted stem & base */}
    <path
      d="M40 54V63M31 63H49"
      stroke="#FFFFFF"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    <defs>
      <linearGradient id="tramsMicCapsule" x1="30" y1="14" x2="50" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#E2E8F0" />
      </linearGradient>
    </defs>
  </svg>
);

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
  const activeTheme = usePreferencesStore((s) => s.theme);
  const darkTheme = isDarkTheme(activeTheme);

  if (!isOpen) return null;

  const isThinking = phase === 'thinking' || confirmingProposal;
  const isActiveWave = isListening || isSpeaking;
  const activeRgbVar = isSpeaking
    ? 'var(--trams-success)'
    : isThinking
      ? 'var(--trams-sidebar-accent)'
      : 'var(--trams-accent)';

  const statusHeadline = (() => {
    if (confirmingProposal) return t('Saving confirmed change...');
    if (phase === 'thinking') return t('Thinking...');
    if (phase === 'speaking' || isSpeaking) return t('Speaking — tap core to interrupt');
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

  const phaseBadgeLabel = isThinking
    ? t('Processing')
    : isSpeaking
      ? t('Speaking')
      : isListening
        ? t('Listening')
        : t('Live Voice');

  const actionPillLabel = isThinking
    ? t('Thinking...')
    : isSpeaking
      ? t('Tap to interrupt')
      : isListening
        ? t('Tap to stop')
        : t('Tap to talk');

  const coreStateClass = isSpeaking
    ? 'trams-voice-core-speaking trams-voice-core-active trams-orb-active scale-[1.06]'
    : isListening
      ? 'trams-voice-core-listening trams-voice-core-active trams-orb-active scale-[1.08]'
      : isThinking
        ? 'trams-voice-core-thinking trams-voice-core-active trams-orb-active scale-[1.03]'
        : 'hover:scale-[1.04]';

  // Theme-keyed luminous plasma lobes inside the sculpted deep-glass core (always crisp contrast across all 8 themes)
  const lobePalette = isSpeaking
    ? [
        'radial-gradient(circle at 28% 28%, rgb(var(--trams-success) / 0.95), transparent 64%)',
        'radial-gradient(circle at 72% 65%, rgb(var(--trams-sidebar-accent) / 0.85), transparent 62%)',
        'radial-gradient(circle at 46% 84%, rgb(var(--trams-accent) / 0.72), transparent 60%)',
      ]
    : isThinking
      ? [
          'radial-gradient(circle at 30% 26%, rgb(var(--trams-sidebar-accent) / 0.95), transparent 62%)',
          'radial-gradient(circle at 72% 64%, rgb(var(--trams-accent) / 0.88), transparent 62%)',
          'radial-gradient(circle at 45% 82%, rgba(255, 255, 255, 0.34), transparent 60%)',
        ]
      : [
          'radial-gradient(circle at 26% 26%, rgb(var(--trams-accent) / 0.96), transparent 62%)',
          'radial-gradient(circle at 74% 38%, rgb(var(--trams-sidebar-accent) / 0.9), transparent 62%)',
          'radial-gradient(circle at 50% 82%, rgb(var(--trams-sidebar-surface) / 0.85), transparent 60%)',
        ];

  const stageBackground = darkTheme
    ? `radial-gradient(ellipse 68% 58% at 50% 42%, rgb(${activeRgbVar} / 0.24) 0%, rgb(var(--trams-bg)) 56%, rgb(var(--trams-sidebar-deep)) 100%)`
    : `radial-gradient(ellipse 72% 60% at 50% 42%, rgb(${activeRgbVar} / 0.16) 0%, rgba(255, 255, 255, 0) 68%), linear-gradient(180deg, rgb(var(--trams-elevated)) 0%, rgb(var(--trams-bg)) 100%)`;

  const selectClass =
    'w-full sm:w-auto min-w-0 truncate px-2.5 py-1.5 sm:px-3 rounded-full bg-surface/95 hover:bg-surface border border-line hover:border-accent-border text-[11px] sm:text-xs font-medium text-heading shadow-card focus:outline-none focus:ring-2 focus:ring-accent/40 transition-colors';

  return (
    <div
      data-theme={activeTheme}
      role="dialog"
      aria-modal="true"
      aria-label={t('TRAMS AI Voice Studio')}
      style={{
        backgroundColor: 'rgb(var(--trams-bg))',
        backgroundImage: stageBackground,
        colorScheme: darkTheme ? 'dark' : 'light',
      }}
      className="fixed inset-0 h-[100dvh] z-[70] flex flex-col justify-between bg-canvas text-ink p-3 sm:p-6 pb-[max(0.85rem,env(safe-area-inset-bottom))] overflow-y-auto overflow-x-hidden transition-colors duration-300"
    >
      {/* Ambient Theme-Matched Atmospheric Mesh + Subtle Architectural Dot Grid */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="trams-voice-mesh-a absolute -top-24 -left-24 w-[420px] h-[420px] sm:w-[560px] sm:h-[560px] rounded-full blur-3xl"
          style={{
            background: `radial-gradient(circle, rgb(var(--trams-accent) / ${darkTheme ? '0.20' : '0.16'}) 0%, transparent 70%)`,
          }}
        />
        <div
          className="trams-voice-mesh-b absolute -bottom-28 -right-24 w-[420px] h-[420px] sm:w-[580px] sm:h-[580px] rounded-full blur-3xl"
          style={{
            background: `radial-gradient(circle, rgb(var(--trams-sidebar-accent) / ${darkTheme ? '0.20' : '0.18'}) 0%, transparent 70%)`,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle, rgb(var(--trams-heading) / ${darkTheme ? '0.09' : '0.07'}) 1px, transparent 1px)`,
            backgroundSize: '26px 26px',
            maskImage: 'radial-gradient(circle at 50% 46%, black 18%, transparent 74%)',
            WebkitMaskImage: 'radial-gradient(circle at 50% 46%, black 18%, transparent 74%)',
          }}
        />
      </div>

      {/* Minimal Theme-Adaptive Glass Top Bar */}
      <div className="relative z-10 max-w-5xl w-full mx-auto flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2.5 w-full sm:w-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 trams-voice-core trams-orb-mini flex items-center justify-center overflow-hidden shrink-0"
              style={{
                background:
                  'radial-gradient(circle at 30% 24%, rgb(var(--trams-sidebar-surface)) 0%, rgb(var(--trams-sidebar)) 60%, rgb(var(--trams-sidebar-deep)) 100%)',
              }}
            >
              <span className="trams-orb-lobe trams-orb-lobe-a" style={{ background: lobePalette[0] }} />
              <span className="trams-orb-lobe trams-orb-lobe-b" style={{ background: lobePalette[1] }} />
              <Mic className="relative z-10 w-4 h-4 text-white drop-shadow" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm font-bold tracking-tight text-heading whitespace-nowrap">TRAMS AI</p>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-soft/90 border border-accent-border text-[10px] font-semibold text-accent-text backdrop-blur-md whitespace-nowrap shrink-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isSpeaking
                      ? 'bg-success animate-pulse'
                      : isListening
                        ? 'bg-accent animate-pulse'
                        : isThinking
                          ? 'bg-orange animate-pulse'
                          : 'bg-accent'
                  }`}
                />
                {phaseBadgeLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close voice mode')}
            className="sm:hidden w-8 h-8 rounded-full bg-surface/95 hover:bg-subtle border border-line hover:border-line-strong inline-flex items-center justify-center text-heading shadow-card transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-1.5 sm:gap-2 w-full sm:w-auto max-w-full">
          <select
            aria-label={t('Voice language')}
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value)}
            className={selectClass}
          >
            {languageOptions.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-surface text-heading">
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
                className={`${selectClass} sm:max-w-[175px]`}
              >
                <option value="auto" className="bg-surface text-heading">
                  {t('Auto Voice')}
                </option>
                {availableVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI} className="bg-surface text-heading">
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>

              <select
                aria-label={t('Voice Tone')}
                value={voicePreset}
                onChange={(e) => onChangeVoicePreset(e.target.value as AiVoicePreset)}
                className={selectClass}
              >
                {VOICE_PRESET_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value} className="bg-surface text-heading">
                    {t(p.label)}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5 sm:contents">
                <button
                  type="button"
                  onClick={onPreviewVoice}
                  title={t('Test selected voice')}
                  className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-surface/95 hover:bg-accent-soft border border-line hover:border-accent-border text-[11px] sm:text-xs font-medium text-accent-text shadow-card transition-colors whitespace-nowrap"
                >
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('Test')}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAutoSpeak}
                  className={`flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-full border text-[11px] sm:text-xs font-medium shadow-card transition-colors whitespace-nowrap ${
                    autoSpeak
                      ? 'bg-accent-soft border-accent-border text-accent-text'
                      : 'bg-surface/95 border-line text-secondary hover:text-heading'
                  }`}
                >
                  {autoSpeak ? <Volume2 className="w-3.5 h-3.5 shrink-0" /> : <VolumeX className="w-3.5 h-3.5 shrink-0" />}
                  <span className="hidden sm:inline">{autoSpeak ? t('Replies On') : t('Muted')}</span>
                </button>
              </div>
            </>
          )}

          {!isTtsSupported && (
            <button
              type="button"
              onClick={onToggleAutoSpeak}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-full border text-[11px] sm:text-xs font-medium shadow-card transition-colors whitespace-nowrap ${
                autoSpeak
                  ? 'bg-accent-soft border-accent-border text-accent-text'
                  : 'bg-surface/95 border-line text-secondary hover:text-heading'
              }`}
            >
              {autoSpeak ? <Volume2 className="w-3.5 h-3.5 shrink-0" /> : <VolumeX className="w-3.5 h-3.5 shrink-0" />}
              <span>{autoSpeak ? t('Replies On') : t('Muted')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close voice mode')}
            className="hidden sm:inline-flex w-9 h-9 rounded-full bg-surface/95 hover:bg-subtle border border-line hover:border-line-strong items-center justify-center text-heading shadow-card transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Unique Design — Sculpted TRAMS Sonic Compass & Liquid-Aurora Voice Core */}
      <div className="relative z-10 max-w-2xl w-full mx-auto my-3 sm:my-6 flex flex-col items-center text-center space-y-4 sm:space-y-6 shrink-0">
        <div className="relative flex flex-col items-center justify-center gap-4 sm:gap-7">
          <div
            className={`relative flex items-center justify-center w-[216px] h-[216px] sm:w-[292px] sm:h-[292px] ${
              isActiveWave || isThinking ? 'trams-gyro-fast' : ''
            }`}
          >
            {/* Feathered Theme Bloom Halo */}
            <div
              aria-hidden="true"
              className={`absolute inset-4 rounded-full blur-3xl transition-all duration-700 pointer-events-none ${
                isListening ? 'scale-[1.16] opacity-95' : isSpeaking ? 'scale-110 opacity-90' : isThinking ? 'scale-105 opacity-85' : 'scale-95 opacity-60'
              }`}
              style={{
                background: `radial-gradient(circle, rgb(${activeRgbVar} / ${darkTheme ? '0.45' : '0.32'}) 0%, transparent 72%)`,
              }}
            />

            {/* Staggered Sonar Ripples when Active */}
            {isActiveWave && (
              <>
                <span
                  aria-hidden="true"
                  className="absolute w-[156px] h-[156px] sm:w-[192px] sm:h-[192px] rounded-full border pointer-events-none trams-orb-ripple"
                  style={{ borderColor: `rgb(${activeRgbVar} / 0.55)` }}
                />
                <span
                  aria-hidden="true"
                  style={{ animationDelay: '1.2s', borderColor: `rgb(var(--trams-sidebar-accent) / 0.45)` }}
                  className="absolute w-[156px] h-[156px] sm:w-[192px] sm:h-[192px] rounded-full border pointer-events-none trams-orb-ripple"
                />
              </>
            )}

            {/* Static Concentric Reference Tracks + Radial 20-Bar Equalizer Crown */}
            <svg
              viewBox="0 0 320 320"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <circle
                cx="160"
                cy="160"
                r="142"
                fill="none"
                stroke={`rgb(var(--trams-heading) / ${darkTheme ? '0.14' : '0.10'})`}
                strokeWidth="1"
              />
              <circle
                cx="160"
                cy="160"
                r="122"
                fill="none"
                stroke={`rgb(${activeRgbVar} / 0.24)`}
                strokeWidth="1"
                strokeDasharray="3 7"
              />

              {/* 20-Bar Radial Acoustic Equalizer Crown (rotation on outer <g>, scaleY on inner <rect>!) */}
              {EQUALIZER_SPIKES.map((idx) => {
                const angle = idx * 18;
                const baseLen = isActiveWave ? 18 : isThinking ? 11 : 7;
                const delay = (idx % 5) * 0.14;
                return (
                  <g key={idx} transform={`rotate(${angle} 160 160)`}>
                    <rect
                      x="158.1"
                      y={60 - baseLen}
                      width="3.8"
                      height={baseLen}
                      rx="1.9"
                      fill={idx % 2 === 0 ? `rgb(${activeRgbVar})` : 'rgb(var(--trams-sidebar-accent))'}
                      fillOpacity={isActiveWave ? '0.95' : '0.45'}
                      className={isActiveWave || isThinking ? 'trams-radial-spike' : ''}
                      style={{ animationDelay: `${delay}s` }}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Rotating Clockwise Compass Degree Ticks + Orbital Spark (separate SVG = true 50% 50% center!) */}
            <svg
              viewBox="0 0 320 320"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full trams-gyro-cw"
            >
              {DIAL_TICKS.map((idx) => {
                const angle = idx * 7.5;
                const major = idx % 4 === 0;
                return (
                  <line
                    key={idx}
                    x1="160"
                    y1={major ? '11' : '15'}
                    x2="160"
                    y2="21"
                    transform={`rotate(${angle} 160 160)`}
                    stroke={major ? `rgb(${activeRgbVar} / 0.78)` : `rgb(var(--trams-heading) / ${darkTheme ? '0.24' : '0.20'})`}
                    strokeWidth={major ? '2.2' : '1.2'}
                    strokeLinecap="round"
                  />
                );
              })}
              <path
                d="M 160 18 A 142 142 0 0 1 283 89"
                fill="none"
                stroke={`rgb(${activeRgbVar})`}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeOpacity="0.92"
              />
              <circle cx="283" cy="89" r="5" fill={`rgb(${activeRgbVar})`} />
              <circle cx="283" cy="89" r="9.5" fill={`rgb(${activeRgbVar} / 0.28)`} />
            </svg>

            {/* Counter-Rotating Inner Dual Arcs + Secondary Orbital Spark (separate SVG = true 50% 50% center!) */}
            <svg
              viewBox="0 0 320 320"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full trams-gyro-ccw"
            >
              <path
                d="M 55 218 A 122 122 0 0 0 188 279"
                fill="none"
                stroke="rgb(var(--trams-sidebar-accent))"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeOpacity={isActiveWave || isThinking ? '0.95' : '0.68'}
              />
              <path
                d="M 134 41 A 122 122 0 0 1 258 94"
                fill="none"
                stroke={`rgb(${activeRgbVar})`}
                strokeWidth="2"
                strokeLinecap="round"
                strokeOpacity="0.6"
              />
              <circle cx="55" cy="218" r="4" fill="rgb(var(--trams-sidebar-accent))" />
            </svg>

            {/* Sculpted Liquid-Glass Center Medallion (Always high contrast on light & dark themes) */}
            <button
              type="button"
              onClick={isSpeaking ? onStopSpeaking : onToggleMic}
              disabled={!voiceSupported || confirmingProposal || phase === 'thinking'}
              aria-label={actionPillLabel}
              style={{
                background:
                  'radial-gradient(circle at 30% 22%, rgb(var(--trams-sidebar-surface)) 0%, rgb(var(--trams-sidebar)) 56%, rgb(var(--trams-sidebar-deep)) 100%)',
              }}
              className={`group trams-voice-core w-[120px] h-[120px] sm:w-[162px] sm:h-[162px] overflow-hidden flex items-center justify-center cursor-pointer transition-all duration-500 ease-out focus:outline-none focus-visible:ring-4 focus-visible:ring-accent/55 disabled:opacity-75 disabled:cursor-not-allowed ${coreStateClass}`}
            >
              {/* Drifting Theme-Matched Plasma Lobes */}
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

              {/* Sculpted Top Specular Glass Crescent */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 top-2.5 h-9 sm:h-11 rounded-full bg-gradient-to-b from-white/35 via-white/10 to-transparent blur-[2px]"
              />

              {/* Subtle Inner Vignette for Razor-Sharp Glyph Pop */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.08)_0%,rgba(0,0,0,0.28)_72%,rgba(0,0,0,0.58)_100%)]"
              />

              {/* Unique Center Visual: Sculpted Mic / 9-Bar Voiceprint / Spinning Diamond Spark */}
              <span className="relative z-10 flex items-center justify-center">
                {isActiveWave ? (
                  <span className="flex items-center justify-center gap-[5px]" aria-hidden="true">
                    {CENTER_WAVE_BARS.map((bar, idx) => (
                      <span
                        key={idx}
                        style={{ animationDelay: `${bar.delay}s` }}
                        className={`w-[4px] sm:w-[4.5px] ${bar.height} rounded-full trams-wave-bar bg-white shadow-[0_0_12px_rgba(255,255,255,0.75)]`}
                      />
                    ))}
                  </span>
                ) : isThinking ? (
                  <span className="relative flex items-center justify-center">
                    <span
                      aria-hidden="true"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-white/50 rotate-45 animate-spin [animation-duration:6s]"
                    />
                    <Sparkles className="absolute w-9 h-9 sm:w-10 sm:h-10 text-white drop-shadow-[0_0_16px_rgba(255,255,255,0.8)] animate-pulse" />
                  </span>
                ) : (
                  <SculptedMicGlyph />
                )}
              </span>
            </button>
          </div>

          {/* Theme-Keyed Pill Action Button & Subtitle Below the Core */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={isSpeaking ? onStopSpeaking : onToggleMic}
              disabled={!voiceSupported || confirmingProposal || phase === 'thinking'}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full border text-xs sm:text-[13px] font-bold tracking-wide shadow-card-hover transition-all disabled:opacity-60 ${
                isSpeaking
                  ? 'bg-success text-white border-success hover:brightness-105'
                  : isListening
                    ? 'bg-danger text-white border-danger hover:brightness-105'
                    : 'bg-accent text-accent-ink border-accent hover:bg-accent-hover'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isSpeaking || isListening
                    ? 'bg-white animate-pulse'
                    : isThinking
                      ? 'bg-current opacity-80 animate-pulse'
                      : 'bg-current opacity-85'
                }`}
              />
              <span>{actionPillLabel}</span>
            </button>
            <p className="text-xs sm:text-sm font-medium text-secondary tracking-wide">
              {statusHeadline}
            </p>
          </div>
        </div>

        <div className="space-y-2.5 w-full">
          {(liveTranscript || lastUserPrompt) && (
            <div className="rounded-3xl bg-surface/90 border border-line backdrop-blur-xl px-4 sm:px-5 py-3 sm:py-3.5 text-sm sm:text-lg font-medium text-heading shadow-card-hover flex items-center justify-between gap-2.5 overflow-hidden">
              <span className="flex-1 min-w-0 text-left break-words">“{liveTranscript || lastUserPrompt}”</span>
              {!isListening && lastUserPrompt && onEditTranscript && (
                <button
                  type="button"
                  onClick={() => onEditTranscript(lastUserPrompt)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-soft hover:bg-subtle border border-accent-border text-[11px] font-semibold text-accent-text transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{t('Edit')}</span>
                </button>
              )}
            </div>
          )}

          {voiceError && (
            <p className="text-xs font-medium text-danger-text bg-danger/10 border border-danger/40 rounded-xl px-3 py-2">
              {voiceError}
            </p>
          )}

          {!voiceSupported && (
            <p className="text-xs font-medium text-warning-text bg-warning/10 border border-warning/40 rounded-xl px-3 py-2">
              {t('Live browser speech recognition is unavailable here. Open over HTTPS in Google Chrome, Edge, or Safari with mic access enabled, or switch to Keyboard Chat.')}
            </p>
          )}
        </div>

        {/* Voice Confirmation Card inside Overlay */}
        {pendingProposal && (
          <div
            className={`w-full text-left rounded-2xl border p-4 sm:p-5 backdrop-blur-xl space-y-3 shadow-card-hover ${
              pendingProposal.isDestructive
                ? 'bg-danger/10 border-danger/60'
                : 'bg-orange/10 border-orange/70'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge color={pendingProposal.isDestructive ? 'red' : 'orange'}>
                  {pendingProposal.isDestructive ? 'Voice Destructive Confirm' : 'Voice Confirmation'}
                </Badge>
                <span className="text-xs text-secondary font-mono">
                  {pendingProposal.companyName} · {pendingProposal.recordLabel}
                </span>
              </div>
              {isListening && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-success-text">
                  <span className="w-2 h-2 rounded-full bg-success animate-ping" />
                  {t('Listening for voice command...')}
                </span>
              )}
            </div>

            <p className="text-sm font-semibold text-heading">{pendingProposal.summary}</p>

            {pendingProposal.changes.length > 0 && (
              <div className="rounded-xl border border-line bg-surface/95 overflow-x-auto text-xs">
                <table className="w-full min-w-[300px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line bg-table-subtle text-heading">
                      <th className="py-1.5 px-3">{t('Field')}</th>
                      <th className="py-1.5 px-3">{t('Before')}</th>
                      <th className="py-1.5 px-3">{t('After')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {pendingProposal.changes.map((c, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-3 font-medium text-heading">{c.field}</td>
                        <td className="py-1.5 px-3 text-secondary">{c.before ?? '-'}</td>
                        <td
                          className={`py-1.5 px-3 font-semibold ${
                            pendingProposal.isDestructive ? 'text-danger-text' : 'text-orange-text'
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
              <p className="text-[11px] text-secondary">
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
          <div className="w-full text-left rounded-3xl border border-accent-border bg-surface/85 backdrop-blur-xl p-4 space-y-2.5 shadow-card-hover">
            <p className="text-xs font-medium text-accent-text">
              {t('Select an option by tapping or saying "Option 1", "Option 2"...')}
            </p>
            <div className="flex flex-wrap gap-2">
              {clarificationOptions.map((opt, idx) => (
                <button
                  key={`${opt.value}-${idx}`}
                  type="button"
                  onClick={() => onSelectClarification(opt.value)}
                  className="px-3.5 py-2 rounded-2xl border border-line bg-elevated hover:bg-accent-soft hover:border-accent-border text-xs font-medium text-heading text-left transition-colors"
                >
                  <span className="text-accent-text mr-1.5 font-mono font-bold">#{idx + 1}</span>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Assistant Reply Caption */}
        {lastAssistantReply && !pendingProposal && (
          <div className="w-full text-left rounded-3xl bg-surface/90 border border-line backdrop-blur-xl px-4 sm:px-5 py-3 sm:py-3.5 text-xs sm:text-sm text-ink leading-relaxed max-h-40 sm:max-h-44 overflow-y-auto whitespace-pre-wrap break-words shadow-card-hover">
            {lastAssistantReply}
          </div>
        )}
      </div>

      {/* Theme-Adaptive Floating Glass Bottom Control Dock */}
      <div className="relative z-10 max-w-2xl w-full mx-auto flex justify-center pt-1 pb-1 shrink-0">
        <div className="inline-flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-full rounded-3xl sm:rounded-full border border-line bg-surface/90 backdrop-blur-xl p-1.5 shadow-card-hover">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 rounded-full bg-transparent hover:bg-subtle text-xs font-medium text-heading whitespace-nowrap transition-colors"
          >
            <Keyboard className="w-4 h-4 shrink-0" />
            <span>{t('Keyboard Chat')}</span>
          </button>

          {voiceSupported && (
            <button
              type="button"
              onClick={onToggleMic}
              disabled={confirmingProposal || phase === 'thinking'}
              className={`inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all disabled:opacity-60 ${
                isListening
                  ? 'bg-danger hover:brightness-105 text-white shadow-[0_0_22px_rgb(var(--trams-danger)/0.4)]'
                  : 'bg-accent hover:bg-accent-hover text-accent-ink shadow-[0_0_22px_rgb(var(--trams-accent)/0.32)]'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4 shrink-0" /> : <Mic className="w-4 h-4 shrink-0" />}
              <span>{isListening ? t('Stop Mic') : t('Speak')}</span>
            </button>
          )}

          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 rounded-full bg-warning/15 hover:bg-warning/25 border border-warning/45 text-xs font-semibold text-warning-text whitespace-nowrap transition-colors"
            >
              <VolumeX className="w-4 h-4 shrink-0" />
              <span>{t('Mute')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
