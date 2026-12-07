# Política de Segurança — PresCMed (`PCM`)

## Versões Suportadas

O **PresCMed (`PCM`)** mantém suporte ativo de segurança apenas para a linha principal em produção:

| Versão | Suporte de Segurança |
| :--- | :--- |
| `2.x` (`main` / produção) | Sim |
| `< 2.0` | Não |

## Arquitetura de Privacidade e Fronteira de Segurança

- **100% Client-Side e *Zero-Knowledge*:** dados de pacientes, receitas, exames, atestados, guias SUS e evoluções hospitalares permanecem exclusivamente no navegador do médico (`localStorage` + `IndexedDB`). Nenhum dado clínico de paciente é transmitido a servidores externos.
- **Nuvem Opcional Sob Demanda:** a sincronização Firebase 13 (Google Auth + Firestore) só é carregada após consentimento explícito (`cloudAuthCookies: true`) e restringe-se a timbrados institucionais e modelos em branco isolados por `request.auth.uid` em [`firestore.rules`](firestore.rules).
- **Hardening Técnico:** sanitização anti-XSS (`DOMPurify` + `escapeHtml` em `src/utils/sanitizeHtml.ts`), sanitizador SVG dedicado (`src/utils/logoAssetProcessor.ts`) e cabeçalhos HTTP restritivos em [`nginx-security-headers.conf`](nginx-security-headers.conf) (CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`).

## Como Reportar uma Vulnerabilidade

Por se tratar de software de apoio clínico (**YMYL / LGPD**), **não abra issues públicas** para falhas de segurança exploráveis.

1. Utilize o canal privado **GitHub Security Advisories** deste repositório (*Security → Advisories → Report a vulnerability*).
2. Inclua descrição objetiva, passos reproduzíveis, impacto potencial (ex.: XSS, vazamento de dados de paciente na nuvem, quebra de isolamento `firestore.rules`, bypass de trava sanitária/CFM) e, se possível, prova de conceito mínima.
3. **Prazo de resposta:** confirmação inicial em até 72 horas e correção priorizada com divulgação coordenada após a publicação do patch em produção.
