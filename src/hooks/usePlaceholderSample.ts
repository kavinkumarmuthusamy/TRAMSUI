import { type KeyboardEvent, useMemo, useState } from 'react';
import { applySampleValueToElement, extractSampleCandidates } from '@/utils/placeholderSample';

export interface UsePlaceholderSampleOptions {
  placeholder?: string;
  sampleValue?: string | string[];
  value?: unknown;
  defaultValue?: unknown;
  inputType?: string;
  disabled?: boolean;
  readOnly?: boolean;
  enabled?: boolean;
}

export function usePlaceholderSample({
  placeholder,
  sampleValue,
  value,
  defaultValue,
  inputType = 'text',
  disabled = false,
  readOnly = false,
  enabled = true,
}: UsePlaceholderSampleOptions) {
  const [isFocused, setIsFocused] = useState(false);
  const [uncontrolledValue, setUncontrolledValue] = useState(() =>
    defaultValue !== undefined && defaultValue !== null ? String(defaultValue) : ''
  );

  const candidates = useMemo(() => {
    if (!enabled || disabled || readOnly) return [];
    return extractSampleCandidates(placeholder, sampleValue, inputType);
  }, [enabled, disabled, readOnly, placeholder, sampleValue, inputType]);

  const currentStr =
    value !== undefined && value !== null ? String(value) : uncontrolledValue;
  const isEmpty = currentStr.trim() === '';
  const activeIdx = candidates.findIndex(
    (c) => c.toLowerCase() === currentStr.trim().toLowerCase()
  );
  const canCycle = candidates.length > 1 && activeIdx >= 0;
  const nextSample = canCycle
    ? candidates[(activeIdx + 1) % candidates.length]
    : candidates[0] ?? '';

  const showButton = isFocused && candidates.length > 0 && (isEmpty || canCycle);

  const fillElement = (el: HTMLInputElement | HTMLTextAreaElement | null) => {
    if (!nextSample) return;
    if (el) {
      applySampleValueToElement(el, nextSample);
    }
    if (value === undefined) {
      setUncontrolledValue(nextSample);
    }
  };

  const handleSampleTabKey = (
    e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    el: HTMLInputElement | HTMLTextAreaElement | null
  ): boolean => {
    if (
      e.key === 'Tab' &&
      !e.shiftKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      candidates.length > 0 &&
      !(e.currentTarget.value ?? '').trim()
    ) {
      e.preventDefault();
      fillElement(el);
      return true;
    }
    return false;
  };

  return {
    candidates,
    nextSample,
    canCycle,
    showButton,
    isFocused,
    setIsFocused,
    uncontrolledValue,
    setUncontrolledValue,
    fillElement,
    handleSampleTabKey,
  };
}
