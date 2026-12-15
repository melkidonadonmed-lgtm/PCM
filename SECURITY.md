# Política de Segurança — PresCMed (`PCM` v2.0.0)

## Versões Suportadas

| Versão | Suportada |
| :--- | :---: |
| `2.0.x` (`main`) | Sim |
| `< 2.0` | Não |

## Fronteiras de Segurança & Privacidade Clínica (LGPD / YMYL)

- **SPA 100% Offline-First (`src/`):** dados clínicos de pacientes, prescrições, leitos hospitalares (`MOD-03`) e histórico de sessões IA (`db.aiSessions`) permanecem exclusivamente locais no navegador (`localStorage` / IndexedDB Dexie `v4`).
- **Firestore Zero-PHI (`firestore.rules`):** apenas perfil profissional do médico (`users/{uid}/profile/doctor`), contextos de trabalho (`work_contexts`), modelos/templates marcados com `isTemplate == true` (`prescription_models`) e metadados de cota/entitlement (escritos exclusivamente via Admin SDK no BFF `prescmed-api`).
- **BFF de IA Stateless (`server/` -> `prescmed-api`):** todas as chamadas à API Gemini usam `store: false` (retenção zero no provedor), autenticação obrigatória via Firebase ID Token (`401` sem token), consentimento LGPD Art. 11 explícito (`X-Prescmed-Ai-Consent: granted`), filtro determinístico de evidências científicas Tier 1/2 (`evidenceAllowlist.ts`) e logs estruturados sem PHI.
- **Defesa XSS & CSP:** sanitização HTML por allowlist via `DOMParser` (`src/utils/sanitizeHtml.ts`) e cabeçalhos estritos em [nginx-security-headers.conf](nginx-security-headers.conf).

## Como Reportar uma Vulnerabilidade

Caso identifique uma falha de segurança, vazamento de dados clínicos/PHI ou regressão crítica de segurança medicamentosa (YMYL):

1. **Não publique** detalhes exploráveis ou dados reais de pacientes em issues públicas.
2. Reporte em privado usando **GitHub Security Advisories** (*Security → Advisories → Report a vulnerability*) neste repositório, incluindo passos de reprodução, impacto estimado e arquivo/rota afetada.
3. Confirmação inicial em até **48 horas úteis** e priorização imediata para vulnerabilidades críticas de exposição de PHI, XSS/SSRF ou erro de dosagem clínica.
