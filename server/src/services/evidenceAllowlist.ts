import { isIP } from "node:net";
import type { AiCitationTier, AiGroundingCitation } from "../../../shared/contracts/ai.js";

export const VERTEX_GROUNDING_REDIRECT_HOST = "vertexaisearch.cloud.google.com";
export const DEFAULT_REDIRECT_TIMEOUT_MS = 2500;
export const DEFAULT_MAX_REDIRECT_RESOLUTIONS = 8;

export type ClassifyCitationResult =
  | {
      allowed: true;
      tier: AiCitationTier;
      sourceLabel: string;
      canonicalUrl: string;
    }
  | {
      allowed: false;
      reason: string;
    };

export interface RawCitationInput {
  url: string;
  title?: string;
  citedExcerpt?: string;
}

export interface ResolveCitationsOptions {
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  maxResolutions?: number;
}

export interface ResolveCitationsResult {
  citations: AiGroundingCitation[];
  filteredOutCount: number;
}

interface DomainRule {
  readonly domain: string;
  readonly sourceLabel: string;
}

const GOV_BR_HEALTH_TOKENS: ReadonlyMap<string, string> = new Map([
  ["saude", "Ministério da Saúde (gov.br)"],
  ["conitec", "CONITEC / Ministério da Saúde"],
  ["anvisa", "ANVISA"],
  ["inca", "INCA / Ministério da Saúde"],
  ["bvsms", "BVS / Ministério da Saúde"],
  ["sus", "SUS / Ministério da Saúde"],
]);

const TIER1_GUIDELINE_DOMAINS: readonly DomainRule[] = [
  { domain: "bvsms.saude.gov.br", sourceLabel: "BVS / Ministério da Saúde" },
  { domain: "portal.cfm.org.br", sourceLabel: "CFM" },
  { domain: "cfm.org.br", sourceLabel: "CFM" },
  { domain: "who.int", sourceLabel: "OMS / WHO" },
  { domain: "cdc.gov", sourceLabel: "CDC" },
  { domain: "nice.org.uk", sourceLabel: "NICE" },
  { domain: "fda.gov", sourceLabel: "FDA" },
  { domain: "ema.europa.eu", sourceLabel: "EMA" },
  { domain: "cardiol.br", sourceLabel: "SBC (Cardiologia)" },
  { domain: "sbp.com.br", sourceLabel: "SBP (Pediatria)" },
  { domain: "sbpt.org.br", sourceLabel: "SBPT (Pneumologia)" },
  { domain: "febrasgo.org.br", sourceLabel: "FEBRASGO" },
  { domain: "amib.org.br", sourceLabel: "AMIB (Medicina Intensiva)" },
  { domain: "sbim.org.br", sourceLabel: "SBIm (Imunizações)" },
  { domain: "diabetes.org.br", sourceLabel: "SBD (Diabetes)" },
  { domain: "sbn.org.br", sourceLabel: "SBN (Nefrologia)" },
  { domain: "sbot.org.br", sourceLabel: "SBOT (Ortopedia)" },
  { domain: "idsociety.org", sourceLabel: "IDSA" },
  { domain: "kdigo.org", sourceLabel: "KDIGO" },
  { domain: "heart.org", sourceLabel: "AHA" },
  { domain: "escardio.org", sourceLabel: "ESC" },
  { domain: "ersnet.org", sourceLabel: "ERS" },
  { domain: "ginasthma.org", sourceLabel: "GINA" },
  { domain: "goldcopd.org", sourceLabel: "GOLD" },
  { domain: "diabetesjournals.org", sourceLabel: "ADA / Diabetes Journals" },
  { domain: "aap.org", sourceLabel: "AAP" },
  { domain: "acog.org", sourceLabel: "ACOG" },
  { domain: "sccm.org", sourceLabel: "SCCM (Surviving Sepsis)" },
  { domain: "esicm.org", sourceLabel: "ESICM" },
  { domain: "ilas.org.br", sourceLabel: "ILAS (Sepse)" },
];

const TIER2_PEER_REVIEWED_DOMAINS: readonly DomainRule[] = [
  { domain: "pubmed.ncbi.nlm.nih.gov", sourceLabel: "PubMed / NCBI" },
  { domain: "pmc.ncbi.nlm.nih.gov", sourceLabel: "PMC / NCBI" },
  { domain: "ncbi.nlm.nih.gov", sourceLabel: "NCBI / NIH" },
  { domain: "cochranelibrary.com", sourceLabel: "Cochrane Library" },
  { domain: "nejm.org", sourceLabel: "NEJM" },
  { domain: "thelancet.com", sourceLabel: "The Lancet" },
  { domain: "jamanetwork.com", sourceLabel: "JAMA Network" },
  { domain: "bmj.com", sourceLabel: "BMJ" },
  { domain: "scielo.br", sourceLabel: "SciELO Brasil" },
  { domain: "scielo.org", sourceLabel: "SciELO" },
  { domain: "annals.org", sourceLabel: "Annals of Internal Medicine" },
  { domain: "nature.com", sourceLabel: "Nature" },
  { domain: "uptodate.com", sourceLabel: "UpToDate" },
  { domain: "dynamed.com", sourceLabel: "DynaMed" },
  { domain: "ahajournals.org", sourceLabel: "AHA Journals" },
  { domain: "ersjournals.com", sourceLabel: "ERS Journals" },
  { domain: "aappublications.org", sourceLabel: "AAP Publications" },
  { domain: "academic.oup.com", sourceLabel: "Oxford Academic" },
  { domain: "sciencedirect.com", sourceLabel: "ScienceDirect" },
  { domain: "springer.com", sourceLabel: "Springer" },
];

const BLOCKED_INTERNAL_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".localdomain",
  ".home.arpa",
] as const;

const HTTPS_PREFIX_PATTERN = /^https:\/\//i;

type StrictUrlParseResult =
  | { ok: true; url: URL; hostname: string }
  | { ok: false; reason: string };

function hasControlCharacter(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function matchesDomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function parseStrictHttpsUrl(rawUrl: string): StrictUrlParseResult {
  if (typeof rawUrl !== "string") {
    return { ok: false, reason: "URL ausente ou inválida" };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, reason: "URL vazia" };
  }

  if (hasControlCharacter(trimmed)) {
    return { ok: false, reason: "URL contém caracteres de controle inválidos" };
  }

  if (!HTTPS_PREFIX_PATTERN.test(trimmed)) {
    return { ok: false, reason: "Apenas URLs HTTPS absolutas são permitidas" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "URL malformada" };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "Protocolo não-HTTPS rejeitado" };
  }

  if (parsed.username !== "" || parsed.password !== "") {
    return { ok: false, reason: "Credenciais na URL não são permitidas" };
  }

  if (parsed.port !== "") {
    return { ok: false, reason: "Porta não padrão não é permitida" };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname.endsWith(".") || hostname.includes("..") || !hostname.includes(".")) {
    return { ok: false, reason: "Hostname inválido ou não público" };
  }

  if (
    hostname.startsWith("[") ||
    hostname.endsWith("]") ||
    hostname.includes(":") ||
    isIP(hostname) !== 0
  ) {
    return { ok: false, reason: "Endereços IP literais (IPv4/IPv6) são bloqueados" };
  }

  if (
    hostname === "localhost" ||
    BLOCKED_INTERNAL_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return { ok: false, reason: "Host local ou interno bloqueado (anti-SSRF)" };
  }

  return { ok: true, url: parsed, hostname };
}

function classifyGovBrHealthUrl(parsed: URL, hostname: string): ClassifyCitationResult {
  if (matchesDomain(hostname, "bvsms.saude.gov.br")) {
    return {
      allowed: true,
      tier: "tier1_guideline",
      sourceLabel: "BVS / Ministério da Saúde",
      canonicalUrl: parsed.toString(),
    };
  }

  if (hostname === "gov.br" || hostname === "www.gov.br") {
    const firstSegment = parsed.pathname
      .split("/")
      .find((segment) => segment.length > 0)
      ?.toLowerCase();
    const label = firstSegment ? GOV_BR_HEALTH_TOKENS.get(firstSegment) : undefined;
    if (label) {
      return {
        allowed: true,
        tier: "tier1_guideline",
        sourceLabel: label,
        canonicalUrl: parsed.toString(),
      };
    }
    return {
      allowed: false,
      reason: "Caminho gov.br fora do escopo oficial de saúde",
    };
  }

  const prefix = hostname.slice(0, -".gov.br".length);
  const labels = prefix.split(".");
  const delegatedAgency = labels[labels.length - 1];
  const label = delegatedAgency ? GOV_BR_HEALTH_TOKENS.get(delegatedAgency) : undefined;
  if (label) {
    return {
      allowed: true,
      tier: "tier1_guideline",
      sourceLabel: label,
      canonicalUrl: parsed.toString(),
    };
  }

  return {
    allowed: false,
    reason: "Subdomínio gov.br fora do escopo oficial de saúde",
  };
}

/**
 * Classifica deterministicamente uma URL contra a allowlist científica Tier 1 / Tier 2,
 * aplicando validações estritas de HTTPS, escopo de saúde em `gov.br` e guarda anti-SSRF.
 */
export function classifyClinicalCitationUrl(rawUrl: string): ClassifyCitationResult {
  const parsedResult = parseStrictHttpsUrl(rawUrl);
  if (!parsedResult.ok) {
    return { allowed: false, reason: parsedResult.reason };
  }

  const { url: parsed, hostname } = parsedResult;
  const canonicalUrl = parsed.toString();

  if (matchesDomain(hostname, "gov.br")) {
    return classifyGovBrHealthUrl(parsed, hostname);
  }

  for (const rule of TIER1_GUIDELINE_DOMAINS) {
    if (matchesDomain(hostname, rule.domain)) {
      return {
        allowed: true,
        tier: "tier1_guideline",
        sourceLabel: rule.sourceLabel,
        canonicalUrl,
      };
    }
  }

  for (const rule of TIER2_PEER_REVIEWED_DOMAINS) {
    if (matchesDomain(hostname, rule.domain)) {
      return {
        allowed: true,
        tier: "tier2_peer_reviewed",
        sourceLabel: rule.sourceLabel,
        canonicalUrl,
      };
    }
  }

  return {
    allowed: false,
    reason: `Domínio não incluído na allowlist científica (${hostname})`,
  };
}

async function resolveVertexRedirectLocation(
  canonicalVertexUrl: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<string | null> {
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort(new DOMException("Timeout ao resolver redirect Vertex", "TimeoutError"));
      reject(new DOMException("Timeout ao resolver redirect Vertex", "TimeoutError"));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      fetchFn(canonicalVertexUrl, {
        method: "HEAD",
        redirect: "manual",
        signal: controller.signal,
      }),
      timeoutPromise,
    ]);

    void response.body?.cancel?.().catch(() => undefined);

    if (response.status < 300 || response.status >= 400) {
      return null;
    }

    const location = response.headers.get("location")?.trim();
    if (!location || !HTTPS_PREFIX_PATTERN.test(location)) {
      return null;
    }

    return location;
  } catch {
    return null;
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * Resolve redirects opacos do Vertex AI Grounding (`vertexaisearch.cloud.google.com`)
 * com proteção anti-SSRF (`HEAD`, `redirect: "manual"`, timeout e orçamento limitados),
 * filtra todas as URLs finais contra a allowlist Tier 1 / Tier 2 e deduplica URLs canônicas.
 */
export async function resolveAndFilterCitations(
  rawCitations: RawCitationInput[],
  opts?: ResolveCitationsOptions,
): Promise<ResolveCitationsResult> {
  const fetchFn = opts?.fetchFn ?? globalThis.fetch;
  const timeoutMs =
    typeof opts?.timeoutMs === "number" && Number.isFinite(opts.timeoutMs) && opts.timeoutMs > 0
      ? opts.timeoutMs
      : DEFAULT_REDIRECT_TIMEOUT_MS;
  const maxResolutions =
    typeof opts?.maxResolutions === "number" &&
    Number.isFinite(opts.maxResolutions) &&
    opts.maxResolutions >= 0
      ? Math.floor(opts.maxResolutions)
      : DEFAULT_MAX_REDIRECT_RESOLUTIONS;

  let resolutionsStarted = 0;
  const resolutionCache = new Map<string, Promise<string | null>>();

  type EvaluatedEntry =
    | {
        accepted: true;
        raw: RawCitationInput;
        classification: Extract<ClassifyCitationResult, { allowed: true }>;
      }
    | { accepted: false };

  const evaluatedPromises = rawCitations.map(async (raw): Promise<EvaluatedEntry> => {
    const parsedResult = parseStrictHttpsUrl(raw.url);
    if (!parsedResult.ok) {
      return { accepted: false };
    }

    if (parsedResult.hostname === VERTEX_GROUNDING_REDIRECT_HOST) {
      const canonicalVertexUrl = parsedResult.url.toString();
      let locationPromise = resolutionCache.get(canonicalVertexUrl);
      if (!locationPromise) {
        if (resolutionsStarted >= maxResolutions) {
          return { accepted: false };
        }
        resolutionsStarted += 1;
        locationPromise = resolveVertexRedirectLocation(canonicalVertexUrl, fetchFn, timeoutMs);
        resolutionCache.set(canonicalVertexUrl, locationPromise);
      }

      const resolvedLocation = await locationPromise;
      if (!resolvedLocation) {
        return { accepted: false };
      }

      const classification = classifyClinicalCitationUrl(resolvedLocation);
      if (!classification.allowed) {
        return { accepted: false };
      }

      return { accepted: true, raw, classification };
    }

    const classification = classifyClinicalCitationUrl(raw.url);
    if (!classification.allowed) {
      return { accepted: false };
    }

    return { accepted: true, raw, classification };
  });

  const evaluated = await Promise.all(evaluatedPromises);

  const citations: AiGroundingCitation[] = [];
  const seenCanonicalUrls = new Set<string>();
  let filteredOutCount = 0;

  for (const entry of evaluated) {
    if (!entry.accepted) {
      filteredOutCount += 1;
      continue;
    }

    const { classification, raw } = entry;
    if (seenCanonicalUrls.has(classification.canonicalUrl)) {
      continue;
    }
    seenCanonicalUrls.add(classification.canonicalUrl);

    const trimmedTitle = raw.title?.trim();
    const trimmedExcerpt = raw.citedExcerpt?.trim();
    const citation: AiGroundingCitation = {
      title: trimmedTitle || classification.sourceLabel,
      url: classification.canonicalUrl,
      tier: classification.tier,
      sourceLabel: classification.sourceLabel,
      ...(trimmedExcerpt ? { citedExcerpt: trimmedExcerpt } : {}),
    };
    citations.push(citation);
  }

  return { citations, filteredOutCount };
}
