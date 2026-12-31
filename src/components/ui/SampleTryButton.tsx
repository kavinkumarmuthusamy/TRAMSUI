import React from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';

interface SampleTryButtonProps {
  visible: boolean;
  isCycle?: boolean;
  samplePreview: string;
  onTry: () => void;
  className?: string;
}

export const SampleTryButton: React.FC<SampleTryButtonProps> = ({
  visible,
  isCycle = false,
  samplePreview,
  onTry,
  className = '',
}) => {
  const { t } = useTranslation();
  if (!visible) return null;

  return (
    <button
      type="button"
      tabIndex={-1}
      onMouseDown={(e) => {
        // Keep focus inside the input so React state updates stay smooth
        e.preventDefault();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onTry();
      }}
      title={
        isCycle
          ? `${t('Try next sample')}: ${samplePreview}`
          : `${t('Press Tab or click to try sample')}: ${samplePreview}`
      }
      aria-label={isCycle ? t('Try next sample') : t('Try sample')}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-accent-border bg-accent-soft/85 hover:bg-accent-soft text-[10px] font-semibold text-accent-text whitespace-nowrap shrink-0 transition-colors ${className}`}
    >
      <Sparkles className="w-2.5 h-2.5 shrink-0" />
      <span>{isCycle ? t('Next sample') : t('Tab · Try')}</span>
    </button>
  );
};
