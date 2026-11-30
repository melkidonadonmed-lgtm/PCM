# Regras Oficiais para Emissão de Documentos Clínicos (PEC / e-SUS APS, SUS, Ministério da Saúde, ANVISA e CFM)

> **Consolidação normativa (Referência: Novembro/2026)**
>
> Este documento reúne as regras federais vigentes do **Ministério da Saúde (PEC / e-SUS APS e SUS)**, da **ANVISA** e do **Conselho Federal de Medicina (CFM)** para a emissão de receitas (simples, controle especial e antimicrobianos), atestados/declarações e encaminhamentos médicos.
>
> **Nota:** Protocolos municipais/estaduais de regulação assistencial e normas locais de Vigilância Sanitária (VISA) podem estabelecer exigências operacionais complementares.

---

## Quadro-Resumo do Arcabouço Legal Vigente

| Norma / Sistema | Órgão | Escopo Principal | Situação Atual |
| :--- | :--- | :--- | :--- |
| **Lei nº 5.991/1973 (Art. 35)** | Presidência / MS | Controle sanitário do comércio de medicamentos e requisitos formais de receita | Vigente |
| **Lei nº 9.787/1999** | Presidência / MS | Lei dos Genéricos — obrigatoriedade da **DCB** nas prescrições do SUS | Vigente |
| **Lei nº 13.732/2018** | Presidência / MS | Validade em **todo o território nacional** das receitas de controle especial | Vigente |
| **Portaria SVS/MS nº 344/1998** | ANVISA / MS | Regulamento técnico de substâncias e medicamentos sujeitos a controle especial | Vigente (modernizada pela RDC 1.000/2025) |
| **RDC nº 471/2021** | ANVISA | Prescrição, dispensação e controle de **antimicrobianos** | Vigente |
| **RDC nº 973/2025 + IN nº 360/2025** | ANVISA | Retenção obrigatória de receita para **agonistas de GLP-1** (desde 23/06/2025) | Vigente |
| **RDC nº 873/2024, RDC nº 1.000/2025 e RDC nº 1.028/2026** | ANVISA | **SNCR** (Sistema Nacional de Controle de Receituários), novos modelos físicos (18/05/2026) e receituário eletrônico nato-digital integrado (2026) | Vigente |
| **Resolução CFM nº 2.299/2021** | CFM | Emissão de documentos médicos eletrônicos | Vigente |
| **Resolução CFM nº 2.314/2022** | CFM | Prática da telemedicina e exigência de assinatura digital **ICP-Brasil** | Vigente |
| **Resolução CFM nº 2.381/2024** | CFM | Normatização unificada de atestados, declarações e documentos médicos (**revogou a Res. CFM nº 1.658/2002**) | Vigente |
| **Resolução CFM nº 2.382/2024** | CFM | Plataforma *Atesta CFM* para emissão/validação obrigatória de atestados | **Suspensa por decisão liminar da Justiça Federal** (não obrigatória) |
| **Portaria MS/GM nº 1.559/2008** | Ministério da Saúde | Política Nacional de Regulação do SUS (referência, contrarreferência e regulação do acesso) | Vigente |
| **Manual do PEC / e-SUS APS** | Ministério da Saúde | Fluxo SOAP, cabeçalhos CNES/CNS/CPF/CBO, autodistribuição de receitas e integração à **RNDS** | Vigente |

---

## 1. Regras Transversais do PEC / e-SUS APS e do SUS (Ministério da Saúde)

No **Prontuário Eletrônico do Cidadão (PEC)** do **e-SUS APS**, a emissão de receitas, atestados, encaminhamentos e solicitações ocorre na etapa **"P" (Plano)** do método **SOAP** (*Subjetivo, Objetivo, Avaliação e Plano*) durante o atendimento individual.

### 1.1 Chaves Obrigatórias nos Impressos e Cabeçalhos do PEC

| Entidade | Identificadores e Dados Obrigatórios | Função no Sistema / SUS |
| :--- | :--- | :--- |
| **Estabelecimento** | Nome da UBS/unidade + **CNES** (Cadastro Nacional de Estabelecimentos de Saúde) | Identifica oficialmente a unidade pública emissora no SUS |
| **Profissional** | Nome completo, inscrição no conselho de classe com **UF** (`CRM/UF`, `CRO/UF`, `COREN/UF`), **CBO** e **CNS** ou **CPF** | O **CBO** valida o escopo legal de prática da categoria profissional |
| **Cidadão (Paciente)** | Nome completo, **CPF** e/ou **CNS** (Cartão Nacional de Saúde) e **data de nascimento** | **CPF/CNS** são chaves de unicidade no e-SUS APS e SISAB; a data de nascimento apoia segurança posológica (pediatria/geriatria) |

### 1.2 Regras Operacionais do PEC e Integração SUS Digital

1. **Lista Padronizada e Registro Manual:** A prescrição prioriza a base padronizada de medicamentos (princípio ativo/DCB, concentração e forma farmacêutica), permitindo *Registro Manual* quando o item não constar na lista oficial.
2. **Autodistribuição (Separação Automática por Regime Sanitário):** Ao incluir na mesma consulta medicamentos de categorias sanitárias distintas (ex.: medicamento comum + medicamento de controle especial da Portaria 344/98), o PEC **separa automaticamente os itens** e gera os impressos próprios de cada categoria.
3. **Ambiente de Treinamento:** Documentos emitidos em modo de treinamento trazem obrigatoriamente a marca d'água **`INVÁLIDO`**, bloqueando uso clínico real.
4. **Prescrição Digital e RNDS:** Atendimentos, prescrições e atestados podem ser integrados à **Rede Nacional de Dados em Saúde (RNDS)**. O sistema suporta assinatura eletrônica via certificado **ICP-Brasil** ou conta **Gov.br (níveis Prata ou Ouro)**, respeitando o nível de assinatura exigido pela norma sanitária de cada classe de medicamento.

---

## 2. Receita Simples (Medicamentos Comuns e MIPs)

Aplica-se a medicamentos isentos de prescrição (MIPs) e medicamentos sob prescrição **sem retenção de receita** nem controle especial (tarja vermelha comum, como anti-hipertensivos, hipoglicemiantes orais, antitérmicos, etc.).

- **Base legal:** Lei nº 5.991/1973 (Art. 35), Lei nº 9.787/1999 (DCB obrigatória no SUS), Resoluções CFM nº 2.299/2021 e nº 2.314/2022, e regras operacionais do Programa Farmácia Popular do Brasil (PFPB).

### 2.1 Campos Obrigatórios

- **Emitente:** Nome completo do médico, número de inscrição no **CRM/UF**, **RQE** (obrigatório quando anunciar especialidade), endereço profissional/institucional e dados de contato (telefone e/ou e-mail). No SUS/PEC, inclui **CNES** e **CBO**.
- **Paciente:** Nome completo. Em documentos eletrônicos e no SUS, incluir **CPF** e/ou **CNS**; quanto ao endereço residencial (Art. 35 da Lei 5.991/73), diretrizes do Ministério da Saúde permitem complementação no ato da dispensação quando ausente na receita simples.
- **Medicamento e Posologia:**
  - Nome do fármaco pela **Denominação Comum Brasileira (DCB)** — **obrigatória no SUS** (Lei nº 9.787/99) e recomendada na rede privada.
  - Concentração/dosagem e forma farmacêutica.
  - Quantidade a dispensar.
  - Posologia detalhada: via de administração, dose por tomada, frequência/horários e duração do tratamento.
- **Data e Assinatura:** Data de emissão (e hora em sistemas digitais), assinatura manuscrita acompanhada de carimbo/CRM ou assinatura eletrônica.

### 2.2 Vias, Layout e Validade

- **Número de vias:** **1 via** (sem retenção). No padrão impresso do PEC em A4 paisagem, ocupa a metade da folha com linha de corte central (`✂`).
- **Validade:**
  - **Regra geral (dispensação privada comum):** A Lei nº 5.991/73 não fixa prazo nacional único para receita simples; farmácias e protocolos municipais do SUS costumam adotar de 30 a 180 dias conforme política local para uso contínuo.
  - **Programa Farmácia Popular do Brasil (Ministério da Saúde):**
    - **180 dias (6 meses):** medicamentos de uso crônico cobertos pelo programa (hipertensão, diabetes, asma, dislipidemia, rinite, Parkinson, osteoporose, glaucoma), laudos/atestados para fraldas geriátricas e autorizações do Programa Dignidade Menstrual.
    - **365 dias (1 ano):** prazo exclusivo para receitas de **contraceptivos (anticoncepcionais)**.
- **Formato digital:** Aceita assinatura eletrônica avançada ou qualificada. Em atendimentos por **telemedicina** (Res. CFM nº 2.314/2022), exige assinatura digital **ICP-Brasil**. Para receita simples física, cópia escaneada/foto enviada por meio eletrônico costuma ser aceita na dispensação comum, embora o padrão recomendado pelo CFM seja a emissão nato-digital assinada.

---

## 3. Receita de Controle Especial e Notificações de Receita (Portaria SVS/MS nº 344/1998 e SNCR)

Regula entorpecentes, psicotrópicos, retinóides, imunossupressores (talidomida), anabolizantes e demais substâncias sujeitas a controle especial.

> [!IMPORTANT]
> **Regra de integridade física:** Toda receita ou notificação de controle especial deve ser legível, **sem emendas ou rasuras**. Quantidades devem ser expressas obrigatoriamente em **algarismos arábicos e por extenso**.

### 3.1 Campos Obrigatórios Gerais (Portaria 344/98)

1. **Emitente:** Nome completo, CRM/UF, endereço completo do consultório ou instituição, telefone e carimbo/impressão legível.
2. **Paciente:** Nome completo, **endereço residencial completo** e **CPF** (nos modelos atualizados / SNCR).
3. **Medicamento:** Nome da substância (preferencialmente DCB) ou comercial, concentração, forma farmacêutica, posologia clara e **quantidade em algarismos arábicos e por extenso**.
4. **Data de emissão e assinatura:** Assinatura manuscrita (papel) ou **assinatura eletrônica qualificada ICP-Brasil** (nato-digital).
5. **Quadros de Identificação na Dispensação (papel):** Campos destinados ao preenchimento pela farmácia com dados do **Comprador** (nome, documento oficial, endereço e telefone) e do **Fornecedor** (farmacêutico/estabelecimento e data).

### 3.2 Tabela das Listas, Notificações, Vias e Limites (Portaria 344/98)

| Tipo de Documento / Cor | Listas | Vias (Papel) | Limite de Substâncias / Receita | Validade | Quantidade Máxima por Receita |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Notificação de Receita "A"** *(Amarela)* | **A1, A2** (Entorpecentes) e **A3** (Psicotrópicos) | **1 via** (talonário VISA/SNCR) | **1 substância** | **30 dias** | Até **30 dias** de tratamento (máx. **5 ampolas** para injetáveis) |
| **Notificação de Receita "B"** *(Azul)* | **B1** (Psicotrópicos, ex.: clonazepam, diazepam) | **1 via** (talonário VISA/SNCR) | **1 substância** | **30 dias** | Até **60 dias** de tratamento (máx. **5 ampolas** para injetáveis) |
| **Notificação de Receita "B2"** *(Azul)* | **B2** (Anorexígenos) | **1 via** (talonário VISA/SNCR) | **1 substância** | **30 dias** | Até **30 dias** de tratamento |
| **Receita de Controle Especial** *(Branca)* | **C1** (antidepressivos, anticonvulsivantes, antipsicóticos, antiparkinsonianos etc.) e **C5** (anabolizantes) | **2 vias** (**1ª via retida na farmácia**; **2ª via paciente**) | Até **3 substâncias** da lista C1 | **30 dias** | Até **60 dias** de tratamento (máx. **5 ampolas**). **Exceção C1:** antiparkinsonianos e anticonvulsivantes permitem até **6 meses (180 dias)** |
| **Notificação de Receita Especial "C2"** *(Branca — Retinóides Sistêmicos)* | **C2** (ex.: isotretinoína sistêmica) | **1 via** + Termo de Consentimento | **1 substância** | **30 dias** | Até **30 dias** de tratamento *(Nota: retinóides tópicos usam Receita C1 em 2 vias)* |
| **Notificação de Receita Especial "C3"** *(Talidomida)* | **C3** (Talidomida) | **1 via** + Termo de Responsabilidade | **1 substância** | **20 dias** | Conforme protocolo e termo específico da lista C3 |

- **Quantidades acima do limite padrão:** Caso o tratamento exija quantidade superior ao teto de dias/ampolas, o médico deve anexar ou incluir **justificativa clínica expressa** contendo o CID ou diagnóstico, posologia detalhada, data e assinatura.
- **Validade nacional (Lei nº 13.732/2018):** Todas as receitas e notificações têm validade em todo o território nacional. Na contagem da ANVISA, o dia da emissão é o **"dia zero"** e o prazo expira no **30º dia corrido** (ou 20º para C3).
  - *Ressalva de fiscalização interestadual:* Os arts. 41 e 52 da Portaria 344/98 preveem apresentação de Notificações "A" e Receitas de Controle Especial oriundas de outra UF à autoridade sanitária local para visto/averiguação em até 72 horas, conforme exigência da Vigilância Sanitária estadual.

### 3.3 Modernização Digital e SNCR (RDC nº 873/2024, RDC nº 1.000/2025 e RDC nº 1.028/2026)

> [!WARNING]
> **Proibição absoluta de foto ou PDF escaneado:** Receitas de controle especial e notificações da Portaria 344/98 **não têm validade** quando enviadas como foto, imagem ou PDF escaneado de receita manuscrita.

1. **Documento Nato-Digital Obrigatório:** A receita eletrônica deve ser gerada nativamente por sistema integrado via API ao **Sistema Nacional de Controle de Receituários (SNCR)** da ANVISA, com numeração nacional unificada.
2. **Assinatura Eletrônica Qualificada:** Obrigatório certificado digital padrão **ICP-Brasil** (e-CPF).
3. **Fim das exigências físicas redundantes no meio digital:** Em prescrições eletrônicas integradas ao SNCR, deixam de ser exigidas "2 vias impressas" ou "receita anexa", pois o registro e a baixa ocorrem eletronicamente no sistema com validação via validador oficial (ITI/SNCR).
4. **Marcos de implementação (2024–2026):**
   - **18/07/2024:** Entrada em operação inicial do SNCR para gestão de numerações junto às Vigilâncias Sanitárias.
   - **13/02/2026:** Início da vigência geral dos dispositivos da **RDC nº 1.000/2025**.
   - **18/05/2026:** Novos modelos físicos de Notificações de Receita e Receitas de Controle Especial tornaram-se obrigatórios para emissão em papel.
   - **30/09/2026:** Disponibilização integral no SNCR para emissão e controle eletrônico de Notificações de Receita (incluindo A e B digitais).
   - **Outubro/2026:** Obrigatoriedade de validação integrada ao SNCR para Receitas de Controle Especial e Receitas Sujeitas à Retenção emitidas eletronicamente.

---

## 4. Receita de Antibióticos (Antimicrobianos) e Retenção Especial (Agonistas de GLP-1)

### 4.1 Antimicrobianos — RDC ANVISA nº 471/2021

- **Receituário e vias:** Receituário privativo do prescritor ou do estabelecimento de saúde (sem layout gráfico padronizado rígido), legível e sem rasuras, emitido em **2 (duas) vias**:
  - **2ª via:** **retida obrigatoriamente na farmácia/drogaria** (pública ou privada).
  - **1ª via:** carimbada/aviada e **devolvida ao paciente** *(atenção: ordem de retenção inversa à da Receita de Controle Especial da Portaria 344/98)*.
- **Campos obrigatórios na RDC nº 471/2021:**
  - **Paciente:** Nome completo, **idade** e **sexo** (campos expressamente obrigatórios).
  - **Medicamento:** Nome do medicamento ou substância pela **DCB**, dose/concentração, forma farmacêutica, posologia e quantidade (em algarismos arábicos).
  - **Emitente:** Nome completo do profissional com inscrição no Conselho Regional (ou nome da instituição), endereço completo, telefone, assinatura e carimbo/marcação gráfica.
  - **Data de emissão.**
- **Validade padrão:** **10 (dez) dias corridos** a contar da data de emissão, válida em todo o território nacional, para aviamento único.
- **Uso prolongado (Art. 9º — terapia > 30 dias):** Validade estendida para aquisições posteriores por até **90 (noventa) dias** a partir da emissão, **desde que** a receita contenha expressamente a indicação de **"uso contínuo"** e a **quantidade exata a ser utilizada a cada 30 dias**.
- **Limites e combinação na mesma folha:**
  - **Sem limite** do número de antimicrobianos na mesma receita.
  - **Pode** conter medicamentos comuns (receita simples) na mesma folha.
  - **NÃO pode** ser misturada na mesma folha com medicamentos de Controle Especial (Portaria 344/98).
- **Meio digital:** Não aceita foto ou cópia escaneada de receita manual. Exige emissão **nato-digital** com assinatura eletrônica (padrão avançado ou qualificado conforme RDC 1.000/2025; o CFM exige **ICP-Brasil** em telemedicina pela Res. 2.314/2022) e validação integrada ao SNCR.

### 4.2 Agonistas de GLP-1 e Similares — RDC ANVISA nº 973/2025 + IN nº 360/2025

Regra vigente desde **23 de junho de 2025** para medicamentos industrializados ou manipulados (isolados ou em associação) contendo **semaglutida**, **tirzepatida**, **liraglutida**, **dulaglutida** ou **lixisenatida**:

- **Emissão em 2 vias:** **2ª via retida** na farmácia/drogaria e **1ª via devolvida** ao paciente.
- **Validade:** **90 (noventa) dias** a partir da data de emissão, para **aviamento único**.
- **Rastreabilidade:** Movimentação registrada no **SNGPC** e, na via eletrônica, sujeita à validação integrada ao **SNCR** com assinatura digital **ICP-Brasil** (nato-digital).

---

## 5. Atestado Médico e Declarações (Resolução CFM nº 2.381/2024 e PEC)

A **Resolução CFM nº 2.381/2024** é a norma vigente que disciplina a emissão de documentos médicos no Brasil, tendo **revogado integralmente a Resolução CFM nº 1.658/2002**.

> [!IMPORTANT]
> **Situação da Resolução CFM nº 2.382/2024 (*Atesta CFM*):** Encontra-se **totalmente suspensa por decisão liminar da Justiça Federal** (3ª Vara Federal Cível do DF). O uso da plataforma *Atesta CFM* **não é obrigatório**; atestados físicos em papel e atestados digitais emitidos por prontuários eletrônicos regulares permanecem plenamente válidos.

### 5.1 Conferência de Identidade e Conteúdo Mínimo Obrigatório

- **Conferência obrigatória de identidade (Art. 3º):** Antes de emitir qualquer documento médico, é obrigatório conferir **documento de identidade oficial com foto** e indicar o **CPF** do paciente (ou do representante legal, inclusive para incapazes).
- **Requisitos mínimos obrigatórios em todo documento médico (Art. 2º):**
  1. **Identificação do médico:** Nome completo e número do **CRM/UF**.
  2. **Especialidade:** **RQE** (Registro de Qualificação de Especialista), quando houver.
  3. **Identificação do paciente:** Nome completo e **CPF** (quando houver; no SUS/PEC, incluir **CNS**).
  4. **Data de emissão.**
  5. **Assinatura:** Assinatura qualificada **ICP-Brasil** (se eletrônico) ou assinatura manuscrita com carimbo/número do CRM (se em papel).
  6. **Contato profissional:** Telefone e/ou e-mail.
  7. **Endereço:** Endereço profissional ou residencial do médico.
  8. **Dias de afastamento (específico do atestado de afastamento):** Quantidade expressa de dias de dispensa necessários à recuperação do paciente (recomenda-se em algarismos e por extenso, informando data de início).

### 5.2 Regra do CID-10 / CID-11 e Sigilo Médico (Art. 5º §§ 3º e 4º + LGPD)

- **Regra padrão:** **OMITIR o diagnóstico (codificado em CID-10/CID-11 ou por extenso)**. Dados de saúde são dados pessoais sensíveis protegidos pelo sigilo médico e pela LGPD.
- **Exceções taxativas em que o diagnóstico/CID pode constar:**
  1. Por **justa causa**;
  2. Por **dever legal** (ex.: doenças de notificação compulsória);
  3. Por **solicitação/autorização expressa do paciente** ou de seu representante legal.
- **Requisito formal quando autorizado pelo paciente:** A concordância deve estar **expressa no próprio atestado** (ex.: *"Autorizo a divulgação do CID neste documento"*, com ciência/assinatura quando aplicável) e **registrada no prontuário ou ficha clínica**.

### 5.3 Tipologia Oficial de Documentos na Resolução CFM nº 2.381/2024

- **Atestado médico de afastamento:** Justifica ausência e dispensa de atividades laborais/escolares por quantidade determinada de dias.
- **Atestado de acompanhamento:** Confirma a presença de acompanhante do paciente em consulta ou procedimento, com indicação de data e período/tempo.
- **Declaração de comparecimento:** Atesta apenas horas de presença na unidade de saúde (sem recomendação de afastamento); o abono de falta trabalhista depende de anuência do empregador. No PEC/e-SUS APS, pode ser emitida para paciente ou acompanhante.
- **Outros documentos tipificados pela norma:** Atestado de saúde (aptidão física, licença-maternidade, etc.), Atestado de Saúde Ocupacional (ASO — NR-7), Relatório médico circunstanciado/especializado, Parecer técnico, Laudo médico/pericial, Solicitação de exames, Resumo ou sumário de alta e Declaração de óbito.

---

## 6. Encaminhamento Médico / Guia de Referência e Contrarreferência (SUS, MS, PEC e CFM)

O encaminhamento organiza a coordenação do cuidado na Rede de Atenção à Saúde (RAS), regido pela **Política Nacional de Regulação do SUS (Portaria MS/GM nº 1.559/2008)**, pelo **PEC / e-SUS APS** (integrado a centrais como o **SISREG**) e pelos preceitos éticos do **CFM** (a regulação do acesso assistencial é ato médico privativo baseado em critérios técnicos e protocolos clínicos).

### 6.1 Fluxo de Referência e Contrarreferência

- **Referência:** Encaminhamento do paciente da Atenção Primária à Saúde (APS) para serviços de média ou alta complexidade (especialidades médicas, exames especializados ou atenção hospitalar) quando esgotada a resolutividade local.
- **Contrarreferência:** Devolução formal do caso pelo especialista ou serviço hospitalar ao médico da APS de origem, com diagnóstico, conduta realizada e plano de seguimento para continuidade do cuidado.

### 6.2 Campos Obrigatórios e Recomendados no PEC / Guia SUS

1. **Cabeçalho institucional e solicitante:** Nome da UBS/estabelecimento + **CNES**, nome do médico solicitante, **CRM/UF**, **CBO** e **CNS/CPF**.
2. **Identificação do paciente:** Nome completo, **CNS** e/ou **CPF**, data de nascimento, endereço e telefone atualizado para contato da regulação.
3. **Especialidade ou procedimento de destino:** Destino assistencial pretendido (com complemento/subespecialidade quando aplicável).
4. **Hipótese diagnóstica / Problema de saúde:** Preenchimento obrigatório vinculado a código **CID-10** ou **CIAP-2**.
5. **Classificação de Risco / Prioridade (padrão SISREG):** Define a ordem técnica de atendimento na fila regulada (não meramente cronológica):
   - **Eletivo:** Quadro estável, aguarda fluxo regular de vagas.
   - **Prioritário:** Risco de agravo rápido, dor incapacitante ou vulnerabilidade clínica que demanda agilidade.
   - **Urgência / Emergência:** Quadro agudo que requer redirecionamento imediato para pronto atendimento/UPA/hospital ou acionamento do SAMU, com contato direto com o médico regulador.
6. **Resumo clínico fundamentado (motivo e observações clínicas):** Essencial para evitar devolução ou indeferimento pela central reguladora. Deve conter:
   - Motivo objetivo do encaminhamento e história clínica sucinta;
   - Achados relevantes do exame físico;
   - Exames complementares já realizados na APS (com resultados e datas);
   - Tratamentos prévios tentados e resposta clínica.
7. **Quadro de Contrarreferência:** Espaço reservado na guia impressa para preenchimento pelo serviço/especialista receptor no retorno à APS.
8. **Data, local e assinatura:** Assinatura manuscrita + carimbo/CRM ou assinatura digital **ICP-Brasil**.

---

## 7. Tabela Comparativa Geral e Checklist de Conformidade

### 7.1 Visão Comparativa Rápida

| Documento | Norma Principal | Vias e Retenção | Validade | Limites / Regras Críticas | Assinatura Digital (Meio Eletrônico) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Receita Simples** | Lei 5.991/73; Lei 9.787/99; PFPB | **1 via** (sem retenção) | Geral: s/ prazo legal único.<br>Farmácia Popular: **180 dias** (crônicos) / **365 dias** (contraceptivos) | **DCB obrigatória no SUS**; posologia e duração completas | Avançada ou qualificada (**ICP-Brasil obrigatória** em telemedicina — CFM 2.314/22) |
| **Controle Especial (C1 / C5)** | Portaria 344/98; Lei 13.732/18; RDC 1.000/25 | **2 vias** (**1ª via retida**; 2ª via paciente) | **30 dias** (nacional) | Máx. **3 substâncias** C1; até **60 dias** (ou **180 dias** p/ antiparkinsonianos e anticonvulsivantes); qtd. em algarismos **e por extenso**; endereço do paciente | **Obrigatória ICP-Brasil** + **nato-digital** integrada ao **SNCR** |
| **Notificações A / B / B2 / C2 / C3** | Portaria 344/98; RDC 1.000/25 | **1 via** (talonário oficial ou SNCR) | **30 dias** (**20 dias** p/ C3 Talidomida) | **1 substância** por notificação; A/B2/C2 até **30 dias**; B1 até **60 dias**; máx. 5 ampolas; qtd. em algarismos **e por extenso** | **Obrigatória ICP-Brasil** + **nato-digital** integrada ao **SNCR** |
| **Antimicrobianos** | RDC ANVISA 471/2021; RDC 1.000/25 | **2 vias** (**2ª via retida**; 1ª via paciente) | **10 dias** (ou até **90 dias** se "uso contínuo" c/ qtd. a cada 30 dias) | **Idade e sexo** obrigatórios; sem limite de itens; **proibido misturar com Portaria 344/98** na mesma folha | **Nato-digital** com validação integrada ao **SNCR** (ICP-Brasil exigida pelo CFM em telemedicina) |
| **Agonistas de GLP-1** | RDC 973/2025 + IN 360/2025 | **2 vias** (**2ª via retida**; 1ª via paciente) | **90 dias** (aviamento único) | Semaglutida, tirzepatida, liraglutida, dulaglutida e lixisenatida; registro no SNGPC | **Nato-digital** com assinatura **ICP-Brasil** / **SNCR** |
| **Atestado Médico** | Res. CFM 2.381/2024 | **1 via** (entregue ao paciente) | Conforme dias de afastamento informados | Conferir **doc. c/ foto e CPF**; endereço/contato médico; **CID-10/11 omitido por padrão** (só c/ autorização expressa no atestado e prontuário) | **ICP-Brasil** (Atesta CFM / Res. 2.382/24 está **suspensa**) |
| **Encaminhamento (SUS)** | Portaria MS 1.559/2008; Manual PEC/SISREG | **1 via** (guia de referência/contrarreferência) | Conforme protocolo da central de regulação | **CNES, CBO, CNS/CPF**, especialidade destino, **CID-10/CIAP-2**, **classificação de risco** e resumo clínico | **ICP-Brasil** (ou padrão autenticado do PEC/RNDS) |

### 7.2 Checklist de Validação Antes da Emissão

**Em Papel (Presencial):**
- [ ] Cabeçalho completo (Médico, CRM/UF, RQE se especialista, endereço e contato; no SUS, CNES e CBO).
- [ ] Identificação do paciente conforme o documento (CPF/doc. com foto no atestado; endereço completo na Portaria 344/98; **idade e sexo** nos antimicrobianos).
- [ ] Separação estrita em folhas próprias: nunca misturar Portaria 344/98 com antimicrobianos na mesma receita.
- [ ] Quantidade em algarismos e **por extenso** nas receitas de controle especial (Portaria 344/98).
- [ ] Atestado sem CID por padrão (só incluir se solicitado/autorizado expressamente pelo paciente no documento e no prontuário).
- [ ] Data local correta, assinatura manuscrita e carimbo legível sem rasuras.

**Em Meio Digital:**
- [ ] Documento gerado **nativamente em formato digital** (nunca foto ou scan de papel para controlados, antimicrobianos ou GLP-1).
- [ ] Assinatura eletrônica qualificada padrão **ICP-Brasil** (obrigatória para Portaria 344/98, atestados eletrônicos CFM e telemedicina).
- [ ] Integração/numeração **SNCR** para receituários de controle especial e sujeitos à retenção (conforme cronograma ANVISA 2026).

---

## 8. Alinhamento com o PresCMed (`PCM`) — Pontos de Atenção Regulatória

Em referência à especificação vigente do repositório ([`CLINICAL_AND_RUNTIME_SPEC.md`](CLINICAL_AND_RUNTIME_SPEC.md)), o PresCMed já implementa corretamente os três regimes sanitários separados na folha A4 paisagem (Simples 1 via, Antimicrobiano 2 vias com retenção da 2ª via, Controle Especial 2 vias com retenção da 1ª via e quadros de comprador/fornecedor), o aviso `.no-print` para talonários de Notificação de Receita, o sigilo condicional de CID-10 no atestado e o cabeçalho institucional/SUS.

Com base nesta atualização normativa (2024–2026), ficam mapeados **4 pontos de evolução futura** caso se deseje atualizar o aplicativo posteriormente:

1. **Atestado Médico (`Resolução CFM nº 2.381/2024`):** Atualizar as referências normativas da antiga `Res. CFM nº 1.658/2002` (revogada) para a **`Res. CFM nº 2.381/2024`**, garantindo destaque ao **CPF do paciente** e registro explícito no texto do atestado quando o paciente autorizar a exibição do CID-10.
2. **Antimicrobianos (`RDC nº 471/2021`):** Garantir que os campos **idade e sexo do paciente** sejam sempre exibidos/solicitados de forma explícita na receita de antimicrobianos.
3. **Agonistas de GLP-1 (`RDC nº 973/2025` + `IN nº 360/2025`):** Avaliar a criação de subclasse/regra específica de retenção em 2 vias (retenção da 2ª via, validade de 90 dias) para semaglutida, tirzepatida, liraglutida, dulaglutida e lixisenatida.
4. **SNCR (`RDC nº 1.000/2025`):** Como o PresCMed é uma SPA 100% client-side voltada à impressão física e exportação PDF, documentar claramente ao usuário que a emissão puramente eletrônica de controlados e antimicrobianos exige assinatura **ICP-Brasil** e integração **SNCR**.
