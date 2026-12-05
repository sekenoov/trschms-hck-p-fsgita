import { Navigate, useNavigate } from "react-router-dom";
import { useUpdateGroup } from "../../api/group-hooks";
import { useI18n } from "../../i18n/I18nProvider";
import { IconLink } from "../../ui/controls";
import { Screen } from "../../ui/Screen";
import { GroupForm } from "../GroupForm";
import { useGroupView } from "./group-view";

export function EditGroupScreen() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const navigate = useNavigate();
  const update = useUpdateGroup(view.id);
  if (!view.isOwner || !view.open) return <Navigate to={view.path("group")} replace />;

  return (
    <Screen theme="frost">
      <div className="pad topbar">
        <IconLink icon="back" label={i18n.t("common.back")} to={view.path("group")} />
        <span className="topbar__title">{i18n.t("edit.title")}</span>
        <span style={{ width: 44 }} />
      </div>
      <GroupForm
        initial={view.details}
        submitLabel={i18n.t("common.save")}
        busy={update.isPending}
        error={update.error}
        onSubmit={(input) => update.mutate(input, { onSuccess: () => navigate(view.path("group"), { replace: true }) })}
      />
    </Screen>
  );
}
