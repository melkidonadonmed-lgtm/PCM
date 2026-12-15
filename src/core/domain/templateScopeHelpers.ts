import type { SavedDocument, WorkContext } from "../../types";

export type TemplateScopeFilter = "all" | "clinic" | "global";

export function normalizeTemplateContextId(contextId?: string | null): string {
  const trimmed = typeof contextId === "string" ? contextId.trim() : "";
  if (!trimmed || trimmed === "general") {
    return "global";
  }
  return trimmed;
}

export function resolveDefaultTemplateScope(
  activeContext: WorkContext | null | undefined,
): "global" | "clinic" {
  return activeContext?.scopeMode === "isolated" ? "clinic" : "global";
}

export function resolveTemplateContextIdForSave(
  saveScope: "global" | "clinic",
  activeContext: WorkContext | null | undefined,
): string {
  if (saveScope === "clinic" && activeContext?.id) {
    return activeContext.id;
  }
  return "global";
}

export function filterTemplatesByClinicScope<T extends { contextId?: string }>(
  templates: T[],
  activeClinicId: string | null | undefined,
  filter: TemplateScopeFilter,
): T[] {
  return templates.filter((item) => {
    const cid = normalizeTemplateContextId(item.contextId);
    if (filter === "global") {
      return cid === "global";
    }
    if (filter === "clinic") {
      return Boolean(activeClinicId) && cid === activeClinicId;
    }
    // "all": mostra modelos globais + modelos da clínica ativa (se existir) + quaisquer outros se sem filtro restritivo?
    // Na prática multi-clínica: exibe globais + da clínica ativa (e se não houver clínica ativa, todos globais).
    // Modelos de OUTRAS clínicas permanecem isolados daquela clínica para evitar vazamento visual entre serviços.
    if (!activeClinicId) {
      return cid === "global";
    }
    return cid === "global" || cid === activeClinicId;
  });
}

export function resolveTemplateScopeBadge(
  item: Pick<SavedDocument, "contextId">,
  contexts: WorkContext[],
  activeClinicId?: string | null,
): { scope: "global" | "clinic"; label: string; isOtherClinic: boolean } {
  const cid = normalizeTemplateContextId(item.contextId);
  if (cid === "global") {
    return { scope: "global", label: "Global", isOtherClinic: false };
  }
  const matched = contexts.find((ctx) => ctx.id === cid);
  const label = matched?.clinicName?.trim() || matched?.name?.trim() || "Clínica removida";
  return {
    scope: "clinic",
    label,
    isOtherClinic: Boolean(activeClinicId && cid !== activeClinicId),
  };
}
