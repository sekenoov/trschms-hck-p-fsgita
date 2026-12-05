import { Link } from "react-router-dom";
import { useGroups } from "../api/hooks";
import type { GroupSummary } from "../api/types";
import { useI18n } from "../i18n/I18nProvider";
import { Icon } from "../ui/Icon";
import { IconLink } from "../ui/controls";
import { Screen } from "../ui/Screen";
import "./groups.css";

function GroupLine({ group }: { group: GroupSummary }) {
  const { i18n } = useI18n();
  const meta = [
    i18n.t(`groups.status.${group.status}`),
    i18n.t("groups.budget", { amount: i18n.money(group.budget) }),
    i18n.date(group.exchangeAt, { day: "numeric", month: "long" }),
  ];
  return (
    <Link to={`/g/${group.id}`} className="line groups__line">
      <span className={`groups__dot groups__dot--${group.status}`} aria-hidden="true" />
      <span className="line__main">
        <span className="line__title">{group.name}</span>
        <span className="line__meta" style={{ display: "block" }}>
          {meta.join(", ")}
        </span>
        <span className="line__meta" style={{ display: "block" }}>
          {i18n.t("groups.members", { count: group.members ?? 0 })}
          {group.isOwner ? `, ${i18n.t("groups.youOrganize").toLowerCase()}` : ""}
        </span>
      </span>
      <Icon name="chevronRight" className="line__end" />
    </Link>
  );
}

export function GroupsScreen() {
  const { i18n } = useI18n();
  const { data: groups, isLoading } = useGroups();

  return (
    <Screen theme="cloud">
      <img className="groups__gift" src="/img/gift.png" alt="" />
      <div className="pad topbar">
        <span />
        <IconLink icon="user" label={i18n.t("profile.title")} to="/profile" />
      </div>
      <h1 className="pad title-xl groups__title">{i18n.t("groups.title")}</h1>
      <div className="pad groups__list">
        {isLoading && <p className="muted">{i18n.t("common.loading")}</p>}
        {groups?.length === 0 && <p className="muted groups__empty">{i18n.t("groups.empty")}</p>}
        {groups?.map((group) => <GroupLine key={group.id} group={group} />)}
      </div>
      <div className="spacer" />
      <div className="pad stack-v groups__actions">
        <Link to="/new" className="btn btn--primary">
          <Icon name="plus" size={20} />
          <span>{i18n.t("groups.create")}</span>
        </Link>
        <Link to="/join" className="btn btn--soft">
          <span>{i18n.t("groups.join")}</span>
        </Link>
      </div>
    </Screen>
  );
}
