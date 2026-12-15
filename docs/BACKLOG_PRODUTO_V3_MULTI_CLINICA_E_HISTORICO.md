# Backlog Futuro de Produto (v3) — Multi-Clínica, Pacientes do Dia, Histórico & Backend

> **Status:** `PENDENTE (REGISTRADO PARA PRÓXIMA FASE)` | **Criado em:** 2026-12-15
>
> Este documento registra formalmente a evolução estrutural de produto discutida após o saneamento da v2.0.0. **Nenhum destes itens está implementado ainda** — a decisão foi estabilizar 100% a base atual primeiro e então decidir entre as Opções A e B de backend.

---

## 1. Dores Estruturais Identificadas na v2.0.0

Hoje o PresCMed v2.0.0 nasceu modular/offline-first para atendimento pontual:

1. **Slot único de paciente ambulatorial:** `localStorage["prescmed_patient"]` guarda apenas 1 paciente por vez; clicar em **Nova Consulta** (`startNewConsultation()`) apaga a consulta anterior sem arquivar histórico.
2. **Clínicas (`WorkContext`) apenas como timbrado:** `WorkContext` armazena nome/endereço/CNES/logo/estilo de folha, mas templates/modelos são achatados em `contextId: "global"` e não existe isolamento de fila de pacientes ou histórico por clínica/local de trabalho.
3. **Modelos incompatíveis entre ambulatorial e hospitalar:** `Patient` (`src/types.ts`) e `HospitalBedPatientRecord` (`src/core/domain/clinicalEntities.ts`) não compartilham `patientId` nem esquema canônico (`allergies: string[]` vs `allergiesText: string`, peso em níveis distintos).
4. **Fronteira Zero-PHI atual no Firestore:** `firestore.rules` bloqueia todas as coleções de paciente/encontro/leito, e `prescmed-api` é exclusivamente um BFF stateless de IA/cotas (`store: false`).

---

## 2. Capacidades Planejadas para a Fase v3

### 2.1 Gestão Multi-Clínica / Múltiplos Locais de Trabalho
- Evoluir `WorkContext` para um **Local de Atendimento / Clínica (`clinicId`)** de primeira classe (ex.: Consultório Particular, UBS Centro, UPA Plantão, Enfermaria Hospitalar).
- Permitir ao médico alternar rapidamente de clínica com escopo isolado de:
  - Cabeçalho, timbrado, CNES, logotipos e assinaturas por unidade;
  - Modelos de receita/documentos (globais do médico **ou** exclusivos daquela clínica);
  - Fila de **Pacientes do Dia** e histórico de atendimentos filtrados pela clínica ativa.

### 2.2 Pacientes do Dia & Histórico Longitudinal de Consultas
- **Pacientes do Dia (Fila / Agenda do Turno):** lista leve de pacientes atendidos ou agendados no dia por clínica (status: *aguardando*, *em atendimento*, *finalizado*), permitindo alternar entre pacientes sem perder rascunhos.
- **Cadastro Canônico Unificado (`PatientEntity`):** unificar gradualmente os dados comuns do paciente ambulatorial (`Patient`) e hospitalar (`HospitalBedPatientRecord`) sob um `patientId` estável.
- **Histórico Longitudinal de Consultas (`ClinicalEncounterEntity`):** aproveitar e efetivar as entidades já tipadas em `src/core/domain/clinicalEntities.ts` (`ClinicalEncounterEntity`, `EvolutionSoapEntity`, `HospitalAdmissionEntity`) para arquivar receitas, exames, atestados, encaminhamentos, guias SUS e evoluções por paciente e data, com busca rápida e reemissão segura.

---

## 3. Estudo Arquitetural do Backend v3 (Duas Opções a Decidir)

Antes de implementar a v3, decidir entre duas arquiteturas de backend:

| Critério | Opção A — Local-First + Vault E2EE (Evolução da v2) | Opção B — Backend Clínico SaaS Multi-Tenant |
| :--- | :--- | :--- |
| **Persistência principal** | Dexie `v5` (`patients`, `encounters`, `dailyQueue`, `workContexts`) + sync opcional criptografado ponta-a-ponta (E2EE) em Firestore/Storage | API de domínio clínico dedicada (Cloud Run + PostgreSQL/Cloud SQL ou Firestore com KMS) + cache offline local |
| **Separação do backend** | `prescmed-api` continua enxuto apenas como AI Gateway + cotas/entitlements | Separação limpa entre **Clinical API** (prontuário, multi-clínica, RBAC, auditoria LGPD/CFM) e **AI Gateway** (`prescmed-api`) |
| **Multi-dispositivo / Equipe** | Excelente para médico individual (PC + tablet + celular) com privacidade máxima; limitado para secretária/equipe compartilhando a mesma clínica | Pronto para produto comercial SaaS com secretária/recepção, múltiplos médicos na mesma clínica, backup legal e trilha de auditoria CFM/LGPD |
| **Custo & Complexidade** | Baixo custo de infra e menor risco regulatório inicial | Maior complexidade operacional (migrations, RBAC, LGPD DPO/audit log, retenção 20 anos CFM) |

### Próximo Passo quando a v2 estiver 100% redonda
Abrir sessão de arquitetura dedicada (`/grill-me` ou `/plan`) para escolher entre **Opção A** vs **Opção B**, definir o esquema de `Dexie v5` / API Clínica e desenhar o fluxo de **Pacientes do Dia** e **Troca de Clínica**.
