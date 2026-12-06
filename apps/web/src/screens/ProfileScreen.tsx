import { useEffect, useState } from "react";
import { useDeleteMe, useMe, useSignOut, useUpdateMe } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { Avatar, PEOPLE_KEYS, personAvatar, personImage, SANTA_IMAGES, SantaAvatar } from "../ui/Avatar";
import { errorText } from "../lib/errors";
import { useNavigate } from "react-router-dom";
import { Button, Field, Notice, Switch } from "../ui/controls";
import { setSnowEnabled, useSnowEnabled } from "../lib/snow-setting";
import { LanguageSwitch } from "../ui/LanguageSwitch";
import { Screen } from "../ui/Screen";
import { TelegramSection } from "./TelegramSection";
import "./profile.css";
import { Drift } from "../ui/Drift";
import { TopBar } from "../ui/TopBar";

export function ProfileScreen() {
  const snowOn = useSnowEnabled();
  const { i18n } = useI18n();
  const { data: me } = useMe();
  const update = useUpdateMe();
  const signOut = useSignOut();
  const remove = useDeleteMe();
  const [name, setName] = useState(me?.name ?? "");
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();

  useEffect(() => setName(me?.name ?? ""), [me?.name]);

  if (!me) return null;

  return (
    <Screen theme="cocoa">
      <TopBar back={{ label: i18n.t("common.back"), onClick: () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate("/")) }} end={null} />
      <div className="pad profile__hero">
        <Avatar person={me} size={72} />
        <h1 className="title-xl">{me.name}</h1>
      </div>
      <Drift className="drift--plain">
        <section className="pad stack-v profile__section">
          <Field
            label={i18n.t("profile.name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== me.name && update.mutate({ name })}
            maxLength={60}
          />
          <div className="field">
            <span className="field__label">{i18n.t("profile.language")}</span>
            <LanguageSwitch persist />
          </div>
        </section>

        <section className="pad profile__section">
          <h2 className="title-m">{i18n.t("profile.avatar")}</h2>
          <p className="muted profile__hint">{i18n.t("profile.avatarHint")}</p>
          <div className="profile__people" role="radiogroup" aria-label={i18n.t("profile.avatar")}>
            {PEOPLE_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={personAvatar(me.id, me.avatar) === key}
                aria-label={i18n.t(`people.${key}`)}
                className="profile__person"
                style={{ backgroundImage: `url(${personImage(key)})` }}
                onClick={() => update.mutate({ avatar: key })}
              />
            ))}
          </div>
        </section>

        <section className="pad profile__section">
          <h2 className="title-m">{i18n.t("profile.santaAvatar")}</h2>
          <p className="muted profile__hint">{i18n.t("profile.santaAvatarHint")}</p>
          <div className="profile__santas" role="radiogroup" aria-label={i18n.t("profile.santaAvatar")}>
            {Object.keys(SANTA_IMAGES).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={me.santaAvatar === key}
                aria-label={i18n.t(`santa.${key}` as "santa.moroz")}
                className="profile__santa"
                onClick={() => update.mutate({ santaAvatar: key })}
              >
                <SantaAvatar value={key} size="100%" />
              </button>
            ))}
          </div>
        </section>

        <TelegramSection />

        <section className="pad profile__section">
          <h2 className="title-m">{i18n.t("profile.screen")}</h2>
          <div className="profile__switch">
            <Switch label={i18n.t("profile.snow")} hint={i18n.t("profile.snowHint")} checked={snowOn} onChange={setSnowEnabled} />
          </div>
        </section>

        <section className="pad stack-v profile__section">
          <Button variant="soft" onClick={() => signOut.mutate()} busy={signOut.isPending}>
            {i18n.t("profile.logout")}
          </Button>
          {confirming ? (
            <>
              <Notice>{i18n.t("profile.deleteConfirm")}</Notice>
              {remove.error && <Notice>{errorText(i18n, remove.error)}</Notice>}
              <Button variant="danger" icon="trash" onClick={() => remove.mutate()} busy={remove.isPending}>
                {i18n.t("profile.deleteYes")}
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                {i18n.t("common.cancel")}
              </Button>
            </>
          ) : (
            <Button variant="danger" onClick={() => setConfirming(true)}>
              {i18n.t("profile.delete")}
            </Button>
          )}
        </section>
      </Drift>
    </Screen>
  );
}
