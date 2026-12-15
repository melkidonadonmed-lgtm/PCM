import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HospitalWardModuleView } from "../components/hospital/HospitalWardModuleView";
import {
  filterTemplatesByClinicScope,
  resolveDefaultTemplateScope,
  resolveTemplateContextIdForSave,
  resolveTemplateScopeBadge,
} from "../core/domain/templateScopeHelpers";
import type { DoctorProfile, Patient, SavedDocument, WorkContext } from "../types";
import { normalizeSavedDocument, normalizeWorkContext } from "../utils/prescriptionConfig";

const ctxUbs: WorkContext = normalizeWorkContext({
  id: "ctx-ubs",
  name: "UBS Centro",
  sphere: "municipal",
  clinicName: "UBS Centro",
  clinicAddress: "Rua A, 10",
  logoAlignment: "left",
  scopeMode: "shared",
  createdAt: 1000,
  updatedAt: 1000,
});

const ctxPriv: WorkContext = normalizeWorkContext({
  id: "ctx-consultorio",
  name: "Consultório Alpha",
  sphere: "private",
  clinicName: "Clínica Alpha",
  clinicAddress: "Av. B, 200",
  logoAlignment: "left",
  scopeMode: "isolated",
  createdAt: 1000,
  updatedAt: 1000,
});

const doctorMock: DoctorProfile = {
  name: "Dra. Ana Costa",
  crm: "99887",
  crmState: "SP",
  specialty: "Clínica Médica",
  clinicName: "Clínica Alpha",
  address: "Av. B, 200",
  cityState: "São Paulo - SP",
  phone: "(11) 99999-0000",
  email: "ana@clinica.med.br",
  showSignature: true,
};

const patientMock: Patient = {
  id: "pat-1",
  name: "Carlos Silva",
  weightKg: 70,
  gender: "male",
  allergies: [],
};

describe("PresCMed v3 Wave 2 — Multi-Clínica, Modelos e Leitos Hospitalares", () => {
  it("preserva scopeMode ao normalizar WorkContext e preserva contextId por clínica ao normalizar SavedDocument", () => {
    expect(ctxUbs.scopeMode).toBe("shared");
    expect(ctxPriv.scopeMode).toBe("isolated");

    const clinicDoc = normalizeSavedDocument({
      id: "rx-1",
      title: "Receita Pós-Op Alpha",
      contentJson: null,
      contentHtml: "",
      contextId: "ctx-consultorio",
      isTemplate: true,
      documentKind: "prescription_model",
      createdAt: 1000,
      updatedAt: 1000,
    });
    expect(clinicDoc.contextId).toBe("ctx-consultorio");

    const legacyGeneral = normalizeSavedDocument({
      id: "tpl-legacy",
      title: "Laudo Geral",
      contentJson: null,
      contentHtml: "<p>Ok</p>",
      contextId: "general",
      isTemplate: true,
      documentKind: "editor_template",
      createdAt: 1000,
      updatedAt: 1000,
    });
    expect(legacyGeneral.contextId).toBe("global");
  });

  it("filtra modelos por escopo (all/clinic/global) isolando modelos de outras clínicas e resolve badges", () => {
    const docs: SavedDocument[] = [
      {
        id: "m-global",
        title: "Modelo Global",
        contentJson: null,
        contentHtml: "",
        contextId: "global",
        isTemplate: true,
        createdAt: 1,
        updatedAt: 1,
      },
      {
        id: "m-ubs",
        title: "Protocolo UBS",
        contentJson: null,
        contentHtml: "",
        contextId: "ctx-ubs",
        isTemplate: true,
        createdAt: 2,
        updatedAt: 2,
      },
      {
        id: "m-priv",
        title: "Receita Privada",
        contentJson: null,
        contentHtml: "",
        contextId: "ctx-consultorio",
        isTemplate: true,
        createdAt: 3,
        updatedAt: 3,
      },
    ];

    expect(filterTemplatesByClinicScope(docs, "ctx-consultorio", "all").map((d) => d.id)).toEqual([
      "m-global",
      "m-priv",
    ]);
    expect(
      filterTemplatesByClinicScope(docs, "ctx-consultorio", "clinic").map((d) => d.id),
    ).toEqual(["m-priv"]);
    expect(
      filterTemplatesByClinicScope(docs, "ctx-consultorio", "global").map((d) => d.id),
    ).toEqual(["m-global"]);

    expect(resolveDefaultTemplateScope(ctxPriv)).toBe("clinic");
    expect(resolveDefaultTemplateScope(ctxUbs)).toBe("global");
    expect(resolveTemplateContextIdForSave("clinic", ctxPriv)).toBe("ctx-consultorio");
    expect(resolveTemplateContextIdForSave("global", ctxPriv)).toBe("global");

    expect(resolveTemplateScopeBadge(docs[0], [ctxUbs, ctxPriv], "ctx-consultorio")).toEqual({
      scope: "global",
      label: "Global",
      isOtherClinic: false,
    });
    expect(resolveTemplateScopeBadge(docs[1], [ctxUbs, ctxPriv], "ctx-consultorio")).toEqual({
      scope: "clinic",
      label: "UBS Centro",
      isOtherClinic: true,
    });
    expect(
      resolveTemplateScopeBadge({ contextId: "ctx-deleted" }, [ctxUbs, ctxPriv], "ctx-consultorio")
        .label,
    ).toBe("Clínica removida");
  });

  it("renderiza HospitalWardModuleView com lista vazia de leitos (nova clínica ou último leito excluído) sem lançar erro", () => {
    const html = renderToStaticMarkup(
      React.createElement(HospitalWardModuleView, {
        darkMode: false,
        doctor: doctorMock,
        patient: patientMock,
        onSendToA4Editor: vi.fn(),
        beds: [],
        activeBedId: "",
        activeClinicName: "Clínica Alpha",
        showAllClinicsBeds: false,
        onToggleShowAllClinicsBeds: vi.fn(),
        totalAllClinicsBedsCount: 2,
        onOpenScoreboardForBed: vi.fn(),
      }),
    );

    expect(html).toContain("0 leito(s) no censo");
    expect(html).toContain("Nenhum leito cadastrado em Clínica Alpha");
    expect(html).toContain("Mostrar leitos de todos os locais (2)");
    expect(html).toContain("+ Admitir Novo Paciente");
  });
});
