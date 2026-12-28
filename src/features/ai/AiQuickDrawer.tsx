import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useTranslation } from '@/hooks';
import { AiAssistantPage } from './AiAssistantPage';

export interface AiQuickDrawerProps {
  aiRoute: string;
}

function resolveScreenContext(pathname: string): string {
  const p = pathname.toLowerCase();
  if (p.includes('/expenses')) return 'expenses';
  if (p.includes('/maintenance')) return 'maintenance';
  if (p.includes('/vehicles')) return 'vehicles';
  if (p.includes('/implements')) return 'implements';
  if (p.includes('/jobs') || p === '/driver' || p.startsWith('/driver/')) return 'jobs';
  if (p.includes('/financials')) return 'financials';
  if (p.includes('/reports')) return 'reports';
  if (p.includes('/drivers') || p.includes('/settings')) return 'drivers';
  return 'dashboard';
}

export const AiQuickDrawer: React.FC<AiQuickDrawerProps> = ({ aiRoute }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const isOnAiPage =
    location.pathname === aiRoute || location.pathname.startsWith(`${aiRoute}/`);

  const screenContext = useMemo(
    () => resolveScreenContext(location.pathname),
    [location.pathname]
  );

  useEffect(() => {
    if (isOnAiPage && isOpen) {
      setIsOpen(false);
    }
  }, [isOnAiPage, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (isOnAiPage) {
    return null;
  }

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={t('Open TRAMS AI Assistant')}
          title={t('Open TRAMS AI Assistant')}
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2 pl-2 pr-3 sm:pr-4 py-1.5 sm:py-2 rounded-full bg-surface/95 backdrop-blur-md border border-accent-border shadow-xl hover:shadow-2xl hover:scale-[1.03] active:scale-[0.98] transition-all text-heading"
        >
          <span className="w-8 h-8 rounded-full trams-siri-orb inline-flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="w-4 h-4 text-white" />
          </span>
          <span className="text-xs font-bold tracking-tight whitespace-nowrap">TRAMS AI</span>
        </button>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t('TRAMS AI Quick Assistant')}
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setIsOpen(false)}
          />
          <div className="relative z-10 w-full h-[90dvh] sm:h-full sm:w-[460px] md:w-[540px] max-w-full bg-canvas border-t sm:border-t-0 sm:border-l border-line rounded-t-2xl sm:rounded-t-none sm:rounded-l-2xl shadow-2xl p-2 sm:p-3 flex flex-col overflow-hidden pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <AiAssistantPage
              compact
              screenContext={screenContext}
              onCloseDrawer={() => setIsOpen(false)}
              onExpandFullScreen={() => {
                setIsOpen(false);
                navigate(aiRoute);
              }}
            />
          </div>
        </div>
      )}
    </>
  );
};
