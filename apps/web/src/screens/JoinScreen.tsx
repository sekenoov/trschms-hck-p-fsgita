import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useInvite, useJoin } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { errorText } from "../lib/errors";
import { Button, Field, IconLink, Notice } from "../ui/controls";
import { Screen } from "../ui/Screen";

export function JoinScreen() {
  const { i18n } = useI18n();
  const params = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState((params.code ?? "").toUpperCase());
  const preview = useInvite(code.trim());
  const join = useJoin();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    join.mutate(code.trim(), { onSuccess: (group) => navigate(`/g/${group.id}`, { replace: true }) });
  };

  return (
    <Screen theme="spruce" snow={0.6}>
      <div className="pad topbar">
        <IconLink icon="back" label={i18n.t("common.back")} to="/" />
        <span className="topbar__title">{i18n.t("join.title")}</span>
        <span style={{ width: 44 }} />
      </div>
      <form className="pad stack-v" style={{ marginTop: 32 }} onSubmit={submit}>
        <Field
          label={i18n.t("join.code")}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={12}
          style={{ letterSpacing: "0.2em", fontWeight: 600 }}
        />
        {preview.data && (
          <div className="stack-v" style={{ gap: 4, padding: "8px 0" }}>
            <span className="kicker">{i18n.t("join.invitedTo")}</span>
            <span className="title-l">{preview.data.name}</span>
            <span className="muted">
              {i18n.t("groups.budget", { amount: i18n.money(preview.data.budget) })}, {i18n.date(preview.data.exchangeAt, { day: "numeric", month: "long" })}
            </span>
          </div>
        )}
        {(join.error || (preview.error && code.length >= 6)) && <Notice>{errorText(i18n, join.error ?? preview.error)}</Notice>}
        <Button type="submit" busy={join.isPending} disabled={!preview.data || preview.data.status !== "open"}>
          {i18n.t("join.submit")}
        </Button>
      </form>
    </Screen>
  );
}
