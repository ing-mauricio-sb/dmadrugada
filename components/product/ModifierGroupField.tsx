"use client";

import type { ModifierGroup, SelectedOption } from "@/lib/catalog/types";
import { formatDelta } from "@/lib/catalog/pricing";

type Props = {
  group: ModifierGroup;
  /** 1-based position, shown as a numbered step. */
  index: number;
  selections: SelectedOption[];
  onChange: (next: SelectedOption[]) => void;
  /** Set once the user tried to submit with this group unresolved. */
  error?: string;
};

/**
 * One group of choices.
 *
 * Native radios and checkboxes on purpose: they bring arrow-key navigation,
 * grouping semantics and screen-reader announcements that a div-with-role
 * reimplementation has to rebuild badly. The visual treatment is applied to a
 * sibling span, so the real control stays in the accessibility tree.
 */
export function ModifierGroupField({
  group,
  index,
  selections,
  onChange,
  error,
}: Props) {
  const isSingle = group.max === 1;
  const required = group.min >= 1;
  const chosen = selections.filter((s) => s.groupId === group.id);
  const chosenCount = chosen.reduce((sum, s) => sum + s.qty, 0);
  const atMax = chosenCount >= group.max;

  const isChecked = (optionId: string) =>
    chosen.some((s) => s.optionId === optionId);

  function toggle(optionId: string) {
    const others = selections.filter((s) => s.groupId !== group.id);

    if (isSingle) {
      onChange([...others, { groupId: group.id, optionId, qty: 1 }]);
      return;
    }

    if (isChecked(optionId)) {
      onChange(selections.filter((s) => !(s.groupId === group.id && s.optionId === optionId)));
      return;
    }

    if (atMax) return; // guarded by `disabled` too, this is belt-and-braces
    onChange([...selections, { groupId: group.id, optionId, qty: 1 }]);
  }

  const helpId = `${group.id}-help`;
  const errorId = `${group.id}-error`;

  return (
    <fieldset
      id={`group-${group.id}`}
      data-group={group.id}
      className={`scroll-mt-4 border-0 p-0 ${error ? "animate-nudge" : ""}`}
      aria-describedby={error ? `${helpId} ${errorId}` : helpId}
      aria-invalid={error ? true : undefined}
    >
      <legend className="mb-1 flex w-full items-baseline gap-3">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-sky font-display text-sm font-extrabold text-blue-ink"
        >
          {index}
        </span>
        <span className="font-display text-lg font-bold text-ink">
          {group.label}
        </span>
        {required && (
          <span
            className={`ml-auto rounded-full px-2 py-0.5 text-xs font-extrabold ${
              error ? "bg-danger text-paper" : "bg-hair text-ink"
            }`}
          >
            Obligatorio
          </span>
        )}
      </legend>

      {/* The limit line does double duty: it states the rule and, for optional
          groups, is the only signal that they are optional. */}
      <p id={helpId} className="mb-3 pl-11 text-sm font-bold text-blue-ink">
        {isSingle
          ? required
            ? "Elige 1"
            : "Elige 1 (opcional)"
          : `Elige hasta ${group.max}`}
      </p>

      <div className="space-y-2 pl-11">
        {group.options.map((option) => {
          const checked = isChecked(option.id);
          const soldOut = option.available === false;
          // Only block *unchecked* options at the cap — the user must always be
          // able to untick something to change their mind.
          const disabled = soldOut || (!isSingle && atMax && !checked);

          return (
            <label
              key={option.id}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border-2 px-3 py-2 transition-colors ${
                checked
                  ? "border-blue bg-sky"
                  : "border-hair bg-paper hover:border-blue/40"
              } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
            >
              <input
                type={isSingle ? "radio" : "checkbox"}
                name={group.id}
                value={option.id}
                checked={checked}
                disabled={disabled}
                onChange={() => toggle(option.id)}
                className="size-5 shrink-0 accent-[var(--color-blue)]"
              />
              <span
                className={`flex-1 text-base font-bold ${soldOut ? "line-through" : ""}`}
              >
                {option.label}
              </span>
              <span className="shrink-0 text-sm font-bold text-muted">
                {soldOut ? "Agotado" : formatDelta(option.priceDelta)}
              </span>
            </label>
          );
        })}
      </div>

      {/* role="alert" only once the user has acted — not on every keystroke. */}
      <p
        id={errorId}
        role={error ? "alert" : undefined}
        className={`pl-11 text-sm font-bold text-danger ${error ? "mt-2" : "sr-only"}`}
      >
        {error ?? ""}
      </p>
    </fieldset>
  );
}
