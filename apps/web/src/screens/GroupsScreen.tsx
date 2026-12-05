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
  const status = `${i18n.t(`groups.status.${group.status}`)}, ${i18n.t("groups.exchangeOn", { date: i18n.day(group.exchangeAt) })}`;
  const facts = `${i18n.t("groups.members", { count: group.members ?? 0 })}, ${i18n.t("groups.budget", { amount: i18n.money(group.budget) })}`;
  return (
    <Link to={`/g/${group.id}`} className="groups__row">
      <span className={`groups__dot groups__dot--${group.status}`} aria-hidden="true" />
      <span className="line__main">
        <span className="line__title">{group.name}</span>
        <span className="line__meta block">{status}</span>
        <span className="line__meta block">{facts}</span>
      </span>
      <Icon name="chevronRight" className="groups__chevron" />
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
