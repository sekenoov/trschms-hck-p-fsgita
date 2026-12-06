import { useI18n } from "../../i18n/I18nProvider";
import { copyText } from "../../lib/clipboard";
import { miniApp } from "../../lib/telegram";
import { Button } from "../../ui/controls";
import { Icon } from "../../ui/Icon";
import type { ToastMessage } from "../../ui/Toast";
import { useGroupView } from "./group-view";

interface InvitePanelProps {
  onToast(message: ToastMessage): void;
  onDone?(): void;
}

export function InvitePanel({ onToast, onDone }: InvitePanelProps) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const code = view.details.inviteCode;
  const link = view.inviteLink;
  if (!code || !link) return null;

  const copy = async (text: string, message: ToastMessage) => {
    const copied = await copyText(text);
    onDone?.();
    onToast(copied ? message : { title: text, note: i18n.t("invite.copyManually") });
  };

  const share = async () => {
    if (miniApp) {
      miniApp.share(link, i18n.t("group.shareText", { name: view.details.name }));
      onDone?.();
      return;
    }
    try {
      await navigator.share({ title: i18n.t("app.name"), text: i18n.t("group.shareText", { name: view.details.name }), url: link });
      onDone?.();
    } catch {
      return;
    }
  };

  return (
    <div className="invite">
      <button type="button" className="invite__code" onClick={() => copy(code, { title: i18n.t("invite.codeCopied"), note: i18n.t("invite.codeNote") })}>
        <span className="kicker">{i18n.t("invite.code")}</span>
        <b className="tabular">{code}</b>
        <span className="invite__hint">
          <Icon name="copy" size={16} />
          {i18n.t("invite.codeHint")}
        </span>
      </button>
      <Button icon="link" onClick={() => copy(link, { title: i18n.t("group.copied"), note: i18n.t("group.copiedNote") })}>
        {i18n.t("group.copy")}
      </Button>
      {(miniApp || "share" in navigator) && (
        <Button variant="soft" icon="share" onClick={share}>
          {i18n.t("group.share")}
        </Button>
      )}
    </div>
  );
}
