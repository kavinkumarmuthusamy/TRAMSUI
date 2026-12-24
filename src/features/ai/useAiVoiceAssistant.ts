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
  const isTtsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stopSpeaking = useCallback(() => {
    if (!isTtsSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    utteranceRef.current = null;
    setIsSpeaking(false);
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

      stopSpeaking();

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

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => {
          utteranceRef.current = null;
          setIsSpeaking(false);
          onEnded?.();
        };
        utterance.onerror = () => {
          utteranceRef.current = null;
          setIsSpeaking(false);
          onEnded?.();
        };

        utteranceRef.current = utterance;
        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
        onEnded?.();
      }
    },
    [isTtsSupported, stopSpeaking]
  );

  useEffect(() => {
    return () => {
      if (isTtsSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [isTtsSupported]);

  return {
    isTtsSupported,
    isSpeaking,
    speak,
    stopSpeaking,
  };
}
