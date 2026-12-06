import { useState, type FormEvent } from "react";
import { useSignIn, useSignUp } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/messages/ru";
import { errorText } from "../lib/errors";
import { Button, Field, Notice } from "../ui/controls";
import { LanguageSwitch } from "../ui/LanguageSwitch";
import { Screen } from "../ui/Screen";
import { Drift } from "../ui/Drift";
import { TelegramLogin } from "./TelegramLogin";
import "./auth.css";

type Mode = "signIn" | "signUp";
type FieldName = "name" | "email" | "password";
type Problems = Partial<Record<FieldName, MessageKey>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function check(mode: Mode, form: Record<FieldName, string>): Problems {
  const problems: Problems = {};
  if (mode === "signUp" && !form.name.trim()) problems.name = "auth.nameMissing";
  if (!EMAIL.test(form.email.trim())) problems.email = "auth.emailBad";
  if (form.password.length < 8) problems.password = "auth.passwordShort";
  return problems;
}

export function AuthScreen() {
  const { i18n } = useI18n();
  const [mode, setMode] = useState<Mode>("signUp");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [problems, setProblems] = useState<Problems>({});
  const signIn = useSignIn();
  const signUp = useSignUp();
  const active = mode === "signIn" ? signIn : signUp;

  const set = (key: FieldName) => (event: { target: { value: string } }) => {
    setForm({ ...form, [key]: event.target.value });
    if (problems[key]) setProblems({ ...problems, [key]: undefined });
  };

  const problem = (key: FieldName) => (problems[key] ? i18n.t(problems[key]) : undefined);

  const switchMode = () => {
    setMode(mode === "signIn" ? "signUp" : "signIn");
    setProblems({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = check(mode, form);
    setProblems(found);
    if (Object.keys(found).length) return;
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
          {mode === "signUp" && <Field label={i18n.t("auth.name")} value={form.name} onChange={set("name")} error={problem("name")} autoComplete="given-name" required maxLength={60} />}
          <Field label={i18n.t("auth.email")} type="email" inputMode="email" value={form.email} onChange={set("email")} error={problem("email")} autoComplete="email" required />
          <Field
            label={i18n.t("auth.password")}
            type="password"
            value={form.password}
            onChange={set("password")}
            error={problem("password")}
            autoComplete={mode === "signIn" ? "current-password" : "new-password"}
            hint={mode === "signUp" ? i18n.t("auth.passwordHint") : undefined}
            minLength={8}
            required
          />
          {active.error && <Notice>{errorText(i18n, active.error)}</Notice>}
          <Button type="submit" busy={active.isPending} data-catch-snow>
            {i18n.t(mode === "signIn" ? "auth.signIn" : "auth.signUp")}
          </Button>
          <TelegramLogin />
          <button type="button" className="link-btn auth__switch" onClick={switchMode}>
            {i18n.t(mode === "signIn" ? "auth.toSignUp" : "auth.toSignIn")}
          </button>
        </form>
      </Drift>
    </Screen>
  );
}
