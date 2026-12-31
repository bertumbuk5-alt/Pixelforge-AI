import {
  Cpu,
  FlaskConical,
  Gauge,
  HardDrive,
  History,
  Layers,
  ListOrdered,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Store,
  X,
} from 'lucide-react';
import type { NavTab } from '../../types/app';
import { useLanguage } from '../../i18n/LanguageContext';
import logoMark from '../../assets/images/pixelforge_logo_mark_1798693289420.jpg';

interface AppSidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  queueWaitingCount: number;
  storedModelCount: number;
}

export const NAV_SECTIONS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: typeof Layers;
}> = [
  { id: 'workspace', label: 'Workspace', shortLabel: 'Workspace', icon: Layers },
  { id: 'marketplace', label: 'Model Marketplace', shortLabel: 'Models', icon: Store },
  { id: 'lab', label: 'Model Lab', shortLabel: 'Lab', icon: FlaskConical },
  { id: 'queue', label: 'Processing Queue', shortLabel: 'Queue', icon: ListOrdered },
  { id: 'history', label: 'History', shortLabel: 'History', icon: History },
  { id: 'benchmark', label: 'Benchmark', shortLabel: 'Benchmark', icon: Gauge },
  { id: 'storage', label: 'Storage Manager', shortLabel: 'Storage', icon: HardDrive },
  { id: 'hardware', label: 'Hardware', shortLabel: 'Hardware', icon: Cpu },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export function AppSidebar({
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  queueWaitingCount,
  storedModelCount,
}: AppSidebarProps) {
  const { language, setLanguage, t } = useLanguage();

  const renderNavList = (isCollapsed: boolean, closeOnSelect: boolean) => (
    <nav aria-label="Primary navigation" className="flex flex-1 flex-col gap-0.5 px-2 py-3">
      {NAV_SECTIONS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        const localizedLabel = t.nav[item.id];
        const count =
          item.id === 'queue' && queueWaitingCount > 0
            ? queueWaitingCount
            : item.id === 'marketplace' && storedModelCount > 0
            ? storedModelCount
            : null;

        return (
          <button
            key={item.id}
            type="button"
            title={isCollapsed ? localizedLabel : undefined}
            aria-label={isCollapsed ? localizedLabel : undefined}
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              onTabChange(item.id);
              if (closeOnSelect) onCloseMobile();
            }}
            className={`group relative flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6EF7] ${
              isCollapsed ? 'justify-center px-2' : 'justify-between'
            } ${
              active
                ? 'bg-[#191D27] text-[#F1F3F8]'
                : 'text-[#8F96A6] hover:bg-[#151821] hover:text-[#DCE0EA]'
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full bg-[#4F6EF7]"
              />
            )}
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-[#7F9BFA]' : 'text-[#7A8194] group-hover:text-[#B9C0D0]'
                }`}
                aria-hidden="true"
              />
              {!isCollapsed && <span className="truncate">{localizedLabel}</span>}
            </span>
            {!isCollapsed && count !== null && (
              <span className="font-mono tabular-nums text-[11px] text-[#8E96A8]">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop & Tablet Sidebar */}
      <aside
        className={`hidden md:flex shrink-0 flex-col border-r border-[#23262F] bg-[#101116] transition-[width] duration-200 ${
          collapsed ? 'w-[60px]' : 'w-[224px]'
        }`}
      >
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[#23262F] ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => onTabChange('workspace')}
              className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <img
                src={logoMark}
                alt="PIXELFORGE AI logo"
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-md border border-[#2C3140] object-cover shrink-0"
              />
              <span className="flex flex-col leading-none">
                <span className="font-display text-[13px] font-bold tracking-[0.04em] text-[#F1F3F8]">
                  PIXELFORGE AI
                </span>
                <span className="mt-0.5 text-[10px] font-medium tracking-[0.01em] text-[#7F879A]">
                  Made by. Nythera
                </span>
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? t.expandSidebar : t.collapseSidebar}
            title={collapsed ? t.expandSidebar : t.collapseSidebar}
            className="rounded p-1.5 text-[#8E95A5] transition-colors hover:bg-white/6 hover:text-[#F1F3F8]"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto">
          {renderNavList(collapsed, false)}
        </div>

        {!collapsed && (
          <div className="border-t border-[#1D2029] px-4 py-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-1 rounded bg-[#161922] p-0.5 text-[11px]">
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => setLanguage('en')}
                className={`rounded py-1 font-medium transition-colors ${
                  language === 'en' ? 'bg-[#282D3B] text-[#F1F3F8]' : 'text-[#7F8798] hover:text-[#D5D9E4]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                aria-pressed={language === 'id'}
                onClick={() => setLanguage('id')}
                className={`rounded py-1 font-medium transition-colors ${
                  language === 'id' ? 'bg-[#282D3B] text-[#F1F3F8]' : 'text-[#7F8798] hover:text-[#D5D9E4]'
                }`}
              >
                ID
              </button>
            </div>
            <div className="text-[11px] leading-relaxed text-[#70788A]">
              {t.sidebarPrivacy}
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="pf-modal-backdrop fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="pf-panel-enter relative z-10 flex h-full w-[260px] max-w-[82vw] flex-col border-r border-[#262A35] bg-[#101116]"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#23262F] px-4">
              <div className="flex items-center gap-2.5">
                <img
                  src={logoMark}
                  alt="PIXELFORGE AI logo"
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-md border border-[#2C3140] object-cover shrink-0"
                />
                <span className="flex flex-col leading-none">
                  <span className="font-display text-[13px] font-bold tracking-[0.04em] text-[#F1F3F8]">
                    PIXELFORGE AI
                  </span>
                  <span className="mt-0.5 text-[10px] font-medium tracking-[0.01em] text-[#7F879A]">
                    Made by. Nythera
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="rounded p-1.5 text-[#8E95A5] hover:bg-white/6 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-1 flex-col overflow-y-auto">
              {renderNavList(false, true)}
            </div>
            <div className="border-t border-[#1D2029] px-4 py-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-1 rounded bg-[#161922] p-0.5 text-[11px]">
                <button
                  type="button"
                  aria-pressed={language === 'en'}
                  onClick={() => setLanguage('en')}
                  className={`rounded py-1 font-medium transition-colors ${
                    language === 'en' ? 'bg-[#282D3B] text-[#F1F3F8]' : 'text-[#7F8798] hover:text-[#D5D9E4]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  aria-pressed={language === 'id'}
                  onClick={() => setLanguage('id')}
                  className={`rounded py-1 font-medium transition-colors ${
                    language === 'id' ? 'bg-[#282D3B] text-[#F1F3F8]' : 'text-[#7F8798] hover:text-[#D5D9E4]'
                  }`}
                >
                  ID
                </button>
              </div>
              <div className="text-[11px] text-[#70788A]">
                {t.sidebarPrivacy}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
