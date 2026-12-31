import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ClipboardList, Sparkles } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '@/hooks/useTranslation';
import { PreferenceControls, TramsLogoSeal, TramsWordmark } from '@/components/common';
import { AiQuickDrawer } from '@/features/ai';
import { APP_NAME, ROUTES } from '../constants';

export const DriverLayout: React.FC = () => {
  const { user, activeTenantId, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate(ROUTES.LOGIN);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-canvas text-ink overflow-x-clip">
      <header className="trams-sidebar-shell bg-sidebar text-sidebar-text border-b border-sidebar-border px-2.5 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <div className="group/brand flex items-center gap-2 px-2 py-1 rounded-xl bg-white/[0.06] border border-white/[0.12] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] shrink-0">
            <TramsLogoSeal className="w-7 h-7 sm:w-8 sm:h-8" label={`${APP_NAME} ${t('logo')}`} />
            <TramsWordmark className="hidden sm:block h-[21px] w-auto max-w-[108px] shrink-0" label={APP_NAME} />
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <span className="hidden md:inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-sidebar-active text-sidebar-active-icon border border-sidebar-accent/35 whitespace-nowrap leading-none">
              {t('Driver Portal')}
            </span>
            <span className="hidden lg:inline text-xs text-sidebar-muted truncate max-w-[200px]">
              {user?.tenantName || t('NavShift System')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <nav className="flex items-center gap-1 sm:gap-1.5" aria-label={t('Driver Navigation')}>
            <NavLink
              to={ROUTES.DRIVER_PORTAL}
              end
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-sidebar-active text-sidebar-active-icon border border-sidebar-accent/40'
                    : 'text-sidebar-muted hover:text-sidebar-text hover:bg-white/[0.08] border border-transparent'
                }`
              }
            >
              <ClipboardList className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">{t('Jobs')}</span>
              <span className="hidden sm:inline">{t('My Jobs')}</span>
            </NavLink>

            <NavLink
              to={`${ROUTES.DRIVER_PORTAL}/ai`}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-sidebar-active text-sidebar-active-icon border border-sidebar-accent/40'
                    : 'bg-accent text-accent-ink hover:bg-accent-hover border border-transparent'
                }`
              }
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">{t('AI')}</span>
              <span className="hidden sm:inline">{t('TRAMS AI')}</span>
            </NavLink>
          </nav>

          <PreferenceControls
            variant="glass"
            mode="accountMenu"
            onLogout={() => void handleLogout()}
          />
        </div>
      </header>

      <main className="flex-1 p-3 sm:p-5 md:p-6 max-w-6xl mx-auto w-full min-w-0">
        <Outlet key={activeTenantId ?? 'default'} />
      </main>

      <AiQuickDrawer aiRoute={`${ROUTES.DRIVER_PORTAL}/ai`} />
    </div>
  );
};

export default DriverLayout;
