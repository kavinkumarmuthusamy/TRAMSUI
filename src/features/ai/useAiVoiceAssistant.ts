import { useCallback, useEffect, useRef, useState } from 'react';
import type { AiClarificationOptionDto } from '@/types';

export type VoiceDecision = 'confirm' | 'cancel' | null;

const CANCEL_PHRASES = [
  'cancel',
  'stop',
  'abort',
  'reject',
  'decline',
  'never mind',
  'nevermind',
  'do not save',
  "don't save",
  'no',
  'nope',
  'venam',
  'venaam',
  'vendam',
  'illa',
  'illai',
  'niruthu',
  'வேண்டாம்',
  'இல்லை',
  'नहीं',
  'रद्द',
];

const DESTRUCTIVE_CONFIRM_PHRASES = [
  'confirm delete',
  'yes delete',
  'delete it',
  'confirm deletion',
  'confirm remove',
  'proceed delete',
  'delete confirm',
  'thooku confirm',
  'நீக்கு உறுதி',
];

const NORMAL_CONFIRM_PHRASES = [
  'confirm',
  'yes confirm',
  'ok confirm',
  'yes please',
  'go ahead',
  'proceed',
  'approve',
  'approved',
  'save it',
  'save change',
  'save',
  'submit',
  'do it',
  'execute',
  'yes',
  'yeah',
  'yep',
  'ok',
  'okay',
  'done',
  'seri',
  'sari',
  'aamam',
  'aama',
  'pannunga',
  'pannu',
  'ok pannu',
  'seri pannu',
  'சரி',
  'ஆமாம்',
  'हाँ',
  'ठीक',
  'कन्फर्म',
];

export function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/```[\s\S]*?```/g, ' code snippet ')
    .replace(/[*_`#>~|]/g, ' ')
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, '$1 rupees')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 650);
}

export function parseVoiceDecision(transcript: string, isDestructive: boolean): VoiceDecision {
  const clean = transcript
    .toLowerCase()
    .replace(/[.,!?'"()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return null;

  for (const phrase of CANCEL_PHRASES) {
    if (clean === phrase || clean.includes(` ${phrase}`) || clean.startsWith(`${phrase} `)) {
      return 'cancel';
    }
  }

  if (isDestructive) {
    for (const phrase of DESTRUCTIVE_CONFIRM_PHRASES) {
      if (clean.includes(phrase)) {
        return 'confirm';
      }
    }
    return null;
  }

  for (const phrase of NORMAL_CONFIRM_PHRASES) {
    if (clean === phrase || clean.includes(` ${phrase}`) || clean.startsWith(`${phrase} `)) {
      return 'confirm';
    }
  }

  return null;
}

export function matchClarificationOptionByVoice(
  transcript: string,
  options: AiClarificationOptionDto[]
): AiClarificationOptionDto | null {
  if (!options.length) return null;
  const clean = transcript.toLowerCase().trim();
  if (!clean) return null;

  const ordinals: Array<[RegExp, number]> = [
    [/\b(1|one|first|option 1|option one|onnu|முதல்)\b/, 0],
    [/\b(2|two|second|option 2|option two|rendu|இரண்டு)\b/, 1],
    [/\b(3|three|third|option 3|option three|moonu|மூன்று)\b/, 2],
    [/\b(4|four|fourth|option 4|option four|naalu|நான்கு)\b/, 3],
  ];

  for (const [pattern, idx] of ordinals) {
    if (pattern.test(clean) && options[idx]) {
      return options[idx];
    }
  }

  const tokens = clean.split(/\s+/).filter((t) => t.length >= 3);
  if (tokens.length === 0) return null;

  let best: { opt: AiClarificationOptionDto; score: number } | null = null;
  for (const opt of options) {
    const hay = `${opt.label} ${opt.value}`.toLowerCase();
    const hits = tokens.filter((tok) => hay.includes(tok)).length;
    if (hits > 0 && (!best || hits > best.score)) {
      best = { opt, score: hits };
    }
  }
  return best ? best.opt : null;
}

export function useAiVoiceSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const unlockedRef = useRef(false);
  const isTtsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const clearTimers = useCallback(() => {
    if (speakTimerRef.current !== null) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    clearTimers();
    utteranceRef.current = null;
    setIsSpeaking(false);
    if (!isTtsSupported) return;
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }, [clearTimers, isTtsSupported]);

  // Must be called synchronously inside a tap/click handler so hosted browsers unlock async TTS.
  const unlockSpeech = useCallback(() => {
    if (!isTtsSupported || unlockedRef.current) return;
    try {
      window.speechSynthesis.getVoices();
      const primer = new SpeechSynthesisUtterance(' ');
      primer.volume = 0;
      primer.rate = 10;
      primer.onend = () => {
        unlockedRef.current = true;
      };
      window.speechSynthesis.speak(primer);
      unlockedRef.current = true;
    } catch {
      // ignore
    }
  }, [isTtsSupported]);

  const speak = useCallback(
    (text: string, voiceLang = 'en-IN', onEnded?: () => void) => {
      if (!isTtsSupported) {
        onEnded?.();
        return;
      }

      const spoken = sanitizeTextForSpeech(text);
      if (!spoken) {
        onEnded?.();
        return;
      }

      const wasBusy =
        Boolean(utteranceRef.current) ||
        window.speechSynthesis.speaking ||
        window.speechSynthesis.pending;
      stopSpeaking();

      const startSpeak = () => {
        try {
          const utterance = new SpeechSynthesisUtterance(spoken);
          utterance.lang = voiceLang;
          utterance.rate = 1.02;
          utterance.pitch = 1.0;

          const voices = window.speechSynthesis.getVoices();
          if (voices.length > 0) {
            const langPrefix = voiceLang.split('-')[0].toLowerCase();
            const preferred =
              voices.find((v) => v.lang.toLowerCase() === voiceLang.toLowerCase()) ||
              voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
              voices.find((v) => v.lang.toLowerCase().includes('en-in')) ||
              voices.find((v) => v.default);
            if (preferred) utterance.voice = preferred;
          }

          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            clearTimers();
            utteranceRef.current = null;
            setIsSpeaking(false);
            onEnded?.();
          };

          utterance.onstart = () => setIsSpeaking(true);
          utterance.onend = finish;
          utterance.onerror = finish;

          utteranceRef.current = utterance;
          setIsSpeaking(true);

          // Safety watchdog: if mobile/hosted Chrome drops onend, never freeze in 'speaking' state.
          const maxWaitMs = Math.max(4500, Math.min(28000, spoken.length * 100));
          watchdogTimerRef.current = window.setTimeout(finish, maxWaitMs);

          window.speechSynthesis.speak(utterance);
          if (window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        } catch {
          clearTimers();
          setIsSpeaking(false);
          onEnded?.();
        }
      };

      // Yield briefly after cancel() to avoid Chromium dropping the newly queued utterance.
      if (wasBusy) {
        speakTimerRef.current = window.setTimeout(startSpeak, 60);
      } else {
        startSpeak();
      }
    },
    [clearTimers, isTtsSupported, stopSpeaking]
  );

  useEffect(() => {
    if (!isTtsSupported) return;
    const warmVoices = () => {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore
      }
    };
    warmVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', warmVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', warmVoices);
      clearTimers();
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    };
  }, [clearTimers, isTtsSupported]);

  return {
    isTtsSupported,
    isSpeaking,
    speak,
    stopSpeaking,
    unlockSpeech,
  };
}
