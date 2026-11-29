import React from 'react';
import { Icon } from '../Icon';
import type { ParameterGroup, ScoreInputValue } from '../../utils/scores/scoreTypes';

interface ScoreParameterGroupInputProps {
  group: ParameterGroup;
  selectedValue: ScoreInputValue;
  onChange: (groupId: string, value: string | number | boolean) => void;
}

export const ScoreParameterGroupInput: React.FC<ScoreParameterGroupInputProps> = ({
  group,
  selectedValue,
  onChange,
}) => {
  const baselineOption =
    group.options.find((o) => o.isNormalBaseline) ?? group.options[0];
  const currentOptionId =
    typeof selectedValue === 'string' ? selectedValue : baselineOption?.id;

  return (
    <div
      data-state="idle"
      aria-busy={false}
      className="card-surface rounded-2xl border border-[var(--hairline)] p-3.5 transition-colors hover:border-[var(--border-control)]"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <span className="text-sm font-semibold text-[var(--ink-primary)]">
            {group.name}
            {group.unit ? (
              <span className="ml-1.5 rounded-[6px] bg-[var(--surface-chip-muted)] border border-[var(--hairline)] px-1.5 py-0.5 font-mono text-[11px] font-normal text-[var(--ink-secondary)] clinical-unit">
                {group.unit}
              </span>
            ) : null}
          </span>
          {group.helpText ? (
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {group.helpText}
            </p>
          ) : null}
        </div>
      </div>

      {group.inputType === 'numeric_input' && group.options.length === 0 ? (
        <div className="mt-2 flex items-center gap-2">
          <input
            id={`score-param-${group.id}`}
            name={`scoreParam_${group.id}`}
            type="number"
            aria-label={group.name}
            min={group.minValue}
            max={group.maxValue}
            placeholder={
              group.placeholder ?? `Ex.: ${group.normalBaselineValue}`
            }
            value={
              typeof selectedValue === 'number'
                ? selectedValue
                : group.normalBaselineValue
            }
            onChange={(e) =>
              onChange(group.id, parseFloat(e.target.value) || 0)
            }
            className="tactile-input w-full min-h-[44px] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] focus:outline-none clinical-tabular-nums"
          />
          {group.unit ? (
            <span className="font-mono text-xs text-[var(--ink-muted)] clinical-unit">
              {group.unit}
            </span>
          ) : null}
        </div>
      ) : (
        <div
          className="mt-2 grid grid-cols-1 gap-1.5"
          role="radiogroup"
          aria-label={group.name}
        >
          {group.options.map((opt) => {
            const isSelected = currentOptionId === opt.id;
            const isSubtraction = group.inputType === 'pupil_reactivity';
            const pointPrefix = isSubtraction
              ? opt.pointValue > 0
                ? '-'
                : ''
              : opt.pointValue > 0
                ? '+'
                : '';

            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onChange(group.id, opt.id)}
                className={`group flex w-full min-h-[44px] items-center justify-between gap-3 rounded-[10px] border px-3 py-2 text-left text-xs transition cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--accent-focus)] outline-none ${
                  isSelected
                    ? opt.isNormalBaseline
                      ? 'nav-segmented-pill-active border-l-[3px] border-l-[var(--ink-clinical)] text-[var(--ink-primary)]'
                      : 'nav-segmented-pill-active border-l-[3px] border-l-[var(--ink-accent)] text-[var(--ink-primary)]'
                    : 'border-[var(--hairline)] bg-[var(--surface-card-lit)] text-[var(--ink-secondary)] hover:border-[var(--border-control)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      isSelected
                        ? opt.isNormalBaseline
                          ? 'border-[var(--clinical)] bg-[var(--clinical)] text-white'
                          : 'border-[var(--primary)] bg-[var(--primary)] text-white'
                        : 'border-[var(--border-control)] bg-transparent'
                    }`}
                  >
                    {isSelected ? (
                      <Icon name="check" className="text-[11px]" />
                    ) : null}
                  </span>
                  <div>
                    <div className="font-semibold leading-snug">{opt.label}</div>
                    {opt.description ? (
                      <div className="mt-0.5 text-[11px] text-[var(--ink-muted)] leading-normal">
                        {opt.description}
                      </div>
                    ) : null}
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-[6px] px-2 py-0.5 font-mono text-[11px] font-bold clinical-tabular-nums border ${
                    isSelected
                      ? opt.isNormalBaseline
                        ? 'bg-[var(--accent-emerald-subtle)] border-[var(--accent-emerald-border)] text-[var(--ink-clinical)]'
                        : 'bg-[var(--surface-info-subtle)] border-[var(--border-info-subtle)] text-[var(--ink-accent)]'
                      : 'bg-[var(--surface-chip-muted)] border-[var(--hairline)] text-[var(--ink-muted)]'
                  }`}
                >
                  {pointPrefix}
                  {opt.pointValue} pt{Math.abs(opt.pointValue) !== 1 ? 's' : ''}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
