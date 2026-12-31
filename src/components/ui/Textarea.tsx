import { type TextareaHTMLAttributes, forwardRef, useId, useRef } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { usePlaceholderSample } from '@/hooks/usePlaceholderSample';
import { useTranslation } from '@/hooks/useTranslation';
import { applyVoiceTranscriptToElement, useVoiceInput } from '@/hooks/useVoiceInput';
import { SampleTryButton } from './SampleTryButton';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  enableVoice?: boolean;
  voiceLang?: string;
  sampleValue?: string | string[];
  enableSampleFill?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      error,
      enableVoice = true,
      voiceLang,
      sampleValue,
      enableSampleFill = true,
      className = '',
      id,
      rows = 3,
      placeholder,
      disabled,
      readOnly,
      required,
      value,
      defaultValue,
      onChange,
      onFocus,
      onBlur,
      onKeyDown,
      ...props
    },
    ref
  ) => {
    const { t } = useTranslation();
    const autoId = useId();
    const fieldId = id ?? autoId;
    const localRef = useRef<HTMLTextAreaElement | null>(null);
    const showVoice = enableVoice && !disabled && !readOnly;

    const sample = usePlaceholderSample({
      placeholder,
      sampleValue,
      value,
      defaultValue,
      inputType: 'textarea',
      disabled,
      readOnly,
      enabled: enableSampleFill,
    });

    const { isSupported, isListening, toggleListening } = useVoiceInput({
      langOverride: voiceLang,
      onResult: (transcript) => applyVoiceTranscriptToElement(localRef.current, transcript),
    });

    const assignRef = (node: HTMLTextAreaElement | null) => {
      localRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

    return (
      <div className="w-full min-w-0 flex flex-col gap-1.5">
        {label && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={fieldId} className="text-[13px] font-medium text-ink leading-snug">
              <span>{t(label)}</span>
              {required && (
                <span className="text-danger-text font-semibold text-sm leading-none ml-0.5" title={t('Required')} aria-hidden="true">
                  *
                </span>
              )}
            </label>
            <div className="flex items-center gap-1.5">
              <SampleTryButton
                visible={sample.showButton}
                isCycle={sample.canCycle}
                samplePreview={sample.nextSample}
                onTry={() => sample.fillElement(localRef.current)}
              />
              {showVoice && isSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  title={isListening ? t('Listening... Speak now') : t('Voice input')}
                  aria-label={t('Voice input')}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-xs font-medium transition ${isListening
                      ? 'bg-danger/15 text-danger-text animate-pulse'
                      : 'text-secondary hover:text-accent-text hover:bg-accent-soft'
                    }`}
                >
                  {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                  <span>{isListening ? t('Listening... Speak now') : t('Voice input')}</span>
                </button>
              )}
            </div>
          </div>
        )}
        <div className="relative">
          <textarea
            ref={assignRef}
            id={fieldId}
            rows={rows}
            disabled={disabled}
            readOnly={readOnly}
            required={required}
            value={value}
            defaultValue={defaultValue}
            onChange={(e) => {
              if (value === undefined) sample.setUncontrolledValue(e.target.value);
              onChange?.(e);
            }}
            onFocus={(e) => {
              sample.setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              sample.setIsFocused(false);
              onBlur?.(e);
            }}
            onKeyDown={(e) => {
              if (sample.handleSampleTabKey(e, localRef.current)) return;
              onKeyDown?.(e);
            }}
            placeholder={placeholder ? t(placeholder) : undefined}
            className={`w-full px-3 py-2 text-sm text-ink placeholder:text-muted bg-input-bg border rounded-lg outline-none transition focus:ring-2 disabled:bg-canvas disabled:text-disabled ${!label && showVoice && isSupported ? 'pr-9' : ''
              } ${error
                ? 'border-danger focus:border-danger focus:ring-danger/20'
                : 'border-input-border hover:border-line-strong focus:border-accent focus:ring-accent/20'
              } ${className}`}
            {...props}
          />
          {!label && sample.showButton && (
            <div className="absolute right-2.5 bottom-2">
              <SampleTryButton
                visible
                isCycle={sample.canCycle}
                samplePreview={sample.nextSample}
                onTry={() => sample.fillElement(localRef.current)}
              />
            </div>
          )}
          {!label && showVoice && isSupported && (
            <button
              type="button"
              onClick={toggleListening}
              title={isListening ? t('Listening... Speak now') : t('Voice input')}
              aria-label={t('Voice input')}
              className={`absolute right-2.5 top-2.5 p-1 rounded-md transition ${isListening
                  ? 'bg-danger/15 text-danger-text animate-pulse'
                  : 'text-secondary hover:text-accent-text hover:bg-accent-soft'
                }`}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
        {error && <span className="text-xs text-danger-text">{t(error)}</span>}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
