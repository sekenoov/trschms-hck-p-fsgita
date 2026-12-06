import { useState, type FormEvent } from "react";
import type { GroupInput } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { errorText } from "../lib/errors";
import { Button, Field, Notice } from "../ui/controls";
import { RevealChoice } from "./RevealChoice";

function localInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const grouped = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export function defaultGroupInput(): GroupInput {
  const draw = new Date();
  draw.setDate(draw.getDate() + 1);
  draw.setHours(18, 0, 0, 0);
  const exchange = new Date(draw.getFullYear(), 11, 25, 19, 0);
  if (exchange <= draw) exchange.setDate(draw.getDate() + 7);
  return { name: "", budget: 15000, drawAt: draw.toISOString(), exchangeAt: exchange.toISOString(), reveal: "exchange" };
}

interface GroupFormProps {
  initial: GroupInput;
  submitLabel: string;
  note?: string;
  busy: boolean;
  error: unknown;
  onSubmit(input: GroupInput): void;
}

export function GroupForm({ initial, submitLabel, note, busy, error, onSubmit }: GroupFormProps) {
  const { i18n } = useI18n();
  const [form, setForm] = useState({
    name: initial.name,
    budget: grouped(String(initial.budget)),
    drawAt: localInput(new Date(initial.drawAt)),
    exchangeAt: localInput(new Date(initial.exchangeAt)),
    reveal: initial.reveal,
  });

  const shown = (value: string) => {
    const text = i18n.date(value, { timeZone: undefined, weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({
      name: form.name,
      budget: Number(form.budget.replace(/\D/g, "")) || 0,
      drawAt: new Date(form.drawAt).toISOString(),
      exchangeAt: new Date(form.exchangeAt).toISOString(),
      reveal: form.reveal,
    });
  };

  return (
    <form className="pad stack-v drift-form" onSubmit={submit}>
      <Field label={i18n.t("create.name")} placeholder={i18n.t("create.namePlaceholder")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={80} />
      <Field
        label={i18n.t("create.budget")}
        inputMode="numeric"
        value={form.budget}
        onChange={(e) => setForm({ ...form, budget: grouped(e.target.value.replace(/\D/g, "").slice(0, 8)) })}
        trailing={<span className="field__suffix">₸</span>}
        required
      />
      <Field
        label={i18n.t("create.drawAt")}
        hint={i18n.t("create.drawHint")}
        type="datetime-local"
        min={localInput(new Date())}
        value={form.drawAt}
        display={form.drawAt ? shown(form.drawAt) : undefined}
        onChange={(e) => setForm({ ...form, drawAt: e.target.value })}
        required
      />
      <Field label={i18n.t("create.exchangeAt")} type="datetime-local" min={form.drawAt} value={form.exchangeAt} display={form.exchangeAt ? shown(form.exchangeAt) : undefined} onChange={(e) => setForm({ ...form, exchangeAt: e.target.value })} required />
      <div className="field">
        <span className="field__label">{i18n.t("group.pairs")}</span>
        <RevealChoice value={form.reveal} onChange={(reveal) => setForm({ ...form, reveal })} />
      </div>
      {note && <p className="muted form-note">{note}</p>}
      {Boolean(error) && <Notice>{errorText(i18n, error)}</Notice>}
      <Button type="submit" busy={busy} disabled={!form.name.trim()}>
        {submitLabel}
      </Button>
    </form>
  );
}
