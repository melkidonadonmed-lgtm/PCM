# Política de Segurança — PresCMed (`PCM` v3)

## Versões Suportadas

| Versão | Suportada |
| :--- | :---: |
| `v3` (`main`) | Sim |
| `< v3` | Não |

## Fronteiras de Segurança & Privacidade Clínica (LGPD / YMYL)

- **SPA 100% Offline-First (`src/`):** dados clínicos de pacientes, prescrições, histórico longitudinal, leitos hospitalares (`MOD-03`) e histórico de sessões IA (`db.aiSessions`) permanecem exclusivamente locais no navegador por padrão (`localStorage` / `sessionStorage` / IndexedDB Dexie `v5`: `patients`, `encounters`, `vaultOutbox`, `workContexts`, `savedDocuments`, `hospitalBeds`, `aiSessions`).
- **Firestore Zero-Plaintext-PHI (`firestore.rules`):** sincronização padrão em nuvem cobre apenas perfil profissional do médico (`users/{uid}/profile/doctor`), contextos de trabalho (`work_contexts`), modelos/templates marcados com `isTemplate == true` (`prescription_models`) e metadados de cota/entitlement (escritos exclusivamente via Admin SDK no BFF `prescmed-api`). Coleções em claro como `patients`, `hospital_beds`, `ai_sessions` e `messages` caem no *default deny* global.
- **Cofre E2EE Zero-Knowledge Opt-In (`src/services/vault/`):** desativado por padrão (`vaultE2eeSync: false`). Quando habilitado explicitamente pelo médico, toda criptografia ocorre no cliente via Web Crypto (`PBKDF2-SHA-256` 600k iterações + `HKDF-SHA-256` Recovery Key + `AES-GCM-256` com DEK não-exportável apenas em RAM, bloqueio automático após 15 min de inatividade e sincronização de bloqueio entre abas via `BroadcastChannel`). O Firestore armazena exclusivamente envelopes cifrados em `users/{uid}/vault_meta/config` e `users/{uid}/vault_blobs/{pat_|enc_|bed_}<id>`, validados por regras de schema e `serverUpdatedAt == request.time`. Backups portáteis v3 (`.pcm.enc.json`) utilizam o mesmo padrão `PBKDF2-SHA-256` + `AES-GCM-256`.
- **BFF de IA Stateless (`server/` -> `prescmed-api`):** todas as chamadas à API Gemini usam `store: false` (retenção zero no provedor), autenticação obrigatória via Firebase ID Token com verificação de revogação (`checkRevoked: true`, `401` sem token) e e-mail verificado (`403`), consentimento LGPD Art. 11 explícito (`X-Prescmed-Ai-Consent: granted`), CORS por allowlist estrita, filtro determinístico anti-SSRF de evidências científicas Tier 1/2 (`evidenceAllowlist.ts`), guarda contra ZIP bomb em DOCX (`<= 20 MiB` descompactado) e logs estruturados zero-PHI.
- **Defesa XSS & CSP:** sanitização HTML por allowlist via `DOMParser` W3C (`src/utils/sanitizeHtml.ts`, zero `dompurify` em `src/`) e cabeçalhos estritos em [`nginx-security-headers.conf`](nginx-security-headers.conf).

## Como Reportar uma Vulnerabilidade

Caso identifique uma falha de segurança, vazamento de dados clínicos/PHI ou regressão crítica de segurança medicamentosa (YMYL):

1. **Não publique** detalhes exploráveis ou dados reais de pacientes em issues públicas.
2. Reporte em privado usando **GitHub Security Advisories** (*Security → Advisories → Report a vulnerability*) neste repositório, incluindo passos de reprodução, impacto estimado e arquivo/rota afetada.
3. Confirmação inicial em até **48 horas úteis** e priorização imediata para vulnerabilidades críticas de exposição de PHI, XSS/SSRF ou erro de dosagem clínica.
