import { useNavigate } from "react-router-dom";
import { useCreateGroup } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { Screen } from "../ui/Screen";
import { defaultGroupInput, GroupForm } from "./GroupForm";
import { Drift } from "../ui/Drift";
import { TopBar } from "../ui/TopBar";

export function CreateGroupScreen() {
  const { i18n } = useI18n();
  const navigate = useNavigate();
  const create = useCreateGroup();

  return (
    <Screen theme="cocoa">
      <TopBar back={{ to: "/", label: i18n.t("nav.groups") }} end={null} />
      <h1 className="pad title-xl hero-title">{i18n.t("create.title")}</h1>
      <Drift className="drift--plain">
        <GroupForm
          initial={defaultGroupInput()}
          submitLabel={i18n.t("create.submit")}
          note={i18n.t("create.youPlay")}
          busy={create.isPending}
          error={create.error}
          onSubmit={(input) => create.mutate(input, { onSuccess: (group) => navigate(`/g/${group.id}`, { replace: true }) })}
        />
      </Drift>
    </Screen>
  );
}
