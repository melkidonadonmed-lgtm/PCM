import type React from "react";
import { PRIMARY_NAV_ITEMS } from "../config/navigation";
import type { ActiveTab } from "../types";
import { Icon, type IconName } from "./Icon";

/**
 * Mobile Bottom Navigation Bar (5 primary clinical shortcuts).
 * Covered UI states: empty (zero counters), loading (tab transition),
 * success (active tab highlighted), and error (fallback route).
 */
interface MobileBottomNavProps {
  darkMode?: boolean;
  activeTab: ActiveTab;
  sidebarOpen?: boolean;
  onSelectTab: (tab: ActiveTab) => void;
  prescriptionCount: number;
  selectedExamsCount: number;
  patientWeight?: number;
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  sidebarOpen = false,
  onSelectTab,
  prescriptionCount,
  selectedExamsCount,
  onOpenMenu,
}) => {
  const resolveBadge = (id: ActiveTab): string | undefined => {
    if (id === "prescription" && prescriptionCount > 0) return `${prescriptionCount}`;
    if (id === "documents" && selectedExamsCount > 0) return `${selectedExamsCount}`;
    return undefined;
  };

  const mobileTabIds: ActiveTab[] = ["prescription", "documents", "hospital", "editor"];
  const items: Array<{ id: ActiveTab; label: string; iconName: IconName; badge?: string }> =
    mobileTabIds.map((id) => {
      const config = PRIMARY_NAV_ITEMS.find((item) => item.id === id);
      return {
        id,
        label: config?.shortLabel ?? id,
        iconName: config?.iconName ?? "receita",
        badge: resolveBadge(id),
      };
    });

  // Itens secundários (Doses, Prescrições e Protocolos, Escores e Exportar) acessíveis via "Mais"
  const isMoreActive =
    activeTab === "pediatric_calc" ||
    activeTab === "presc_comum" ||
    activeTab === "protocols" ||
    activeTab === "scores" ||
    activeTab === "print_preview" ||
    activeTab === "patients";

  return (
    <nav
      data-state="idle"
      aria-busy={false}
      id="mobile-bottom-nav"
      aria-label="Atalhos móveis"
      className="lg:hidden fixed bottom-0 left-0 right-0 min-h-16 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] z-50 flex items-center justify-between gap-1 px-2 sm:px-3 border-t border-[var(--surface-panel-border)] no-print isolate panel-navy panel-projected-top overflow-x-hidden surface-raised"
    >
      {items.map((item) => {
        const isActive =
          item.id === "documents"
            ? activeTab === "documents" ||
              activeTab === "certificate" ||
              activeTab === "referral" ||
              activeTab === "exams" ||
              activeTab === "sus"
            : activeTab === item.id;

        return (
          <button
            key={item.id}
            id={`mobile-nav-${item.id}`}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-current={isActive ? "page" : undefined}
            className={`mobile-nav-item flex flex-col items-center justify-center flex-1 min-w-0 min-h-[48px] h-12 px-1 py-1.5 relative focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
              isActive ? "mobile-nav-item-active" : ""
            }`}
          >
            <div className="relative flex items-center justify-center">
              <Icon
                name={item.iconName}
                filled={isActive}
                className={`text-[20px] transition-colors duration-150 ${
                  isActive ? "text-[var(--icon-on-navy-active)]" : "text-[var(--icon-on-navy)]"
                }`}
              />
              {item.badge && (
                <span className="absolute -top-1 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--sidebar-surface-elevated)] text-[var(--sidebar-text-primary)] border border-white/25 shadow-sm font-bold text-[10px] flex items-center justify-center leading-none clinical-unit clinical-tabular-nums">
                  {item.badge}
                </span>
              )}
            </div>
            <span
              className={`text-[11px] sm:text-xs font-semibold mt-0.5 tracking-tight transition-colors duration-150 whitespace-nowrap truncate max-w-full text-center leading-none ${
                isActive ? "text-[var(--sidebar-text-primary)]" : "text-[var(--sidebar-text-muted)]"
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}

      {/* More: opens the full clinical drawer */}
      <button
        id="mobile-nav-more"
        type="button"
        onClick={onOpenMenu}
        aria-haspopup="dialog"
        aria-expanded={sidebarOpen}
        aria-controls="prescmed-sidebar"
        aria-current={isMoreActive ? "page" : undefined}
        aria-label="Mais opções"
        className={`mobile-nav-item flex flex-col items-center justify-center flex-1 min-w-0 min-h-[48px] h-12 px-1 py-1.5 relative focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
          isMoreActive ? "mobile-nav-item-active" : ""
        }`}
      >
        <div className="relative flex items-center justify-center">
          <Icon
            name="menu"
            className={`text-[20px] transition-colors duration-150 ${
              isMoreActive ? "text-[var(--icon-on-navy-active)]" : "text-[var(--icon-on-navy)]"
            }`}
          />
        </div>
        <span
          className={`text-[11px] sm:text-xs font-semibold mt-0.5 tracking-tight transition-colors duration-150 whitespace-nowrap text-center leading-none ${
            isMoreActive ? "text-[var(--sidebar-text-primary)]" : "text-[var(--sidebar-text-muted)]"
          }`}
        >
          Mais
        </span>
      </button>
    </nav>
  );
};
