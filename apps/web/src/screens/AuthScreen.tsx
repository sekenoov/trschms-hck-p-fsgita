import { useState, type FormEvent } from "react";
import { useSignIn, useSignUp } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { errorText } from "../lib/errors";
import { Button, Field, Notice } from "../ui/controls";
import { LanguageSwitch } from "../ui/LanguageSwitch";
import { Screen } from "../ui/Screen";
import { Drift } from "../ui/Drift";
import "./auth.css";

type Mode = "signIn" | "signUp";

export function AuthScreen() {
  const { i18n } = useI18n();
  const [mode, setMode] = useState<Mode>("signUp");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const signIn = useSignIn();
  const signUp = useSignUp();
  const active = mode === "signIn" ? signIn : signUp;

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === "signIn") signIn.mutate({ email: form.email, password: form.password });
    else signUp.mutate(form);
  };

  return (
    <Screen theme="spruce" snow={1}>
      <div className="pad auth__top">
        <LanguageSwitch />
      </div>
      <img className="auth__hat" src="/img/hat.png" alt="" />
      <div className="pad auth__head">
        <h1 className="title-xl">{i18n.t("app.name")}</h1>
        <p className="muted auth__tagline">{i18n.t("app.tagline")}</p>
      </div>
      <Drift className="drift--plain">
        <form className="pad stack-v auth__form" onSubmit={submit} noValidate>
          {mode === "signUp" && <Field label={i18n.t("auth.name")} value={form.name} onChange={set("name")} autoComplete="given-name" required maxLength={60} />}
          <Field label={i18n.t("auth.email")} type="email" inputMode="email" value={form.email} onChange={set("email")} autoComplete="email" required />
          <Field
            label={i18n.t("auth.password")}
            type="password"
            value={form.password}
            onChange={set("password")}
            autoComplete={mode === "signIn" ? "current-password" : "new-password"}
            hint={mode === "signUp" ? i18n.t("auth.passwordHint") : undefined}
            minLength={8}
            required
          />
          {active.error && <Notice>{errorText(i18n, active.error)}</Notice>}
          <Button type="submit" busy={active.isPending} data-catch-snow>
            {i18n.t(mode === "signIn" ? "auth.signIn" : "auth.signUp")}
          </Button>
          <button type="button" className="link-btn auth__switch" onClick={() => setMode(mode === "signIn" ? "signUp" : "signIn")}>
            {i18n.t(mode === "signIn" ? "auth.toSignUp" : "auth.toSignIn")}
          </button>
        </form>
      </Drift>
    </Screen>
  );
}
