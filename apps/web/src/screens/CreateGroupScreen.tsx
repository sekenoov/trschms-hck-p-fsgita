import { useNavigate } from "react-router-dom";
import { useCreateGroup } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { IconLink } from "../ui/controls";
import { Screen } from "../ui/Screen";
import { defaultGroupInput, GroupForm } from "./GroupForm";

export function CreateGroupScreen() {
  const { i18n } = useI18n();
  const navigate = useNavigate();
  const create = useCreateGroup();

  return (
    <Screen theme="cloud">
      <div className="pad topbar">
        <IconLink icon="back" label={i18n.t("common.back")} to="/" />
        <span className="topbar__title">{i18n.t("create.title")}</span>
        <span style={{ width: 44 }} />
      </div>
      <GroupForm
        initial={defaultGroupInput()}
        submitLabel={i18n.t("create.submit")}
        busy={create.isPending}
        error={create.error}
        onSubmit={(input) => create.mutate(input, { onSuccess: (group) => navigate(`/g/${group.id}`, { replace: true }) })}
      />
    </Screen>
  );
}
