import type { UnifiedMedication } from "../medicationDatabase";

export const GYNECOLOGY_OBSTETRICS_AND_UROLOGY_MEDS: UnifiedMedication[] = [
  // ==========================================
  // 9. GINECOLOGIA, OBSTETRÍCIA E UROGINECOLOGIA
  // ==========================================
  // --- 9.1 Contracepção, SOP e Indução de Ovulação ---
  {
    id: "etinilestradiol-drospirenona-30-3",
    name: "Etinilestradiol 30 mcg + Drospirenona 3 mg comprimido (Yasmin, Iumi ES)",
    activeIngredient: "Etinilestradiol + drospirenona",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "3 cartelas (21 comprimidos cada)",
    defaultPosology:
      "Tomar 1 comprimido via oral no mesmo horário por 21 dias consecutivos, seguido de pausa de 7 dias (contraindicado em enxaqueca com aura ou trombofilia).",
  },
  {
    id: "etinilestradiol-ciproterona-35-2",
    name: "Etinilestradiol 35 mcg + Acetato de Ciproterona 2 mg drágea (Diane 35, Selene)",
    activeIngredient: "Etinilestradiol + acetato de ciproterona",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "3 cartelas (21 drágeas cada)",
    defaultPosology:
      "Tomar 1 drágea via oral ao dia por 21 dias seguidos de pausa de 7 dias (hiperandrogenismo/SOP; avaliar risco tromboembólico).",
  },
  {
    id: "etinilestradiol-levonorgestrel-30-150",
    name: "Etinilestradiol 30 mcg + Levonorgestrel 150 mcg comprimido (Ciclo 21, Microvlar)",
    activeIngredient: "Etinilestradiol + levonorgestrel",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "3 cartelas (21 comprimidos cada)",
    defaultPosology:
      "Tomar 1 comprimido via oral 1 vez ao dia no mesmo horário por 21 dias consecutivos, com pausa de 7 dias (opção SUS/RENAME com menor risco de TEV entre ACOs).",
  },
  {
    id: "desogestrel-75mcg",
    name: "Desogestrel 75 mcg comprimido revestido (Cerazette, Nactali, Pérola)",
    activeIngredient: "Desogestrel",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "3 cartelas (28 comprimidos cada)",
    defaultPosology:
      "Tomar 1 comprimido (75 mcg) via oral continuamente todos os dias no mesmo horário, sem pausa entre cartelas (seguro na lactação e na enxaqueca com aura).",
  },
  {
    id: "levonorgestrel-1-5mg-ce",
    name: "Levonorgestrel 1,5 mg comprimido dose única (Postinor Uno, Diad)",
    activeIngredient: "Levonorgestrel",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "1 comprimido",
    defaultPosology:
      "Tomar 1 comprimido (1,5 mg) via oral em dose única o mais precocemente possível após relação desprotegida ou violência sexual (preferencialmente até 72h, aceitável até 120h).",
  },
  {
    id: "letrozol-2-5mg",
    name: "Letrozol 2,5 mg comprimido revestido (Femara)",
    activeIngredient: "Letrozol",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "10 comprimidos",
    defaultPosology:
      "Indução de ovulação na SOP (1ª linha): tomar 2,5 mg a 5 mg via oral 1 vez ao dia por 5 dias consecutivos, do 3º ao 7º dia do ciclo menstrual (excluir gestação antes).",
  },

  // --- 9.2 Climatério, Menopausa e Terapia Hormonal (THM) ---
  {
    id: "estradiol-gel-0-06",
    name: "Estradiol 0,6 mg/g (0,06%) gel transdérmico pump dosador (Oestrogel)",
    activeIngredient: "Estradiol hemi-hidratado",
    route: "Uso Transdérmico",
    category: "outros",
    defaultQuantity: "1 frasco pump (80 g)",
    defaultPosology:
      "Aplicar 1 a 2 pumps (0,75 mg a 1,5 mg de estradiol) sobre a pele seca dos braços ou coxas 1 vez ao dia (nunca sobre as mamas; associar progestagênio se útero intacto).",
  },
  {
    id: "estradiol-adesivo-50mcg",
    name: "Estradiol 50 mcg/24h adesivo transdérmico (Estradot 50)",
    activeIngredient: "Estradiol hemi-hidratado",
    route: "Uso Transdérmico",
    category: "outros",
    defaultQuantity: "1 caixa (8 adesivos)",
    defaultPosology:
      "Aplicar 1 adesivo sobre a pele íntegra do abdome inferior ou nádegas e trocar a cada 3 a 4 dias (2 vezes por semana; nunca aplicar sobre as mamas).",
  },
  {
    id: "estradiol-1mg-vo",
    name: "Estradiol (Valerato / Hemi-hidratado) 1 mg comprimido revestido (Natifa, Primogyna 1 mg)",
    activeIngredient: "Estradiol",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "28 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (1 mg) via oral 1 vez ao dia continuamente (associar progestagênio em mulheres com útero intacto para proteção endometrial).",
  },
  {
    id: "estradiol-2mg-vo",
    name: "Estradiol (Valerato / Hemi-hidratado) 2 mg comprimido revestido (Primogyna 2 mg)",
    activeIngredient: "Estradiol",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "28 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (2 mg) via oral 1 vez ao dia (avaliar preferência pela via transdérmica em risco cardiovascular/TEV).",
  },
  {
    id: "progesterona-micronizada-100mg",
    name: "Progesterona Micronizada 100 mg cápsula mole VO/vaginal (Utrogestan 100 mg)",
    activeIngredient: "Progesterona micronizada",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 cápsulas",
    defaultPosology:
      "THM combinada contínua: tomar 1 cápsula (100 mg) via oral à noite ao deitar todos os dias (pode ser usada por via vaginal conforme indicação obstétrica/ginecológica).",
  },
  {
    id: "progesterona-micronizada-200mg",
    name: "Progesterona Micronizada 200 mg cápsula mole VO/vaginal (Utrogestan 200 mg)",
    activeIngredient: "Progesterona micronizada",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "14 cápsulas",
    defaultPosology:
      "THM cíclica: tomar 1 cápsula (200 mg) via oral à noite por 12 a 14 dias/mês. Prevenção de parto prematuro (colo curto): 200 mg via vaginal à noite ao deitar.",
  },
  {
    id: "estriol-creme-vaginal-1mg",
    name: "Estriol 1 mg/g creme vaginal com aplicador (Ovestrion)",
    activeIngredient: "Estriol",
    route: "Uso Vaginal",
    category: "outros",
    defaultQuantity: "1 bisnaga (50 g) + aplicador",
    defaultPosology:
      "Aplicar 1 aplicador calibrado (0,5 g = 0,5 mg de estriol) por via intravaginal à noite por 14 dias (ataque); manutenção: 2 vezes por semana para síndrome geniturinária da menopausa.",
  },
  {
    id: "promestrieno-creme-vaginal-10mg",
    name: "Promestrieno 10 mg/g (1%) creme vaginal com aplicador (Colpotrofine)",
    activeIngredient: "Promestrieno",
    route: "Uso Vaginal",
    category: "outros",
    defaultQuantity: "1 bisnaga (30 g) + aplicador",
    defaultPosology:
      "Aplicar 1 medida intravaginal à noite ao deitar por 20 dias consecutivos; manutenção 2 a 3 vezes por semana (ação estrogênica estritamente local).",
  },
  {
    id: "fezolinetanto-45mg",
    name: "Fezolinetanto 45 mg comprimido revestido (Veoza 45 mg)",
    activeIngredient: "Fezolinetanto",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (45 mg) via oral 1 vez ao dia para sintomas vasomotores moderados a graves da menopausa (opção não hormonal; monitorar transaminases hepáticas).",
  },

  // --- 9.3 Obstetrícia / Pré-Eclâmpsia & Eclâmpsia ---
  {
    id: "sulfato-magnesio-50-ampola",
    name: "Sulfato de Magnésio 50% (5 g/10 mL — 500 mg/mL) ampola injetável EV/IM",
    activeIngredient: "Sulfato de magnésio heptaidratado",
    route: "Uso Intravenoso",
    category: "outros",
    defaultQuantity: "6 ampolas (10 mL cada)",
    defaultPosology:
      "Esquema Zuspan (pré-eclâmpsia grave/eclâmpsia): ataque 4 g EV diluído em 100 mL SF 0,9% em 20 min; manutenção 1 a 2 g/h em BIC (vigiar reflexo patelar, FR >= 16 irpm e diurese >= 25 mL/h).",
  },
  {
    id: "gluconato-calcio-10-ampola",
    name: "Gluconato de Cálcio 10% (1 g/10 mL — 100 mg/mL) ampola injetável EV",
    activeIngredient: "Gluconato de cálcio",
    route: "Uso Intravenoso",
    category: "outros",
    defaultQuantity: "2 ampolas (10 mL cada)",
    defaultPosology:
      "Antídoto na intoxicação por sulfato de magnésio (depressão respiratória/arreflexia): administrar 1 g (10 mL) EV lento em 3 a 5 minutos sob monitorização cardíaca.",
  },

  // --- 9.4 Vulvovaginites e Vaginoses ---
  {
    id: "metronidazol-250mg",
    name: "Metronidazol 250 mg comprimido (Flagyl 250 mg)",
    activeIngredient: "Metronidazol",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "28 comprimidos",
    defaultPosology:
      "Tomar 2 comprimidos (500 mg) via oral de 12 em 12 horas por 7 dias (vaginose bacteriana/tricomoníase; proibido álcool durante e até 48h após).",
  },
  {
    id: "metronidazol-500mg",
    name: "Metronidazol 500 mg comprimido (Flagyl 500 mg)",
    activeIngredient: "Metronidazol",
    route: "Uso Oral",
    category: "antibioticos",
    defaultQuantity: "14 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (500 mg) via oral de 12 em 12 horas por 7 dias (vaginose bacteriana ou tricomoníase; evitar álcool durante e até 48h após).",
  },
  {
    id: "metronidazol-gel-vaginal-100mg",
    name: "Metronidazol 100 mg/g (10%) gel vaginal com aplicadores (Flagyl Ginecológico)",
    activeIngredient: "Metronidazol",
    route: "Uso Vaginal",
    category: "antibioticos",
    defaultQuantity: "1 bisnaga (50 g) + 10 aplicadores",
    defaultPosology:
      "Aplicar 1 aplicador cheio (5 g) por via intravaginal profunda à noite ao deitar durante 5 a 7 noites consecutivas.",
  },
  {
    id: "clindamicina-creme-vaginal-2",
    name: "Fosfato de Clindamicina 2% (20 mg/g) creme vaginal com aplicadores (Dalacin V)",
    activeIngredient: "Fosfato de clindamicina",
    route: "Uso Vaginal",
    category: "antibioticos",
    defaultQuantity: "1 bisnaga (45 g) + 7 aplicadores",
    defaultPosology:
      "Aplicar 1 aplicador cheio (5 g = 100 mg de clindamicina) via intravaginal profunda à noite ao deitar por 7 noites consecutivas (atenção: fragiliza preservativos de látex).",
  },
  {
    id: "miconazol-creme-vaginal-2",
    name: "Nitrato de Miconazol 2% (20 mg/g) creme vaginal com aplicadores (Daktarin Ginecológico)",
    activeIngredient: "Nitrato de miconazol",
    route: "Uso Vaginal",
    category: "outros",
    defaultQuantity: "1 bisnaga (80 g) + 14 aplicadores",
    defaultPosology:
      "Aplicar 1 aplicador cheio (5 g) por via intravaginal profunda à noite ao deitar por 7 noites consecutivas (1ª escolha segura na candidíase vulvovaginal gestacional).",
  },
  {
    id: "nistatina-creme-vaginal",
    name: "Nistatina 100.000 UI/4 g creme vaginal com aplicadores (Micostatin Vaginal)",
    activeIngredient: "Nistatina",
    route: "Uso Vaginal",
    category: "outros",
    defaultQuantity: "1 bisnaga (60 g) + 14 aplicadores",
    defaultPosology:
      "Aplicar 1 aplicador cheio (4 g) por via intravaginal profunda à noite ao deitar durante 14 noites consecutivas (opção na candidíase não-albicans ou gestação).",
  },
  {
    id: "clotrimazol-creme-vaginal-1",
    name: "Clotrimazol 1% (10 mg/g) creme vaginal com aplicadores (Gino-Canesten)",
    activeIngredient: "Clotrimazol",
    route: "Uso Vaginal",
    category: "outros",
    defaultQuantity: "1 bisnaga (35 g) + 6 aplicadores",
    defaultPosology:
      "Aplicar 1 aplicador cheio (5 g) por via intravaginal profunda à noite ao deitar durante 6 noites consecutivas (seguro na gestação).",
  },

  // --- 9.5 Uroginecologia / Bexiga Hiperativa e Incontinência Urinária ---
  {
    id: "mirabegrona-50mg",
    name: "Mirabegrona 50 mg comprimido de liberação prolongada (Myrbetric 50 mg)",
    activeIngredient: "Mirabegrona",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (50 mg) via oral 1 vez ao dia sem partir ou mastigar (agonista beta-3 adrenérgico sem carga anticolinérgica; monitorar PA em hipertensos).",
  },
  {
    id: "solifenacina-5mg",
    name: "Succinato de Solifenacina 5 mg comprimido revestido (Vesicare 5 mg)",
    activeIngredient: "Succinato de solifenacina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (5 mg) via oral 1 vez ao dia para bexiga hiperativa/urgência urinária (contraindicado em glaucoma de ângulo fechado e retenção urinária).",
  },
  {
    id: "solifenacina-10mg",
    name: "Succinato de Solifenacina 10 mg comprimido revestido (Vesicare 10 mg)",
    activeIngredient: "Succinato de solifenacina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (10 mg) via oral 1 vez ao dia se resposta insuficiente com 5 mg (avaliar boca seca, constipação e carga anticolinérgica em idosos).",
  },
  {
    id: "oxibutinina-5mg",
    name: "Cloridrato de Oxibutinina 5 mg comprimido (Retemic 5 mg)",
    activeIngredient: "Cloridrato de oxibutinina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (5 mg) via oral 2 a 3 vezes ao dia (evitar em idosos frágeis pelo risco de delirium/comprometimento cognitivo).",
  },
  {
    id: "oxibutinina-10mg-xl",
    name: "Cloridrato de Oxibutinina 10 mg comprimido liberação prolongada XL (Retemic UD 10 mg)",
    activeIngredient: "Cloridrato de oxibutinina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "30 comprimidos",
    defaultPosology:
      "Tomar 1 comprimido (10 mg XL) via oral 1 vez ao dia sem partir ou mastigar (menor incidência de xerostomia que liberação imediata).",
  },
  {
    id: "tolterodina-4mg",
    name: "Tartarato de Tolterodina 4 mg cápsula de liberação prolongada (Detrusitol LA 4 mg)",
    activeIngredient: "Tartarato de tolterodina",
    route: "Uso Oral",
    category: "outros",
    defaultQuantity: "28 cápsulas",
    defaultPosology:
      "Tomar 1 cápsula (4 mg) via oral 1 vez ao dia (reduzir para 2 mg/dia na insuficiência renal ou hepática grave).",
  },
];
