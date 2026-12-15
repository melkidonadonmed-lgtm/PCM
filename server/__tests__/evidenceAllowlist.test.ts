import { describe, expect, it, vi } from "vitest";
import {
  classifyClinicalCitationUrl,
  resolveAndFilterCitations,
} from "../src/services/evidenceAllowlist.js";

describe("evidenceAllowlist — allowlist científica estrita Tier 1 / Tier 2", () => {
  it("aprova domínios e caminhos oficiais Tier 1 (diretrizes, órgãos reguladores e sociedades)", () => {
    const tier1Urls = [
      "https://www.gov.br/saude/pt-br/assuntos/pcdt",
      "https://www.gov.br/conitec/pt-br/midias/protocolos/pcdt-asma.pdf",
      "https://www.gov.br/anvisa/pt-br/assuntos/medicamentos",
      "https://www.gov.br/inca/pt-br/assuntos/cancer",
      "https://www.gov.br/bvsms/pt-br/publicacoes",
      "https://www.gov.br/sus/pt-br",
      "https://bvsms.saude.gov.br/bvs/publicacoes/caderno_atencao_basica.pdf",
      "https://consultas.anvisa.gov.br/#/bulario/",
      "https://www.who.int/publications/i/item/9789240015128",
      "https://www.cdc.gov/antibiotic-use/index.html",
      "https://www.nice.org.uk/guidance/ng80",
      "https://www.fda.gov/drugs/drug-safety-and-availability",
      "https://www.ema.europa.eu/en/medicines",
      "https://portal.cfm.org.br/etica-medica/",
      "https://cfm.org.br/resolucoes/",
      "https://www.cardiol.br/diretrizes/",
      "https://www.sbp.com.br/imprensa/detalhe/nid/diretriz/",
      "https://sbpt.org.br/portal/diretrizes/",
      "https://www.febrasgo.org.br/pt/noticias",
      "https://www.amib.org.br/diretrizes",
      "https://sbim.org.br/calendarios-de-vacinacao",
      "https://diabetes.org.br/diretrizes/",
      "https://www.sbn.org.br/profissional/",
      "https://sbot.org.br/diretrizes/",
      "https://www.idsociety.org/practice-guideline/",
      "https://kdigo.org/guidelines/",
      "https://www.heart.org/en/health-topics",
      "https://www.escardio.org/Guidelines",
      "https://www.ersnet.org/guidelines/",
      "https://ginasthma.org/reports/",
      "https://goldcopd.org/2025-gold-report/",
      "https://diabetesjournals.org/care/article/48",
      "https://www.aap.org/en/patient-care/",
      "https://www.acog.org/clinical",
    ];

    for (const url of tier1Urls) {
      const result = classifyClinicalCitationUrl(url);
      expect(result.allowed, `Esperava aprovação Tier 1 para ${url}`).toBe(true);
      if (result.allowed) {
        expect(result.tier).toBe("tier1_guideline");
        expect(result.sourceLabel.length).toBeGreaterThan(0);
        expect(result.canonicalUrl.startsWith("https://")).toBe(true);
      }
    }

    // Porta padrão :443 deve ser aceita e canonicamente normalizada
    const explicit443 = classifyClinicalCitationUrl("https://www.who.int:443/health");
    expect(explicit443.allowed).toBe(true);
    if (explicit443.allowed) {
      expect(explicit443.canonicalUrl).toBe("https://www.who.int/health");
    }
  });

  it("aprova periódicos e bases revisadas por pares Tier 2 com rótulos específicos", () => {
    const tier2Urls = [
      "https://pubmed.ncbi.nlm.nih.gov/12345678/",
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC1/",
      "https://www.ncbi.nlm.nih.gov/books/NBK1234/",
      "https://www.cochranelibrary.com/cdsr/doi/10.1002/14651858",
      "https://www.nejm.org/doi/full/10.1056/NEJMoa123",
      "https://www.thelancet.com/journals/lancet/article/PIIS0140",
      "https://jamanetwork.com/journals/jama/fullarticle/123",
      "https://www.bmj.com/content/380/bmj.p123",
      "https://www.scielo.br/j/abc/a/12345/",
      "https://scielo.org/pt/",
      "https://www.annals.org/aim/fullarticle/123",
      "https://www.nature.com/articles/s41591-024-0001",
      "https://www.uptodate.com/contents/community-acquired-pneumonia",
      "https://www.dynamed.com/condition/pneumonia",
      "https://www.ahajournals.org/doi/10.1161/CIR",
      "https://erj.ersjournals.com/content/60",
      "https://publications.aappublications.org/content/150",
      "https://academic.oup.com/eurheartj/article/45",
      "https://www.sciencedirect.com/science/article/pii/S0000",
      "https://link.springer.com/article/10.1007/s00134",
    ];

    for (const url of tier2Urls) {
      const result = classifyClinicalCitationUrl(url);
      expect(result.allowed, `Esperava aprovação Tier 2 para ${url}`).toBe(true);
      if (result.allowed) {
        expect(result.tier).toBe("tier2_peer_reviewed");
        expect(result.sourceLabel.length).toBeGreaterThan(0);
      }
    }

    const pubmed = classifyClinicalCitationUrl("https://pubmed.ncbi.nlm.nih.gov/12345678/");
    expect(pubmed.allowed).toBe(true);
    if (pubmed.allowed) {
      expect(pubmed.sourceLabel).toBe("PubMed / NCBI");
    }

    const pmc = classifyClinicalCitationUrl("https://pmc.ncbi.nlm.nih.gov/articles/PMC1/");
    expect(pmc.allowed).toBe(true);
    if (pmc.allowed) {
      expect(pmc.sourceLabel).toBe("PMC / NCBI");
    }
  });

  it("rejeita adversarialmente protocolos inseguros, spoofing, gov.br fora de saúde, blogs leigos, credenciais, portas e alvos SSRF", () => {
    const adversarialUrls = [
      // Protocolos não-HTTPS
      "http://pubmed.ncbi.nlm.nih.gov/1",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "ftp://www.who.int/guideline.pdf",
      // Spoofing de subdomínio e domínio
      "https://pubmed.ncbi.nlm.nih.gov.evil.com/x",
      "https://evil-who.int/guidelines",
      "https://gov.br.evil.com/saude/pcdt",
      "https://fakesaude.gov.br/pcdt",
      // gov.br fora de saúde e path traversal
      "https://www.gov.br/receitafederal/pt-br",
      "https://www.gov.br/receitafederal/saude",
      "https://www.gov.br/saude/../receitafederal/pt-br",
      "https://www.gov.br/",
      "https://receita.economia.gov.br/saude",
      "https://saude.economia.gov.br/pt-br",
      // Blogs leigos e sites não curados
      "https://blogmedicoaleatorio.com.br/dica",
      "https://tuasaude.com/asma",
      "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc",
      // Credenciais embutidas
      "https://user:pass@www.who.int/guidelines",
      "https://pubmed.ncbi.nlm.nih.gov@evil.com/123",
      // Portas não padrão
      "https://www.who.int:8443/guidelines",
      "https://pubmed.ncbi.nlm.nih.gov:8080/123",
      // SSRF (IPv4, IPv6, decimal/hex, localhost, .local, .internal)
      "https://127.0.0.1/admin",
      "http://169.254.169.254/latest/meta-data",
      "https://169.254.169.254/latest/meta-data",
      "https://10.0.0.1/internal",
      "https://192.168.1.1/",
      "https://172.16.0.1/",
      "https://[::1]/admin",
      "https://[::ffff:127.0.0.1]/admin",
      "https://0x7f000001/admin",
      "https://2130706433/admin",
      "https://localhost/admin",
      "https://api.localhost/admin",
      "https://service.local/api",
      "https://metadata.google.internal/computeMetadata/v1/",
      // Vazias, malformadas e caracteres de controle
      "",
      "   ",
      "nao-e-uma-url",
      "https://www.who.int/ok\r\nX-Injected: 1",
    ];

    for (const url of adversarialUrls) {
      const result = classifyClinicalCitationUrl(url);
      expect(result.allowed, `Esperava rejeição adversarial para ${url}`).toBe(false);
      if (!result.allowed) {
        expect(result.reason.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("resolveAndFilterCitations — resolvedor anti-SSRF de redirects Vertex", () => {
  it("resolve redirect Vertex via HEAD (redirect: manual) para URL canônica Tier 1 e rejeita alvos SSRF/leigos/relativos", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      expect(init?.method).toBe("HEAD");
      expect(init?.redirect).toBe("manual");
      expect(init?.signal).toBeDefined();

      if (url.endsWith("/ok-pcdt")) {
        return new Response(null, {
          status: 302,
          headers: { location: "https://www.gov.br/saude/pcdt/asma" },
        });
      }
      if (url.endsWith("/ssrf-metadata")) {
        return new Response(null, {
          status: 302,
          headers: { location: "http://169.254.169.254/latest/meta-data" },
        });
      }
      if (url.endsWith("/ssrf-loopback")) {
        return new Response(null, {
          status: 301,
          headers: { location: "https://127.0.0.1/admin" },
        });
      }
      if (url.endsWith("/blog-leigo")) {
        return new Response(null, {
          status: 302,
          headers: { location: "https://tuasaude.com/asma" },
        });
      }
      if (url.endsWith("/relative-location")) {
        return new Response(null, {
          status: 302,
          headers: { location: "/internal/path" },
        });
      }
      if (url.endsWith("/protocol-relative")) {
        return new Response(null, {
          status: 302,
          headers: { location: "//www.gov.br/saude/pcdt/asma" },
        });
      }
      if (url.endsWith("/chained-vertex")) {
        return new Response(null, {
          status: 302,
          headers: {
            location: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/hop2",
          },
        });
      }
      return new Response(null, { status: 200 });
    });

    const result = await resolveAndFilterCitations(
      [
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/ok-pcdt",
          title: "PCDT Asma — Ministério da Saúde",
          citedExcerpt: "Corticoide inalatório como base do tratamento.",
        },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/ssrf-metadata",
          title: "Metadata",
        },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/ssrf-loopback",
          title: "Loopback",
        },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/blog-leigo",
          title: "Tua Saúde",
        },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/relative-location",
          title: "Relative",
        },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/protocol-relative",
          title: "Protocol Relative",
        },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/chained-vertex",
          title: "Chained",
        },
      ],
      { fetchFn: fetchMock, timeoutMs: 500, maxResolutions: 8 },
    );

    expect(fetchMock).toHaveBeenCalledTimes(7);
    expect(result.filteredOutCount).toBe(6);
    expect(result.citations).toEqual([
      {
        title: "PCDT Asma — Ministério da Saúde",
        url: "https://www.gov.br/saude/pcdt/asma",
        tier: "tier1_guideline",
        sourceLabel: "Ministério da Saúde (gov.br)",
        citedExcerpt: "Corticoide inalatório como base do tratamento.",
      },
    ]);
  });

  it("nunca executa HEAD para hosts diferentes de vertexaisearch.cloud.google.com (nem variações inseguras do próprio host)", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status: 302 }));

    const result = await resolveAndFilterCitations(
      [
        { url: "https://pubmed.ncbi.nlm.nih.gov/999999/", title: "PubMed Artigo" },
        { url: "https://tuasaude.com/febre", title: "Blog" },
        { url: "http://vertexaisearch.cloud.google.com/grounding-api-redirect/http-only" },
        { url: "https://sub.vertexaisearch.cloud.google.com/grounding-api-redirect/sub" },
        { url: "https://vertexaisearch.cloud.google.com:8443/grounding-api-redirect/port" },
        { url: "https://user@vertexaisearch.cloud.google.com/grounding-api-redirect/cred" },
      ],
      { fetchFn: fetchMock },
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]?.url).toBe("https://pubmed.ncbi.nlm.nih.gov/999999/");
    expect(result.filteredOutCount).toBe(5);
  });

  it("descarta com segurança quando HEAD estoura timeout ou falha na rede sem derrubar o fluxo", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/hang")) {
        return new Promise<Response>(() => {
          // Simula servidor lento/travado que ignora signal
        });
      }
      if (url.endsWith("/network-err")) {
        throw new Error("ECONNRESET");
      }
      return new Response(null, {
        status: 302,
        headers: { location: "https://www.nejm.org/doi/full/10.1056/NEJMoa999" },
      });
    });

    const result = await resolveAndFilterCitations(
      [
        { url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/hang" },
        { url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/network-err" },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/ok-nejm",
          title: "NEJM Trial",
        },
      ],
      { fetchFn: fetchMock, timeoutMs: 40 },
    );

    expect(result.filteredOutCount).toBe(2);
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]?.url).toBe("https://www.nejm.org/doi/full/10.1056/NEJMoa999");
    expect(result.citations[0]?.tier).toBe("tier2_peer_reviewed");
  });

  it("respeita maxResolutions e deduplica URLs canônicas finais sem inflar filteredOutCount", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/dup-1") || url.endsWith("/dup-2")) {
        return new Response(null, {
          status: 302,
          headers: { location: "https://www.who.int/guidelines/asthma" },
        });
      }
      return new Response(null, {
        status: 302,
        headers: { location: "https://www.nice.org.uk/guidance/ng80" },
      });
    });

    const result = await resolveAndFilterCitations(
      [
        { url: "https://www.who.int/guidelines/asthma", title: "WHO Direct" },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/dup-1",
          title: "WHO Redirect 1",
        },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/dup-2",
          title: "WHO Redirect 2",
        },
        {
          url: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/over-budget",
          title: "NICE Over Budget",
        },
      ],
      { fetchFn: fetchMock, maxResolutions: 2 },
    );

    // Somente 2 chamadas HEAD permitidas pelo limite maxResolutions = 2
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // 1 citação excedeu o limite de resoluções e foi descartada
    expect(result.filteredOutCount).toBe(1);
    // As 3 citações válidas apontando para a mesma URL canônica foram deduplicadas em 1
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]?.url).toBe("https://www.who.int/guidelines/asthma");
    expect(result.citations[0]?.title).toBe("WHO Direct");
  });
});
