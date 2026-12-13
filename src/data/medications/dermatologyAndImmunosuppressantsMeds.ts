import type { UnifiedMedication } from "../medicationDatabase";

export const DERMATOLOGY_AND_IMMUNOSUPPRESSANTS_MEDS: UnifiedMedication[] = [
  // ==========================================
  // 10. DERMATOLOGIA, ANTIFÚNGICOS E IMUNOSSUPRESSORES
  // ==========================================
  // --- 10.1 Corticoides Tópicos (Baixa a Muito Alta Potência) ---
  {
    id: "hidrocortisona-creme-1",
    name: "Acetato de Hidrocortisona 1% (10 mg/g) creme dermatológico (Berlison, Stiefcortil)",
    activeIngredient: "Acetato de hidrocortisona",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (30 g)",
    defaultPosology:
      "Aplicar camada fina sobre as lesões 1 a 2 vezes ao dia por 7 a 14 dias (baixa potência — seguro para face, dobras e lactentes).",
  },
  {
    id: "desonida-creme-0-05",
    name: "Desonida 0,05% (0,5 mg/g) creme / loção dermatológica (Desonol, Steronide)",
    activeIngredient: "Desonida",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (30 g)",
    defaultPosology:
      "Aplicar camada fina nas lesões 1 a 2 vezes ao dia por 7 a 14 dias (baixa potência — dermatite atópica leve, face e intertrigo).",
  },
  {
    id: "mometasona-creme-0-1",
    name: "Furoato de Mometasona 0,1% (1 mg/g) creme dermatológico (Elocom, Topison)",
    activeIngredient: "Furoato de mometasona",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (20 g)",
    defaultPosology:
      "Aplicar camada fina sobre as áreas afetadas 1 vez ao dia por 7 a 14 dias (média-alta potência; evitar uso prolongado em face e dobras).",
  },
  {
    id: "betametasona-creme-0-05",
    name: "Dipropionato de Betametasona 0,05% (0,5 mg/g) creme dermatológico (Diprosone)",
    activeIngredient: "Dipropionato de betametasona",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (30 g)",
    defaultPosology:
      "Aplicar camada fina sobre as lesões 1 a 2 vezes ao dia por até 14 dias (alta potência — tronco e membros; evitar face e genitais).",
  },
  {
    id: "clobetasol-creme-0-05",
    name: "Propionato de Clobetasol 0,05% (0,5 mg/g) creme / pomada dermatológica (Psorex)",
    activeIngredient: "Propionato de clobetasol",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (30 g)",
    defaultPosology:
      "Aplicar camada fina sobre placas espessas (psoríase/líquen) 1 a 2 vezes ao dia por no máximo 2 semanas (muito alta potência — máx 50 g/semana; proibido em face/dobras).",
  },
  {
    id: "clobetasol-locao-capilar-0-05",
    name: "Propionato de Clobetasol 0,05% (0,5 mg/g) solução capilar (Psorex Capilar)",
    activeIngredient: "Propionato de clobetasol",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 frasco (50 g)",
    defaultPosology:
      "Aplicar pequena quantidade diretamente no couro cabeludo afetado 1 a 2 vezes ao dia por até 2 semanas (psoríase de couro cabeludo).",
  },

  // --- 10.2 Imunomoduladores Tópicos, Psoríase, Barreiras, Escabiose e Impetigo ---
  {
    id: "tacrolimo-pomada-0-03",
    name: "Tacrolimo Monoidratado 0,03% (0,3 mg/g) pomada dermatológica (Tarfic 0,03%, Protopic)",
    activeIngredient: "Tacrolimo monoidratado",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (30 g)",
    defaultPosology:
      "Aplicar camada fina sobre áreas sensíveis (face, pálpebras, dobras) 2 vezes ao dia na crise; terapia proativa 2x/semana na dermatite atópica (>= 2 anos).",
  },
  {
    id: "tacrolimo-pomada-0-1",
    name: "Tacrolimo Monoidratado 0,1% (1 mg/g) pomada dermatológica (Tarfic 0,1%, Protopic)",
    activeIngredient: "Tacrolimo monoidratado",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (30 g)",
    defaultPosology:
      "Aplicar camada fina nas áreas afetadas 2 vezes ao dia até remissão; terapia proativa 2x/semana em adultos e >= 16 anos (não causa atrofia cutânea).",
  },
  {
    id: "pimecrolimo-creme-1",
    name: "Pimecrolimo 1% (10 mg/g) creme dermatológico (Elidel)",
    activeIngredient: "Pimecrolimo",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (15 g)",
    defaultPosology:
      "Aplicar camada fina sobre lesões leves a moderadas de dermatite atópica (incluindo face e pescoço) 2 vezes ao dia até desaparecimento dos sintomas.",
  },
  {
    id: "calcipotriol-betametasona-gel",
    name: "Calcipotriol 50 mcg/g + Dipropionato de Betametasona 0,5 mg/g gel / pomada (Daivobet)",
    activeIngredient: "Calcipotriol + dipropionato de betametasona",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 frasco aplicador (30 g)",
    defaultPosology:
      "Aplicar sobre as placas de psoríase (corpo ou couro cabeludo) 1 vez ao dia por 4 a 8 semanas (máx 15 g/dia e <= 30% da superfície corporal).",
  },
  {
    id: "ureia-10-creme-hidratante",
    name: "Ureia 10% creme hidratante emoliente reparador de barreira (Ureadin 10, Nutraplus 10%)",
    activeIngredient: "Ureia",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 frasco (200 g)",
    defaultPosology:
      "Aplicar generosamente em todo o corpo 2 vezes ao dia, preferencialmente até 3 minutos após o banho morno (emoliente base da dermatite atópica e xerose).",
  },
  {
    id: "permetrina-locao-5",
    name: "Permetrina 5% (50 mg/mL) loção dermatológica (Nedax Plus, Kwell 5%)",
    activeIngredient: "Permetrina",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 frasco (60 mL)",
    defaultPosology:
      "Escabiose: aplicar do pescoço aos pés à noite (em lactentes incluir couro cabeludo poupando olhos/boca), lavar após 8 a 14 horas e repetir em 7 dias; tratar contactantes simultaneamente.",
  },
  {
    id: "mupirocina-pomada-2",
    name: "Mupirocina 2% (20 mg/g) pomada dermatológica (Bactroban)",
    activeIngredient: "Mupirocina",
    route: "Uso Tópico",
    category: "antibioticos",
    defaultQuantity: "1 bisnaga (15 g)",
    defaultPosology:
      "Aplicar sobre as lesões de impetigo localizado de 8 em 8 horas (3 vezes ao dia) durante 5 a 7 dias após higiene local com água e sabonete.",
  },

  // --- 10.3 Antifúngicos Dermatológicos e Sistêmicos ---
  {
    id: "terbinafina-creme-1",
    name: "Cloridrato de Terbinafina 1% (10 mg/g) creme dermatológico (Lamisil, Funtyl)",
    activeIngredient: "Cloridrato de terbinafina",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (20 g)",
    defaultPosology:
      "Aplicar camada fina na lesão e 2 cm ao redor 1 a 2 vezes ao dia durante 1 a 2 semanas (1ª escolha em tinea pedis, corporis e cruris).",
  },
  {
    id: "terbinafina-250mg",
    name: "Cloridrato de Terbinafina 250 mg comprimido (Lamisil 250 mg)",
    activeIngredient: "Cloridrato de terbinafina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "28 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (250 mg) via oral 1 vez ao dia: 6 semanas para onicomicose de mãos, 12 semanas para onicomicose de pés (solicitar TGO/TGP basal).",
  },
  {
    id: "cetoconazol-creme-2",
    name: "Cetoconazol 2% (20 mg/g) creme dermatológico (Nizoral Creme, Cetonax)",
    activeIngredient: "Cetoconazol",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (30 g)",
    defaultPosology:
      "Aplicar sobre a área afetada 1 a 2 vezes ao dia durante 2 a 4 semanas (dermatofitoses, candidíase cutânea e pitiríase versicolor).",
  },
  {
    id: "cetoconazol-xampu-2",
    name: "Cetoconazol 2% (20 mg/mL) xampu dermatológico (Nizoral Shampoo, Arcolan)",
    activeIngredient: "Cetoconazol",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 frasco (100 mL)",
    defaultPosology:
      "Aplicar no couro cabeludo ou pele afetada, deixar agir por 5 minutos e enxaguar: 2 a 3x/semana por 4 semanas (dermatite seborreica) ou 1x/dia por 5 dias (pitiríase versicolor).",
  },
  {
    id: "miconazol-creme-derm-2",
    name: "Nitrato de Miconazol 2% (20 mg/g) creme / loção dermatológica (Vodol, Daktarin)",
    activeIngredient: "Nitrato de miconazol",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 bisnaga (28 g)",
    defaultPosology:
      "Aplicar sobre a região afetada 2 vezes ao dia durante 2 a 4 semanas (manter por mais 7 dias após resolução clínica).",
  },
  {
    id: "itraconazol-100mg",
    name: "Itraconazol 100 mg cápsula dura (Sporanox, Traconal)",
    activeIngredient: "Itraconazol",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "28 cápsulas",
    defaultPosology:
      "Tomar imediatamente após refeição principal: 200 mg (2 cápsulas) 1 a 2x/dia conforme micose (pulsoterapia onicomicose: 200 mg 12/12h por 7 dias/mês por 2 a 3 meses).",
  },
  {
    id: "griseofulvina-500mg",
    name: "Griseofulvina 500 mg comprimido (Fulcin 500 mg)",
    activeIngredient: "Griseofulvina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tinea capitis (especialmente Microsporum canis): 20 a 25 mg/kg/dia (adultos 500 mg a 1000 mg/dia) via oral com alimento gorduroso por 6 a 8 semanas.",
  },
  {
    id: "ciclopirox-esmalte-8",
    name: "Ciclopirox 8% (80 mg/g) esmalte terapêutico ungueal (Micolamina, Loprox Esmalte)",
    activeIngredient: "Ciclopirox",
    route: "Uso Tópico",
    category: "outros",
    defaultQuantity: "1 frasco (6 g)",
    defaultPosology:
      "Aplicar sobre a unha afetada em dias alternados no 1º mês, 2x/semana no 2º mês e 1x/semana a partir do 3º mês (remover com acetona semanalmente; onicomicose leve distal).",
  },

  // --- 10.4 Imunossupressores & Terapias Sistêmicas (Reumatologia / Psoríase) ---
  {
    id: "metotrexato-2-5mg",
    name: "Metotrexato 2,5 mg comprimido (Tecnomet, Metrotex) — USO SEMANAL",
    activeIngredient: "Metotrexato",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "24 comprimidos",
    defaultPosology:
      "DOSE EXCLUSIVAMENTE SEMANAL (1 dia fixo por semana — NUNCA DIÁRIO): tomar 10 mg a 25 mg (4 a 10 comprimidos) 1 vez por semana + Ácido Fólico 5 mg no dia seguinte.",
  },
  {
    id: "azatioprina-50mg",
    name: "Azatioprina 50 mg comprimido revestido (Imuran 50 mg)",
    activeIngredient: "Azatioprina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "60 comprimidos",
    defaultPosology:
      "Tomar 1 a 3 comprimidos (50 mg a 150 mg; alvo 1,5 a 2,5 mg/kg/dia) via oral após refeições (monitorar hemograma e função hepática; evitar associação com alopurinol).",
  },
  {
    id: "micofenolato-mofetila-500mg",
    name: "Micofenolato de Mofetila 500 mg comprimido revestido (CellCept 500 mg)",
    activeIngredient: "Micofenolato de mofetila",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "120 comprimidos",
    defaultPosology:
      "Tomar 1 a 2 comprimidos (500 mg a 1000 mg) via oral de 12 em 12 horas (dose alvo 2000 mg/dia; teratogênico — exige contracepção dupla eficaz).",
  },
  {
    id: "metilprednisolona-500mg-ev",
    name: "Succinato Sódico de Metilprednisolona 500 mg pó liofilizado injetável EV (Solu-Medrol 500 mg)",
    activeIngredient: "Succinato sódico de metilprednisolona",
    route: "Uso Intravenoso",
    category: "outros",
    defaultQuantity: "3 frascos-ampola",
    defaultPosology:
      "Pulsoterapia venosa (miopatia inflamatória grave / vasculite): infundir 500 mg a 1000 mg diluídos em 250 mL SF 0,9% EV em 1 a 2 horas por 3 dias consecutivos sob monitorização.",
  },
  {
    id: "ciclosporina-50mg",
    name: "Ciclosporina 50 mg cápsula mole microemulsão (Sandimmun Neoral 50 mg)",
    activeIngredient: "Ciclosporina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "50 cápsulas",
    defaultPosology:
      "Tomar dose calculada de 2,5 a 5 mg/kg/dia via oral divididos de 12 em 12 horas (monitorar PA, creatinina sérica e eletrólitos).",
  },
  {
    id: "ciclosporina-100mg",
    name: "Ciclosporina 100 mg cápsula mole microemulsão (Sandimmun Neoral 100 mg)",
    activeIngredient: "Ciclosporina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "50 cápsulas",
    defaultPosology:
      "Tomar 1 cápsula (100 mg) via oral de 12 em 12 horas conforme peso (2,5 a 5 mg/kg/dia; psoríase grave/dermatite atópica refratária).",
  },
  {
    id: "acitretina-10mg",
    name: "Acitretina 10 mg cápsula dura (Neotigason 10 mg)",
    activeIngredient: "Acitretina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 cápsulas",
    defaultPosology:
      "Tomar 1 cápsula (10 mg) via oral 1 vez ao dia com refeição (Lista C2 — Notificação Especial de Retinoides; teratogenicidade extrema — evitar gestação por 3 anos após término).",
    isSpecialControl: true,
  },
  {
    id: "acitretina-25mg",
    name: "Acitretina 25 mg cápsula dura (Neotigason 25 mg)",
    activeIngredient: "Acitretina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 cápsulas",
    defaultPosology:
      "Tomar 1 cápsula (25 mg) via oral 1 vez ao dia junto às refeições (Lista C2 — Notificação Especial de Retinoides; monitorar perfil lipídico e TGO/TGP; evitar gestação por 3 anos após suspensão).",
    isSpecialControl: true,
  },
];
