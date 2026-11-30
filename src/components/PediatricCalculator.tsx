import type React from 'react';
import { useMemo, useRef, useState } from 'react';
import { PEDIATRIC_MEDICATIONS } from '../data/pediatricMeds';
import type { Patient, PediatricMedication, PrescriptionItem } from '../types';
import { calculatePediatricDose } from '../utils/doseCalculator';
import { normalizeText } from '../utils/fuzzySearch';
import { isSpecialControlOrAntibiotic } from '../utils/isSpecialControlOrAntibiotic';
import { Icon } from './Icon';

/**
 * Ilha e Gaveta da Calculadora Pediátrica ("Sem peso, sem dose").
 * Estados de UI cobertos: empty (peso vazio ou nenhum fármaco filtrado), loading (carregando cálculo),
 * success (dose calculada e inserida com sucesso) e error (alerta de teto/bloqueio sem peso).
 */
interface PediatricCalculatorProps {
  darkMode: boolean;
  patient: Patient;
  onUpdatePatientWeight: (weight: number) => void;
  onAddPrescriptionItem: (item: PrescriptionItem) => void;
  onNavigateToPrescription: () => void;
  isDrawer?: boolean;
  onClose?: () => void;
}

export const PediatricCalculator: React.FC<PediatricCalculatorProps> = ({
  patient,
  onUpdatePatientWeight,
  onAddPrescriptionItem,
  onNavigateToPrescription,
  isDrawer = false,
  onClose
}) => {
  const weightInputRef = useRef<HTMLInputElement>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [addedMedsMap, setAddedMedsMap] = useState<{ [id: string]: boolean }>({});
  const [weightDraft, setWeightDraft] = useState<string | null>(null);

  const patientWeight = patient?.weightKg && patient.weightKg > 0 ? patient.weightKg : 0;
  const patientName = patient?.name?.trim() || 'Não identificado';

  const handleWeightDirectChange = (nextWeight: number) => {
    setWeightDraft(null);
    onUpdatePatientWeight(nextWeight);
  };

  const categories = useMemo(() => {
    const list = Array.from(new Set(PEDIATRIC_MEDICATIONS.map(m => m.category)));
    return ['Todos', ...list];
  }, []);

  const weightPresets = [
    { label: 'RN (3.5 kg)', weight: 3.5 },
    { label: '6m (8 kg)', weight: 8 },
    { label: '1 ano (10 kg)', weight: 10 },
    { label: '2 anos (12 kg)', weight: 12 },
    { label: '3 anos (15 kg)', weight: 15 },
    { label: '5 anos (20 kg)', weight: 20 },
    { label: '8 anos (25 kg)', weight: 25 },
    { label: '10 anos (32 kg)', weight: 32 },
    { label: '12 anos (40 kg)', weight: 40 }
  ];

  const filteredMedications = useMemo(() => {
    const byCategory = PEDIATRIC_MEDICATIONS.filter(
      (med) => selectedCategory === 'Todos' || med.category === selectedCategory
    );
    const term = normalizeText(searchTerm);
    if (!term) return byCategory;

    const scored = byCategory
      .map((med, index) => {
        const normName = normalizeText(med.name);
        const normPres = normalizeText(med.presentation);
        const normCat = normalizeText(med.category);
        const normObs = normalizeText(med.observations);
        const isCombo = med.name.includes('+');

        let rank = 0;
        if (normName.startsWith(term)) {
          rank = isCombo ? 90 : 100;
        } else if (normName.split(/\s+/).some((w) => w.startsWith(term))) {
          rank = isCombo ? 80 : 88;
        } else if (normName.includes(term)) {
          rank = isCombo ? 70 : 75;
        } else if (normPres.includes(term) || normCat.includes(term)) {
          rank = 50;
        } else if (normObs.includes(term)) {
          rank = 30;
        }

        return { med, rank, index };
      })
      .filter((item) => item.rank > 0);

    scored.sort((a, b) => (b.rank !== a.rank ? b.rank - a.rank : a.index - b.index));
    return scored.map((item) => item.med);
  }, [selectedCategory, searchTerm]);

  const handleAddMedication = (med: PediatricMedication) => {
    const calc = calculatePediatricDose(med, patientWeight);

    let doseText = '';
    if (med.unitType === 'drops' && calc.calculatedDrops !== undefined) {
      doseText = `${calc.dropsText} (${calc.volumeText})`;
    } else if (med.unitType === 'fixed') {
      doseText = med.doseCustomLabel || 'Conforme orientação';
    } else {
      doseText = `${calc.volumeText} (${calc.rawDoseText})`;
    }

    const newItem: PrescriptionItem = {
      id: `presc-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: med.name,
      presentation: med.presentation,
      route: med.route,
      quantity: '1 frasco',
      doseCalculatedText: doseText,
      frequencyText: med.frequency,
      scheduleInterval: med.frequency.includes('6/6') ? '6/6h' : med.frequency.includes('8/8') ? '8/8h' : med.frequency.includes('12/12') ? '12/12h' : '24/24h',
      scheduleTimes: [],
      durationDays: med.defaultDays || 5,
      instructions: calc.formattedPrescriptionText,
      isContinuous: false,
      isSpecialControl: Boolean(med.isSpecialControl) || isSpecialControlOrAntibiotic(med.name) || med.category.toLowerCase().includes('antibiótico') || med.category.toLowerCase().includes('antibiotico'),
      calculatedFromWeight: patientWeight
    };

    onAddPrescriptionItem(newItem);

    // Visual feedback
    setAddedMedsMap(prev => ({ ...prev, [med.id]: true }));
    setTimeout(() => {
      setAddedMedsMap(prev => ({ ...prev, [med.id]: false }));
    }, 1800);
  };

  return (
    <div
      data-state={patientWeight <= 0 ? 'error' : 'idle'}
      aria-busy={false}
      id="pediatric-calculator-section"
      className={`@container w-full flex flex-col gap-3 ${isDrawer ? 'max-w-full' : 'max-w-7xl mx-auto'}`}
    >
      {/* Top Controller: Weight Hero Tactile Card */}
      <div className="cq-card card-surface surface-card-minimal p-3.5 sm:p-4 rounded-2xl border border-subtle dark:border-strong relative overflow-hidden w-full">
        <div className="flex flex-col @3xl:flex-row @3xl:items-center justify-between gap-2.5">
          {/* Left: Info Enxuto */}
          <div className="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
            <Icon name="calculate" size={18} className="text-[var(--ink-clinical)] shrink-0" />
            {isDrawer ? (
              <h2 className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate">
                Calculadora de doses pediátricas
              </h2>
            ) : (
              <h1 className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] truncate">
                Calculadora de doses pediátricas
              </h1>
            )}
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-[6px] bg-[var(--surface-chip-muted)] text-[var(--ink-secondary)] border border-[var(--hairline)] truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-clinical)] shrink-0" aria-hidden="true" />
              <span>
                Paciente: <span className="font-semibold text-[var(--ink-primary)]">{patientName}</span>
              </span>
            </span>
          </div>

          {/* Right: Interactive Weight Stepper & Display (Compact & Ergonomic) */}
          <div className="flex items-center justify-between sm:justify-center gap-1.5 px-2 py-1.5 rounded-xl border w-full @3xl:w-auto shrink-0 tactile-flat bg-[var(--surface-card-lit)] border-[var(--hairline)] clinical-tabular-nums">
            <button
              type="button"
              onClick={() => handleWeightDirectChange(Math.max(0, +(patientWeight - 1).toFixed(1)))}
              aria-label="Diminuir 1 kg"
              className="touch-target btn-tactile-secondary min-h-[44px] min-w-[44px] px-2 font-bold text-xs flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none clinical-tabular-nums shrink-0"
              title="Diminuir 1 kg"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() => handleWeightDirectChange(Math.max(0, +(patientWeight - 0.5).toFixed(1)))}
              aria-label="Diminuir 0,5 kg"
              className="touch-target btn-tactile-secondary min-h-[44px] min-w-[44px] px-2 font-semibold text-xs text-[var(--ink-secondary)] flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none clinical-tabular-nums shrink-0"
              title="Diminuir 0.5 kg"
            >
              -0.5
            </button>

            {/* Bloco do Peso com Rótulo Associado */}
            <div className="px-2 text-center min-w-[88px]">
              <label
                htmlFor="peso-paciente"
                className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] block cursor-pointer whitespace-nowrap"
              >
                Peso atual (kg)
              </label>
              <div className="flex items-baseline justify-center gap-1 clinical-tabular-nums">
                <input
                  id="peso-paciente"
                  ref={weightInputRef}
                  type="number"
                  min="0.5"
                  max="120"
                  step="0.5"
                  placeholder="Ex.: 15"
                  value={weightDraft !== null ? weightDraft : patientWeight > 0 ? String(patientWeight) : ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setWeightDraft(raw);
                    const parsed = parseFloat(raw.replace(',', '.'));
                    onUpdatePatientWeight(Number.isNaN(parsed) || parsed < 0 ? 0 : parsed);
                  }}
                  onBlur={() => setWeightDraft(null)}
                  className="w-16 sm:w-20 min-h-[44px] font-bold text-sm sm:text-base text-center bg-transparent border-b border-[var(--border-control)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] focus:border-[var(--accent-focus)] text-[var(--ink-clinical)] placeholder:text-xs placeholder:font-normal placeholder:text-[var(--text-placeholder)] rounded clinical-tabular-nums"
                />
                <span className="text-[11px] font-semibold text-[var(--ink-muted)] clinical-unit">kg</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleWeightDirectChange(Math.min(120, +(patientWeight + 0.5).toFixed(1)))}
              aria-label="Aumentar 0,5 kg"
              className="touch-target btn-tactile-secondary min-h-[44px] min-w-[44px] px-2 font-semibold text-xs text-[var(--ink-secondary)] flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none clinical-tabular-nums shrink-0"
              title="Aumentar 0.5 kg"
            >
              +0.5
            </button>
            <button
              type="button"
              onClick={() => handleWeightDirectChange(Math.min(120, +(patientWeight + 1).toFixed(1)))}
              aria-label="Aumentar 1 kg"
              className="touch-target btn-tactile-secondary min-h-[44px] min-w-[44px] px-2 font-bold text-xs flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none clinical-tabular-nums shrink-0"
              title="Aumentar 1 kg"
            >
              +1
            </button>
          </div>
        </div>

        {/* Quick Weight Range Presets */}
        <div className="mt-2.5 pt-2 border-t border-subtle dark:border-strong flex items-center gap-1.5 overflow-x-auto @3xl:flex-wrap @3xl:overflow-visible pb-0.5 max-w-full scrollbar-none">
          <span className="text-[11px] font-semibold whitespace-nowrap text-[var(--ink-muted)] flex items-center gap-1 shrink-0 mr-0.5">
            <Icon name="calculate" size={14} className="text-[var(--ink-clinical)]" /> Faixas:
          </span>
          {weightPresets.map((p) => {
            const isSelected = patientWeight === p.weight;
            return (
              <button
                key={p.label}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleWeightDirectChange(p.weight)}
                className={`touch-target text-[11px] min-h-[44px] px-2.5 rounded-[10px] whitespace-nowrap shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none clinical-tabular-nums ${
                  isSelected ? 'pill-tactile-active' : 'chip-neutral'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-row gap-2 items-center justify-between">
        {/* Search */}
        <div className="relative flex-1 min-w-0">
          <Icon name="search" className="text-[16px] absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none" />
          <input
            id="pediatric-med-search"
            name="pediatricMedSearch"
            type="text"
            aria-label="Buscar medicamento pediátrico por nome ou princípio ativo"
            placeholder="Ex.: Paracetamol, Amoxicilina, Dipirona, Ondansetrona..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-11 min-h-[44px] pl-9 pr-3 rounded-lg border-[var(--border-control)] text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] transition tactile-input"
          />
        </div>

        {(searchTerm || selectedCategory !== 'Todos') && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setSelectedCategory('Todos');
            }}
            className="touch-target btn-tactile-danger min-h-[44px] min-w-[44px] px-3 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--status-danger)] outline-none"
            title="Limpar busca e filtro de categoria"
          >
            <Icon name="close" size={14} />
            <span>Limpar</span>
          </button>
        )}

        {/* View Prescription Action Button */}
        <button
          type="button"
          onClick={isDrawer && onClose ? onClose : onNavigateToPrescription}
          className="touch-target tactile-btn-primary px-3.5 sm:px-4 min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 active:scale-95 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)]"
        >
          <span>{isDrawer ? 'Voltar à receita' : 'Ir para receita'}</span>
          <Icon name="arrow_forward" className="text-[15px]" />
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto @3xl:flex-wrap @3xl:overflow-visible pb-0.5 scrollbar-none">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedCategory(cat)}
              className={`text-xs px-3 py-1.5 min-h-[44px] rounded-[10px] whitespace-nowrap shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                isSelected ? 'pill-tactile-active' : 'chip-neutral'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Aviso de peso obrigatório acima da lista */}
      {patientWeight <= 0 && (
        <div 
          id="aviso-peso-obrigatorio"
          role="alert"
          aria-live="assertive"
          className="px-3.5 py-2.5 rounded-xl border border-[var(--hairline)] border-l-[3px] border-l-[var(--accent-amber)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--surface-card-lit)] text-[var(--ink-secondary)]"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[var(--accent-amber)] flex-shrink-0" aria-hidden="true" />
            <span className="text-xs font-medium">
              Informe o peso do paciente para calcular as doses.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              weightInputRef.current?.focus();
              weightInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="btn-tactile-secondary px-3 py-1.5 min-h-[44px] text-xs font-semibold whitespace-nowrap cursor-pointer self-start sm:self-auto focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none"
          >
            Definir peso
          </button>
        </div>
      )}

      {/* Medications Table / Cards Container */}
      <div className="cq-card card-surface surface-card-minimal p-0 rounded-2xl border border-subtle dark:border-strong overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-subtle dark:border-strong flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Icon name="medication" size={18} className="text-[var(--ink-clinical)] shrink-0" />
            <h2 className="font-semibold text-sm text-[var(--ink-primary)] clinical-tabular-nums truncate">
              Tabela de medicamentos calculados ({filteredMedications.length} itens)
            </h2>
          </div>
          <span className="text-xs font-semibold text-[var(--ink-clinical)] clinical-tabular-nums shrink-0">
            Dose base: {patientWeight} kg
          </span>
        </div>

        {/* Desktop Table View (@container >= 5xl — fits 100% cleanly without horizontal clipping) */}
        <div className="hidden @5xl:block overflow-x-auto">
          <table className="w-full table-fixed text-left text-xs border-collapse">
            <colgroup>
              <col className="w-[22%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
              <col className="w-[9.5%]" />
              <col className="w-[8%]" />
              <col className="w-[10.5%]" />
              <col className="w-[17.5%]" />
              <col className="w-[12.5%]" />
            </colgroup>
            <thead>
              <tr
                className="font-bold uppercase tracking-wider text-[11px] border-b border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--ink-muted)]"
              >
                <th className="py-2.5 px-3">Medicamento / Apresentação</th>
                <th className="py-2.5 px-2">Concentração</th>
                <th className="py-2.5 px-2">Dose Padrão</th>
                <th className="py-2.5 px-2 bg-[var(--surface-chip-muted)] border-x border-[var(--border-subtle)]">Dose</th>
                <th className="py-2.5 px-2 bg-[var(--surface-chip-muted)]">Volume</th>
                <th className="py-2.5 px-2 bg-[var(--surface-chip-muted)] border-r border-[var(--border-subtle)]">Gotas</th>
                <th className="py-2.5 px-2.5">Posologia / Observações</th>
                <th className="py-2.5 px-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] clinical-tabular-nums">
              {filteredMedications.map((med) => {
                const calc = calculatePediatricDose(med, patientWeight);
                const isAdded = addedMedsMap[med.id];

                return (
                  <tr
                    key={med.id}
                    className={`transition-colors hover:bg-[var(--surface-hover)] ${isAdded ? 'bg-[var(--surface-card-lit)]' : ''}`}
                  >
                    <td className="py-2.5 px-3 align-middle">
                      <div className="font-bold text-xs text-[var(--ink-primary)] leading-snug">
                        {med.name}
                      </div>
                      <div className="text-[11px] text-[var(--ink-clinical)] font-medium leading-snug">{med.presentation}</div>
                      <span className="inline-block mt-0.5 text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-[var(--surface-chip-muted)] text-[var(--ink-muted)] border border-[var(--hairline)]">
                        {med.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[11px] font-semibold clinical-tabular-nums text-[var(--ink-secondary)] break-words">
                      {med.concentrationMgPerMl > 0 ? `${med.concentrationMgPerMl} mg/mL` : '-'}
                    </td>
                    <td className="py-2.5 px-2 clinical-tabular-nums text-[var(--ink-muted)]">
                      <span className="font-mono text-[11px] block">{med.standardDoseMgKg > 0 ? `${med.standardDoseMgKg} mg/kg` : 'Dose Fixa'}</span>
                      {med.maxDoseMg > 0 && (
                        <div className="font-mono text-[11px] text-[var(--accent-amber)] clinical-tabular-nums">Máx {med.maxDoseMg} mg</div>
                      )}
                    </td>
                    <td className="py-2.5 px-2 bg-[var(--surface-card-lit)] border-x border-[var(--hairline)] clinical-tabular-nums">
                      {patientWeight > 0 ? (
                        <>
                          <div className="font-mono font-bold text-[13px] text-[var(--ink-clinical)] clinical-tabular-nums leading-snug">
                            {calc.rawDoseText}
                          </div>
                          {calc.isMaxDoseReached && (
                            <span className="text-[10px] font-bold text-[var(--accent-amber)] inline-flex items-center gap-0.5">
                              <Icon name="warning" className="text-xs" /> Teto Máx
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="font-semibold text-sm text-[var(--ink-muted)]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 bg-[var(--surface-card-lit)] clinical-tabular-nums">
                      <span className="font-mono font-bold text-[13px] text-[var(--ink-clinical)] clinical-tabular-nums leading-snug block">
                        {patientWeight > 0 ? calc.volumeText : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 bg-[var(--surface-card-lit)] border-r border-[var(--hairline)] clinical-tabular-nums">
                      <span className={`font-mono font-bold text-[13px] clinical-tabular-nums leading-snug block break-words ${patientWeight > 0 && calc.dropsText !== '-' ? 'text-[var(--accent-amber)]' : 'text-[var(--ink-muted)]'}`}>
                        {patientWeight > 0 ? calc.dropsText : '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5">
                      <div className="font-medium text-xs line-clamp-2 text-[var(--ink-secondary)]">
                        {med.frequency}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)] line-clamp-1 italic mt-0.5">
                        {med.observations}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleAddMedication(med)}
                        disabled={patientWeight <= 0}
                        aria-describedby={patientWeight <= 0 ? "aviso-peso-obrigatorio" : undefined}
                        className={`px-2.5 py-1.5 min-h-[44px] rounded-[10px] font-semibold text-xs inline-flex items-center justify-center gap-1 ml-auto focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none btn-anti-squish ${
                          isAdded
                            ? 'pill-tactile-clinical'
                            : 'btn-tactile-secondary cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Icon name="check" className="text-[14px]" />
                            <span>Adicionado</span>
                          </>
                        ) : (
                          <>
                            <Icon name="add" className="text-[14px]" />
                            <span>Prescrever</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile / Tablet / Drawer Cards View (@container < 5xl) */}
        <div className="@5xl:hidden divide-y divide-[var(--hairline)] clinical-tabular-nums">
          {filteredMedications.map((med) => {
            const calc = calculatePediatricDose(med, patientWeight);
            const isAdded = addedMedsMap[med.id];

            return (
              <div 
                key={med.id} 
                className={`p-3.5 sm:p-4 space-y-3 transition-colors ${isAdded ? 'bg-[var(--surface-card-lit)] border-l-[3px] border-l-[var(--ink-clinical)]' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center whitespace-nowrap text-[11px] uppercase font-bold tracking-wide px-2 py-0.5 rounded-md bg-[var(--surface-chip-muted)] text-[var(--ink-muted)] border border-[var(--hairline)]">
                      {med.category}
                    </span>
                    <h3 className="font-bold text-sm mt-1 text-[var(--ink-primary)]">
                      {med.name}
                    </h3>
                    <p className="text-xs font-semibold text-[var(--ink-clinical)]">{med.presentation}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddMedication(med)}
                    disabled={patientWeight <= 0}
                    aria-describedby={patientWeight <= 0 ? "aviso-peso-obrigatorio" : undefined}
                    className={`px-3 py-1.5 min-h-[44px] rounded-[10px] font-semibold text-xs flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none btn-anti-squish ${
                      isAdded
                        ? 'pill-tactile-clinical'
                        : 'btn-tactile-secondary cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
                    }`}
                  >
                    {isAdded ? <Icon name="check" className="text-[14px]" /> : <Icon name="add" className="text-[14px]" />}
                    <span>{isAdded ? 'Adicionado' : 'Prescrever'}</span>
                  </button>
                </div>

                {/* Calculation Badges Grid */}
                <div 
                  className="grid grid-cols-3 gap-2 p-2.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface-card-lit)] tactile-flat clinical-tabular-nums"
                >
                  <div className="text-center">
                    <span className="text-xs font-bold text-[var(--ink-muted)] uppercase block">Dose (mg)</span>
                    <span className="text-xs font-bold text-[var(--ink-clinical)] clinical-tabular-nums">
                      {patientWeight > 0 ? calc.rawDoseText : '—'}
                    </span>
                  </div>
                  <div className="text-center border-x border-[var(--border-subtle)]">
                    <span className="text-xs font-bold text-[var(--ink-muted)] uppercase block">Volume (mL)</span>
                    <span className="text-xs font-bold text-[var(--ink-clinical)] clinical-tabular-nums">
                      {patientWeight > 0 ? calc.volumeText : '—'}
                    </span>
                  </div>
                  <div className="text-center">
                    <span className="text-xs font-bold text-[var(--ink-muted)] uppercase block">Gotas</span>
                    <span className={`text-xs font-bold clinical-tabular-nums ${patientWeight > 0 && calc.dropsText !== '-' ? 'text-[var(--accent-amber)]' : 'text-[var(--ink-muted)]'}`}>
                      {patientWeight > 0 ? calc.dropsText : '—'}
                    </span>
                  </div>
                </div>

                <div className="text-xs space-y-1">
                  <div className="font-semibold flex items-center gap-1.5 text-[var(--ink-secondary)]">
                    <Icon name="schedule" className="text-[14px] text-[var(--ink-muted)] flex-shrink-0" />
                    <span>{med.frequency}</span>
                  </div>
                  <div className="text-xs text-[var(--ink-muted)] italic">
                    {med.observations}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
