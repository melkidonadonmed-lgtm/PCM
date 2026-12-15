import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CommandPaletteModal } from "../components/layout/CommandPaletteModal";
import { MobileBottomNav } from "../components/MobileBottomNav";
import { SidebarCloudAuthCard } from "../components/sidebar/SidebarCloudAuthCard";
import {
  formatHashFromRoute,
  getNavigationLabel,
  NAV_SHORTCUT_MAP,
  PRIMARY_NAV_ITEMS,
  parseRouteFromHash,
} from "../config/navigation";
import { computeHistorySyncAction } from "../hooks/useNavigationSync";

describe("Fase 1 — SSOT de Navegação, Histórico Real e Login Mobile", () => {
  it("PRIMARY_NAV_ITEMS e NAV_SHORTCUT_MAP alinham Alt+1..8 em ordem vertical única", () => {
    expect(PRIMARY_NAV_ITEMS.map((item) => item.shortcut)).toEqual([
      "Alt+1",
      "Alt+2",
      "Alt+3",
      "Alt+4",
      "Alt+5",
      "Alt+6",
      "Alt+7",
      "Alt+8",
    ]);
    expect(PRIMARY_NAV_ITEMS.map((item) => item.label)).toEqual([
      "Receitas",
      "Protocolos",
      "Documentos",
      "Editor A4",
      "Pediatria",
      "Escores",
      "Hospitalar",
      "Pacientes",
    ]);
    expect(NAV_SHORTCUT_MAP).toEqual({
      "1": "prescription",
      "2": "presc_comum",
      "3": "documents",
      "4": "editor",
      "5": "pediatric_calc",
      "6": "scores",
      "7": "hospital",
      "8": "patients",
    });
    expect(getNavigationLabel("presc_comum")).toBe("Protocolos");
    expect(getNavigationLabel("sus")).toBe("Documentos");
    expect(getNavigationLabel("patients")).toBe("Pacientes");
  });

  it("parseRouteFromHash e formatHashFromRoute cobrem todas as 5 sub-rotas hospitalares e 2 de protocolos sem colisão", () => {
    expect(parseRouteFromHash("#hospital/leitos")).toEqual({
      tab: "hospital",
      hospitalSubView: "ward_map",
    });
    expect(parseRouteFromHash("#hospital/evolution")).toEqual({
      tab: "hospital",
      hospitalSubView: "evolution_form",
    });
    expect(parseRouteFromHash("#hospital/labs")).toEqual({
      tab: "hospital",
      hospitalSubView: "longitudinal_labs",
    });
    expect(parseRouteFromHash("#hospital/conduta")).toEqual({
      tab: "hospital",
      hospitalSubView: "analytics_dashboard",
    });
    expect(parseRouteFromHash("#hospital/ia")).toEqual({
      tab: "hospital",
      hospitalSubView: "science_and_chat",
    });
    expect(parseRouteFromHash("#presc_comum/urgencia")).toEqual({
      tab: "presc_comum",
      protocolsSubTab: "urgencia",
    });
    expect(parseRouteFromHash("#documents/exams")).toEqual({
      tab: "exams",
      documentsSubTab: "exams",
    });
    expect(parseRouteFromHash("#documents/sus")).toEqual({
      tab: "sus",
      documentsSubTab: "sus",
    });

    expect(
      formatHashFromRoute({
        activeTab: "hospital",
        documentsSubTab: "certificate",
        hospitalSubView: "analytics_dashboard",
      }),
    ).toBe("#hospital/conduta");
    expect(
      formatHashFromRoute({
        activeTab: "presc_comum",
        documentsSubTab: "certificate",
        protocolsSubTab: "urgencia",
      }),
    ).toBe("#presc_comum/urgencia");
    expect(parseRouteFromHash("#patients/directory")).toEqual({
      tab: "patients",
      patientsSubTab: "directory",
    });
    expect(
      formatHashFromRoute({
        activeTab: "patients",
        documentsSubTab: "certificate",
        patientsSubTab: "queue",
      }),
    ).toBe("#patients/queue");
  });

  it("MobileBottomNav e CommandPaletteModal refletem rótulos do SSOT e SidebarCloudAuthCard não usa hidden sm:flex", () => {
    const mobileHtml = renderToStaticMarkup(
      <MobileBottomNav
        activeTab="hospital"
        onSelectTab={vi.fn()}
        prescriptionCount={2}
        selectedExamsCount={1}
        onOpenMenu={vi.fn()}
      />,
    );
    expect(mobileHtml).toContain("Receitas");
    expect(mobileHtml).toContain("Docs");
    expect(mobileHtml).toContain("Leitos");
    expect(mobileHtml).toContain("Editor");
    expect(mobileHtml).toContain("Mais");
    expect(mobileHtml).toContain("truncate max-w-full");

    const authCardExpanded = renderToStaticMarkup(<SidebarCloudAuthCard collapsed={false} />);
    expect(authCardExpanded).toContain('id="sidebar-cloud-auth-btn"');
    expect(authCardExpanded).toContain("Conectar Google");
    expect(authCardExpanded).not.toContain("hidden sm:flex");

    const authCardCollapsed = renderToStaticMarkup(<SidebarCloudAuthCard collapsed={true} />);
    expect(authCardCollapsed).toContain('id="sidebar-cloud-auth-btn"');
    expect(authCardCollapsed).not.toContain("hidden sm:flex");

    const paletteHtml = renderToStaticMarkup(
      <CommandPaletteModal
        isOpen={true}
        onClose={vi.fn()}
        onSelectTab={vi.fn()}
        onSelectScore={vi.fn()}
        onSelectSusDoc={vi.fn()}
        onUsarMedicamento={vi.fn()}
        onOpenPatientModal={vi.fn()}
        onOpenDoctorModal={vi.fn()}
      />,
    );
    expect(paletteHtml).toContain("Atalhos: Alt+1..8");

    // Garante ordem estritamente crescente Alt+1..8 no HTML do CommandPaletteModal
    const shortcuts = ["Alt+1", "Alt+2", "Alt+3", "Alt+4", "Alt+5", "Alt+6", "Alt+7", "Alt+8"];
    const indexes = shortcuts.map((shortcut) => paletteHtml.indexOf(shortcut));
    indexes.forEach((idx, i) => {
      expect(idx).toBeGreaterThan(-1);
      if (i > 0) {
        expect(idx).toBeGreaterThan(indexes[i - 1]);
      }
    });
  });

  it("useNavigationSync implementa pushState/popstate, pcmNavDepth, transição atômica e guarda apenas modais aria-modal='true'", () => {
    const navHookSrc = fs.readFileSync(
      path.resolve(__dirname, "../hooks/useNavigationSync.ts"),
      "utf8",
    );
    expect(navHookSrc).toContain("window.history.pushState");
    expect(navHookSrc).toContain("pcmNavDepth");
    expect(navHookSrc).toContain("pendingHistoryRef");
    expect(navHookSrc).toContain("runTabViewTransition");
    expect(navHookSrc).toContain(
      'document.querySelector(\'[role="dialog"][aria-modal="true"], [aria-modal="true"]\')',
    );
  });

  it("computeHistorySyncAction trata boot, deep-link, pushState com profundidade e popstate sem reempilhar histórico", () => {
    // 1. Mount inicial sem hash faz replaceState em profundidade 0
    expect(
      computeHistorySyncAction({
        nextHash: "#prescription",
        currentLocationHash: "",
        hasCommittedInitialUrl: false,
        pendingHistory: null,
        currentDepth: 0,
      }),
    ).toEqual({ type: "replace", hash: "#prescription", depth: 0 });

    // 2. Mount inicial com deep-link já coincidente (#hospital/labs) é noop (preserva URL)
    expect(
      computeHistorySyncAction({
        nextHash: "#hospital/labs",
        currentLocationHash: "#hospital/labs",
        hasCommittedInitialUrl: false,
        pendingHistory: null,
        currentDepth: 0,
      }),
    ).toEqual({ type: "noop", clearPendingHistory: false });

    // 3. Navegação do usuário dispara pushState incrementando pcmNavDepth
    expect(
      computeHistorySyncAction({
        nextHash: "#scores",
        currentLocationHash: "#prescription",
        hasCommittedInitialUrl: true,
        pendingHistory: null,
        currentDepth: 2,
      }),
    ).toEqual({ type: "push", hash: "#scores", depth: 3 });

    // 4. Commit do destino de popstate é noop e limpa pendingHistory (sem pushState!)
    expect(
      computeHistorySyncAction({
        nextHash: "#presc_comum/urgencia",
        currentLocationHash: "#presc_comum/urgencia",
        hasCommittedInitialUrl: true,
        pendingHistory: {
          targetHash: "#presc_comum/urgencia",
          rawHash: "#presc_comum/urgencia",
        },
        currentDepth: 1,
      }),
    ).toEqual({ type: "noop", clearPendingHistory: true });

    // 5. Render intermediário enquanto transition de popstate ainda não comitou o destino preserva pendingHistory
    expect(
      computeHistorySyncAction({
        nextHash: "#hospital/labs",
        currentLocationHash: "#presc_comum/urgencia",
        hasCommittedInitialUrl: true,
        pendingHistory: {
          targetHash: "#presc_comum/urgencia",
          rawHash: "#presc_comum/urgencia",
        },
        currentDepth: 1,
      }),
    ).toEqual({ type: "noop", clearPendingHistory: false });

    // 6. Após noop/duplicata ou consumo de popstate (pendingHistory === null), navegação seguinte do usuário ainda faz pushState
    expect(
      computeHistorySyncAction({
        nextHash: "#hospital/conduta",
        currentLocationHash: "#presc_comum/urgencia",
        hasCommittedInitialUrl: true,
        pendingHistory: null,
        currentDepth: 1,
      }),
    ).toEqual({ type: "push", hash: "#hospital/conduta", depth: 2 });
  });
});
