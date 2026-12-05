import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useCreateGroup } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { errorText } from "../lib/errors";
import { Button, Field, IconLink, Notice, Switch } from "../ui/controls";
import { Screen } from "../ui/Screen";

function localInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaults() {
  const draw = new Date();
  draw.setDate(draw.getDate() + 1);
  draw.setHours(18, 0, 0, 0);
  const exchange = new Date(draw.getFullYear(), 11, 25, 19, 0);
  if (exchange <= draw) exchange.setDate(draw.getDate() + 7);
  return { drawAt: localInput(draw), exchangeAt: localInput(exchange) };
}

export function CreateGroupScreen() {
  const { i18n } = useI18n();
  const navigate = useNavigate();
  const create = useCreateGroup();
  const [form, setForm] = useState({ name: "", budget: "15000", revealOnExchange: true, ...defaults() });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(
      {
        name: form.name,
        budget: Number(form.budget.replace(/\D/g, "")) || 0,
        drawAt: new Date(form.drawAt).toISOString(),
        exchangeAt: new Date(form.exchangeAt).toISOString(),
        revealOnExchange: form.revealOnExchange,
      },
      { onSuccess: (group) => navigate(`/g/${group.id}`, { replace: true }) },
    );
  };

  return (
    <Screen theme="cloud">
      <div className="pad topbar">
        <IconLink icon="back" label={i18n.t("common.back")} to="/" />
        <span className="topbar__title">{i18n.t("create.title")}</span>
        <span style={{ width: 44 }} />
      </div>
      <form className="pad stack-v" style={{ marginTop: 24 }} onSubmit={submit}>
        <Field label={i18n.t("create.name")} placeholder={i18n.t("create.namePlaceholder")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={80} />
        <Field label={i18n.t("create.budget")} inputMode="numeric" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} required />
        <Field label={i18n.t("create.drawAt")} type="datetime-local" value={form.drawAt} onChange={(e) => setForm({ ...form, drawAt: e.target.value })} required />
        <Field label={i18n.t("create.exchangeAt")} type="datetime-local" value={form.exchangeAt} onChange={(e) => setForm({ ...form, exchangeAt: e.target.value })} required />
        <Switch label={i18n.t("create.reveal")} checked={form.revealOnExchange} onChange={(revealOnExchange) => setForm({ ...form, revealOnExchange })} />
        {create.error && <Notice>{errorText(i18n, create.error)}</Notice>}
        <Button type="submit" busy={create.isPending} disabled={!form.name.trim()}>
          {i18n.t("create.submit")}
        </Button>
      </form>
    </Screen>
  );
}
