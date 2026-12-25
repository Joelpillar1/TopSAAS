import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Columns3, Plus, Search, X } from 'lucide-react';

export type StatusTone = 'amber' | 'emerald' | 'sky' | 'red' | 'neutral' | 'blue';

const TONE_CLASSES: Record<StatusTone, { pill: string; dot: string }> = {
  amber: {
    pill: 'bg-amber-50 text-amber-700 border-amber-200/80',
    dot: 'bg-amber-500',
  },
  emerald: {
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dot: 'bg-emerald-500',
  },
  sky: {
    pill: 'bg-sky-50 text-blue-gradient border-sky-200/80',
    dot: 'bg-sky-500',
  },
  red: {
    pill: 'bg-red-50 text-red-700 border-red-200/80',
    dot: 'bg-red-500',
  },
  blue: {
    pill: 'bg-blue-50 text-blue-gradient border-blue-200/80',
    dot: 'bg-blue-gradient',
  },
  neutral: {
    pill: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    dot: 'bg-neutral-400',
  },
};

export const StatusPill: React.FC<{ label: string; tone?: StatusTone }> = ({
  label,
  tone = 'neutral',
}) => {
  const styles = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${styles.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${styles.dot}`} />
      <span>{label}</span>
    </span>
  );
};

export const OwnerBadge: React.FC<{ name?: string; email?: string }> = ({ name, email }) => {
  const display = (name || email || '').trim();
  if (!display) {
    return <span className="text-xs text-neutral-400">No owner</span>;
  }
  const initial = display[0].toUpperCase();
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-100 border border-neutral-200 text-[10px] font-bold text-neutral-600">
        {initial}
      </span>
      <span className="truncate text-xs font-medium text-neutral-700 max-w-[160px]" title={email || display}>
        {display}
      </span>
    </div>
  );
};

export const CategoryFilterPopover: React.FC<{
  label?: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}> = ({ label = 'Category', value, options, onChange }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const isFiltered = value !== 'All';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          isFiltered
            ? 'border-neutral-900 bg-ink-900 text-white'
            : 'border-dashed border-neutral-300 bg-surface text-neutral-700 hover:bg-neutral-50'
        }`}
      >
        <Plus className={`h-3.5 w-3.5 ${isFiltered ? 'text-neutral-300' : 'text-neutral-400'}`} />
        <span>{label}</span>
        {isFiltered && (
          <span className="ml-0.5 rounded bg-white/15 px-1.5 py-px text-[10px] font-semibold">
            {value}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-1.5 w-48 rounded-xl border border-neutral-200 bg-surface p-1 shadow-lg">
          {options.map((opt) => {
            const active = value === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-neutral-100 font-semibold text-neutral-950'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <span className="truncate">{opt}</span>
                {active && <Check className="h-3.5 w-3.5 text-neutral-900 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export interface ColumnOption {
  key: string;
  label: string;
}

export const ColumnsToggleMenu: React.FC<{
  columns: ColumnOption[];
  visible: Record<string, boolean>;
  onToggle: (key: string) => void;
}> = ({ columns, visible, onToggle }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-surface px-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer whitespace-nowrap"
      >
        <Columns3 className="h-3.5 w-3.5 text-neutral-500" />
        <span>Columns</span>
        <ChevronDown className="h-3 w-3 text-neutral-400" />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-1.5 w-44 rounded-xl border border-neutral-200 bg-surface p-1 shadow-lg">
          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
            Toggle columns
          </div>
          {columns.map((col) => {
            const isChecked = visible[col.key] !== false;
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => onToggle(col.key)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                <span>{col.label}</span>
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                    isChecked
                      ? 'border-neutral-900 bg-ink-900 text-white'
                      : 'border-neutral-300 bg-surface'
                  }`}
                >
                  {isChecked && <Check className="h-2.5 w-2.5" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export interface CommandItem {
  id: string;
  label: string;
  subtitle?: string;
  group: string;
  badge?: string;
  onSelect: () => void;
}

export const AdminCommandPalette: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  items: CommandItem[];
}> = ({ isOpen, onClose, items }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          (it.subtitle || '').toLowerCase().includes(q) ||
          it.group.toLowerCase().includes(q)
      )
    : items;

  const groups = Array.from(new Set<string>(filtered.map((it) => String(it.group))));

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 backdrop-blur-[2px] pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-neutral-200 bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-neutral-200 px-3.5 py-3">
          <Search className="h-4 w-4 text-neutral-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a section, submission, or product..."
            className="w-full bg-transparent text-xs font-medium text-neutral-900 placeholder:text-neutral-400 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-neutral-400">
              No matching views or items found.
            </div>
          ) : (
            groups.map((grp) => (
              <div key={grp}>
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  {grp}
                </div>
                {filtered
                  .filter((it) => it.group === grp)
                  .slice(0, 8)
                  .map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        it.onSelect();
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-neutral-100 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-neutral-900">
                          {it.label}
                        </div>
                        {it.subtitle && (
                          <div className="truncate text-[11px] text-neutral-500">
                            {it.subtitle}
                          </div>
                        )}
                      </div>
                      {it.badge && (
                        <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600">
                          {it.badge}
                        </span>
                      )}
                    </button>
                  ))}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
