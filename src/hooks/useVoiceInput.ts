import { useCallback, useEffect, useRef, useState } from 'react';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  cleanVoiceTranscript,
  pickBestSpeechAlternative,
  type SpeechAlternativeLike,
} from '../utils/voiceTranscriptCleaner';

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionResultEvent {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      length?: number;
      [altIndex: number]: SpeechAlternativeLike;
      0: SpeechAlternativeLike;
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

type SpeechCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface UseVoiceInputOptions {
  onResult: (transcript: string) => void;
  onInterim?: (transcript: string) => void;
  interimResults?: boolean;
  langOverride?: string;
}

export function applyVoiceTranscriptToElement(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  transcript: string,
  inputType?: string
): void {
  if (!el) return;
  const cleaned =
    inputType === 'number'
      ? transcript.replace(/[^\d.-]/g, '')
      : el.value.trim()
        ? `${el.value.trimEnd()} ${transcript}`
        : transcript;
  if (!cleaned) return;

  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, cleaned);
  } else {
    el.value = cleaned;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus();
}

export function useVoiceInput({
  onResult,
  onInterim,
  interimResults = false,
  langOverride,
}: UseVoiceInputOptions) {
  const resolvedSpeechLang = usePreferencesStore((s) => s.resolvedSpeechLang);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const onResultRef = useRef(onResult);
  const onInterimRef = useRef(onInterim);
  onResultRef.current = onResult;
  onInterimRef.current = onInterim;

  const isSupported = Boolean(getSpeechRecognitionCtor());

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError('Microphone voice input requires an HTTPS URL or localhost.');
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Voice recognition is not supported in this browser. Open in Google Chrome, Microsoft Edge, or Safari.');
      return;
    }

    if (recognitionRef.current) {
      const prev = recognitionRef.current;
      recognitionRef.current = null;
      prev.onresult = null;
      prev.onerror = null;
      prev.onend = null;
      try {
        prev.abort();
      } catch {
        // ignore
      }
    }

    setError(null);
    const recognition = new Ctor();
    recognition.lang = langOverride && langOverride !== 'auto' ? langOverride : resolvedSpeechLang() || 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = interimResults;
    recognition.maxAlternatives = 5;

    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      const finalSegments: string[] = [];
      const liveSegments: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const text =
          res && typeof res.length === 'number' && res.length > 1
            ? pickBestSpeechAlternative(res as unknown as ArrayLike<SpeechAlternativeLike>)
            : res?.[0]?.transcript || '';
        if (text) {
          const polished = res.isFinal ? cleanVoiceTranscript(text) : text;
          liveSegments.push(polished);
          if (res.isFinal) {
            finalSegments.push(polished);
          }
        }
      }

      const liveText = liveSegments.join(' ').trim();
      if (interimResults && liveText && onInterimRef.current) {
        onInterimRef.current(liveText);
      }

      const finalText = finalSegments.join(' ').trim();
      if (finalText) {
        onResultRef.current(cleanVoiceTranscript(finalText));
      } else if (!interimResults && liveText) {
        onResultRef.current(cleanVoiceTranscript(liveText));
      }
    };

    recognition.onerror = (evt) => {
      if (recognitionRef.current !== recognition) return;
      if (evt.error === 'not-allowed' || evt.error === 'service-not-allowed') {
        setError('Microphone permission denied or blocked by browser settings. Allow microphone access and retry.');
      } else if (evt.error === 'audio-capture') {
        setError('No working microphone was detected on this device.');
      } else if (evt.error === 'network') {
        setError('Speech service could not connect. Check internet connection or use Chrome/Edge.');
      } else if (evt.error === 'no-speech') {
        setError('No speech heard — tap the mic and speak clearly closer to the microphone.');
      } else if (evt.error !== 'aborted') {
        setError(`Mic error: ${evt.error}`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setError('Unable to start microphone. Tap the mic again or allow microphone permission.');
    }
  }, [interimResults, langOverride, resolvedSpeechLang]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      const active = recognitionRef.current;
      recognitionRef.current = null;
      if (active) {
        active.onresult = null;
        active.onerror = null;
        active.onend = null;
        try {
          active.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    error,
    startListening,
    stopListening,
    toggleListening,
  };
}

export default useVoiceInput;
