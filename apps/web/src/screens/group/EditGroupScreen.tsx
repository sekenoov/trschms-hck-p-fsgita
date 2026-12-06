import { Navigate, useNavigate } from "react-router-dom";
import { useUpdateGroup } from "../../api/group-hooks";
import { useI18n } from "../../i18n/I18nProvider";
import { Screen } from "../../ui/Screen";
import { GroupForm } from "../GroupForm";
import { useGroupView } from "./group-view";
import { Drift } from "../../ui/Drift";
import { TopBar } from "../../ui/TopBar";

export function EditGroupScreen() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const navigate = useNavigate();
  const update = useUpdateGroup(view.id);
  if (!view.isOwner || !view.open) return <Navigate to={view.path("group")} replace />;

  return (
    <Screen theme="midnight">
      <TopBar back={{ to: view.path("group"), label: i18n.t("tabs.group") }} end={null} />
      <h1 className="pad title-xl hero-title">{i18n.t("edit.title")}</h1>
      <Drift className="drift--plain">
        <GroupForm
          initial={view.details}
          submitLabel={i18n.t("common.save")}
          busy={update.isPending}
          error={update.error}
          onSubmit={(input) => update.mutate(input, { onSuccess: () => navigate(view.path("group"), { replace: true }) })}
        />
      </Drift>
    </Screen>
  );
}
