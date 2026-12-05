import type { Translator } from "../../i18n/translator";
import type { ToastMessage } from "../../ui/Toast";
import type { GroupView } from "./group-view";

export async function shareInvite(view: GroupView, i18n: Translator, toast: (message: ToastMessage) => void, preferShare = true): Promise<void> {
  const url = view.inviteLink;
  if (!url) return;
  const text = i18n.t("group.shareText", { name: view.details.name });
  if (preferShare && navigator.share) {
    try {
      await navigator.share({ title: i18n.t("app.name"), text, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  await navigator.clipboard.writeText(`${text}: ${url}`);
  toast({ title: i18n.t("group.copied"), note: i18n.t("group.copiedNote") });
}
