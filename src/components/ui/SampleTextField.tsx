import { type InputHTMLAttributes, forwardRef, useRef } from 'react';
import { usePlaceholderSample } from '@/hooks/usePlaceholderSample';
import { useTranslation } from '@/hooks/useTranslation';
import { SampleTryButton } from './SampleTryButton';

export interface SampleTextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  sampleValue?: string | string[];
  enableSampleFill?: boolean;
  translatePlaceholder?: boolean;
  wrapperClassName?: string;
}

export const SampleTextField = forwardRef<HTMLInputElement, SampleTextFieldProps>(
  (
    {
      sampleValue,
      enableSampleFill = true,
      translatePlaceholder = false,
      wrapperClassName = '',
      className = '',
      type = 'text',
      placeholder,
      disabled,
      readOnly,
      value,
      defaultValue,
      onChange,
      onFocus,
      onBlur,
      onKeyDown,
      autoComplete,
      ...props
    },
    ref
  ) => {
    const { t } = useTranslation();
    const localRef = useRef<HTMLInputElement | null>(null);
    const isSecret =
      type === 'password' ||
      Boolean(autoComplete && autoComplete.toLowerCase().includes('password'));

    const sample = usePlaceholderSample({
      placeholder,
      sampleValue,
      value,
      defaultValue,
      inputType: type,
      disabled,
      readOnly,
      enabled: enableSampleFill && !isSecret,
    });

    const assignRef = (node: HTMLInputElement | null) => {
      localRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

    const resolvedPlaceholder = placeholder
      ? translatePlaceholder
        ? t(placeholder)
        : placeholder
      : undefined;

    return (
      <div className={`relative flex items-center ${wrapperClassName}`}>
        <input
          ref={assignRef}
          type={type}
          autoComplete={autoComplete}
          disabled={disabled}
          readOnly={readOnly}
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
          placeholder={resolvedPlaceholder}
          className={`${className} ${sample.showButton ? 'pr-20' : ''}`}
          {...props}
        />
        {sample.showButton && (
          <div className="absolute right-2 top-1/2 -translate-y-1/2 z-10">
            <SampleTryButton
              visible
              isCycle={sample.canCycle}
              samplePreview={sample.nextSample}
              onTry={() => sample.fillElement(localRef.current)}
            />
          </div>
        )}
      </div>
    );
  }
);

SampleTextField.displayName = 'SampleTextField';
