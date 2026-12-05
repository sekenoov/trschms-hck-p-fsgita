import { useParams } from "react-router-dom";
import { useGroup } from "../api/hooks";
import { useI18n } from "../i18n/I18nProvider";
import { Avatar } from "../ui/Avatar";
import { IconLink } from "../ui/controls";
import { Screen } from "../ui/Screen";

export function GroupScreen() {
  const { i18n } = useI18n();
  const { id = "" } = useParams();
  const { data: group } = useGroup(id);

  return (
    <Screen theme="spruce" snow={1}>
      <div className="pad topbar">
        <IconLink icon="back" label={i18n.t("common.back")} to="/" />
        <span className="topbar__title">{group?.name}</span>
        <span style={{ width: 44 }} />
      </div>
      {group && (
        <div className="pad" style={{ marginTop: 24 }}>
          <p className="kicker">{i18n.t(`groups.status.${group.status}`)}</p>
          {group.inviteCode && <p className="title-l tabular" style={{ letterSpacing: "0.12em", marginTop: 8 }}>{group.inviteCode}</p>}
          <div style={{ marginTop: 24 }}>
            {group.memberList.map((m) => (
              <div key={m.id} className="line">
                <Avatar id={m.id} name={m.name} />
                <span className="line__main line__title">{m.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Screen>
  );
}
