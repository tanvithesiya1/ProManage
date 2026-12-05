import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, IndianRupee, X } from 'lucide-react';

export const DEFAULT_SALARY_RULES = {
  configured: false,
  onTimeBonus: { enabled: true, amount: 200 },
  highPriorityBonus: { enabled: true, amount: 500 },
  lateCompletionFine: { enabled: true, perDay: 20 },
  overdueIncompleteFine: { enabled: true, perDay: 20, flat: 100 },
  unpaidLeaveDeduction: { enabled: true },
  lateLeaveRequestFine: { enabled: true, amount: 100 }
};

const RULE_META = [
  {
    key: 'onTimeBonus',
    label: 'On-time completed task',
    sign: '+',
    color: 'emerald',
    fields: [{ name: 'amount', label: 'Bonus per task (Rs)', min: 0 }]
  },
  {
    key: 'highPriorityBonus',
    label: 'High priority task completed',
    sign: '+',
    color: 'emerald',
    fields: [{ name: 'amount', label: 'Bonus per task (Rs)', min: 0 }]
  },
  {
    key: 'lateCompletionFine',
    label: 'Late completed task',
    sign: '-',
    color: 'red',
    fields: [{ name: 'perDay', label: 'Fine per late day (Rs)', min: 0 }]
  },
  {
    key: 'overdueIncompleteFine',
    label: 'Overdue incomplete task',
    sign: '-',
    color: 'red',
    fields: [
      { name: 'perDay', label: 'Fine per late day (Rs)', min: 0 },
      { name: 'flat', label: 'Flat penalty (Rs)', min: 0 }
    ]
  },
  {
    key: 'unpaidLeaveDeduction',
    label: 'Unpaid leave',
    sign: '-',
    color: 'orange',
    note: 'base / 30 x days',
    fields: []
  },
  {
    key: 'lateLeaveRequestFine',
    label: 'Late leave request',
    sign: '-',
    color: 'red',
    fields: [{ name: 'amount', label: 'Penalty per occurrence (Rs)', min: 0 }]
  }
];

export const mergeSalaryRules = (rules) => ({
  configured: Boolean(rules?.configured),
  onTimeBonus: { ...DEFAULT_SALARY_RULES.onTimeBonus, ...rules?.onTimeBonus },
  highPriorityBonus: { ...DEFAULT_SALARY_RULES.highPriorityBonus, ...rules?.highPriorityBonus },
  lateCompletionFine: { ...DEFAULT_SALARY_RULES.lateCompletionFine, ...rules?.lateCompletionFine },
  overdueIncompleteFine: { ...DEFAULT_SALARY_RULES.overdueIncompleteFine, ...rules?.overdueIncompleteFine },
  unpaidLeaveDeduction: { ...DEFAULT_SALARY_RULES.unpaidLeaveDeduction, ...rules?.unpaidLeaveDeduction },
  lateLeaveRequestFine: { ...DEFAULT_SALARY_RULES.lateLeaveRequestFine, ...rules?.lateLeaveRequestFine }
});

const Toggle = ({ enabled, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!enabled)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none ${
      enabled ? 'bg-primary-500' : 'bg-dark-300'
    }`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
        enabled ? 'translate-x-6' : 'translate-x-1'
      }`}
    />
  </button>
);

const SalaryRulesSetup = ({
  initialRules,
  onSave,
  onSkip,
  saving,
  title = 'Configure Salary Rules',
  description = 'Choose which rules apply to your organization and set the amounts.',
  saveLabel = 'Save Rules'
}) => {
  const normalizedInitialRules = useMemo(() => mergeSalaryRules(initialRules), [initialRules]);
  const [rules, setRules] = useState(normalizedInitialRules);

  useEffect(() => {
    setRules(normalizedInitialRules);
  }, [normalizedInitialRules]);

  const setEnabled = (key, value) => {
    setRules((current) => ({ ...current, [key]: { ...current[key], enabled: value } }));
  };

  const setField = (key, field, value) => {
    setRules((current) => ({
      ...current,
      [key]: { ...current[key], [field]: value === '' ? '' : Number(value) }
    }));
  };

  const handleSave = () => {
    const cleaned = { ...rules, configured: true };

    RULE_META.forEach(({ key, fields }) => {
      fields.forEach(({ name, min }) => {
        const value = Number(cleaned[key][name]);
        cleaned[key][name] = Number.isNaN(value) || value < min ? min : value;
      });
    });

    onSave(cleaned);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-dark-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
          <div>
            <h2 className="text-xl font-semibold text-dark-900">{title}</h2>
            <p className="mt-1 text-sm text-dark-500">{description}</p>
          </div>
          {onSkip && (
            <button onClick={onSkip} className="mt-0.5 text-dark-500 hover:text-dark-700 transition-colors">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="max-h-[60vh] overflow-y-auto px-6 py-4 space-y-3">
          {RULE_META.map(({ key, label, sign, color, note, fields }) => {
            const rule = rules[key];
            const colorMap = {
              emerald: 'text-emerald-400',
              red: 'text-red-400',
              orange: 'text-orange-400'
            };

            return (
              <div
                key={key}
                className={`rounded-xl border p-4 transition-colors duration-200 ${
                  rule.enabled ? 'border-white/10 bg-white/[0.04]' : 'border-white/5 bg-white/[0.02] opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`text-lg font-bold ${colorMap[color]}`}>{sign}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-dark-800 truncate">{label}</p>
                      {note && <p className="text-xs text-dark-500 mt-0.5">{note}</p>}
                    </div>
                  </div>
                  <Toggle enabled={rule.enabled} onChange={(value) => setEnabled(key, value)} />
                </div>

                {rule.enabled && fields.length > 0 && (
                  <div className={`mt-3 grid gap-3 ${fields.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {fields.map(({ name, label: fieldLabel, min }) => (
                      <div key={name}>
                        <label className="block text-xs text-dark-500 mb-1">{fieldLabel}</label>
                        <div className="relative">
                          <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-dark-500" />
                          <input
                            type="number"
                            min={min}
                            value={rule[name] ?? ''}
                            onChange={(event) => setField(key, name, event.target.value)}
                            className="w-full rounded-lg border border-white/10 bg-dark-200 pl-8 pr-3 py-2 text-sm text-dark-800 focus:border-primary-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 px-6 py-4">
          {onSkip ? (
            <button onClick={onSkip} className="text-sm text-dark-500 hover:text-dark-700 transition-colors">
              Close
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-3 ml-auto">
            <div className="flex items-center gap-1.5 text-xs text-dark-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              {RULE_META.filter((item) => rules[item.key].enabled).length} rules active
            </div>
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-primary-500 to-secondary-500 px-5 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : saveLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SalaryRulesSetup;
