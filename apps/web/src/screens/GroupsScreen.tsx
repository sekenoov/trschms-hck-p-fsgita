import { Link } from "react-router-dom";
import { useGroups, useMe } from "../api/hooks";
import type { GroupSummary } from "../api/types";
import { useI18n } from "../i18n/I18nProvider";
import { Drift } from "../ui/Drift";
import { Icon } from "../ui/Icon";
import { Screen } from "../ui/Screen";
import { TopBar } from "../ui/TopBar";
import "./groups.css";

function nextStep(i18n: ReturnType<typeof useI18n>["i18n"], group: GroupSummary): string {
  if (group.status === "open") return i18n.t("groups.next.draw", { date: i18n.moment(group.drawAt) });
  if (group.status === "drawn") return i18n.t("groups.next.exchange", { date: i18n.moment(group.exchangeAt) });
  return i18n.t("groups.next.revealed");
}

function GroupCard({ group }: { group: GroupSummary }) {
  const { i18n } = useI18n();
  return (
    <Link to={`/g/${group.id}`} className="gcard">
      <span className={`gcard__status gcard__status--${group.status}`}>{i18n.t(`groups.status.${group.status}`)}</span>
      <span className="gcard__name">{group.name}</span>
      <span className="gcard__next">{nextStep(i18n, group)}</span>
      <span className="gcard__foot">
        <span className="gcard__facts">
          {i18n.t("groups.members", { count: group.members ?? 0 })}, {i18n.t("groups.budget", { amount: i18n.money(group.budget) })}
        </span>
        <span className="gcard__go">
          <span className="visually-hidden">{i18n.t("groups.open")}</span>
          <Icon name="chevronRight" size={20} />
        </span>
      </span>
    </Link>
  );
}

function Actions() {
  const { i18n } = useI18n();
  return (
    <div className="stack-v groups__actions">
      <Link to="/new" className="btn btn--primary">
        <Icon name="plus" size={20} />
        <span>{i18n.t("groups.create")}</span>
      </Link>
      <Link to="/join" className="btn btn--soft">
        <span>{i18n.t("groups.join")}</span>
      </Link>
    </div>
  );
}

export function GroupsScreen() {
  const { i18n } = useI18n();
  const { data: me } = useMe();
  const { data: groups, isLoading } = useGroups();
  const empty = groups?.length === 0;
  const firstName = me?.name.trim().split(/\s+/)[0] ?? "";

  return (
    <Screen theme="cranberry" snow={0.5}>
      <TopBar />
      <div className="pad groups__head">
        <div>
          <h1 className="title-xl">{i18n.t("home.hello", { name: firstName })}</h1>
          <p className="muted groups__sub">{i18n.t(empty ? "groups.emptyTitle" : "groups.title")}</p>
        </div>
        <img className="groups__gift" src="/img/gift.png" alt="" />
      </div>
      <Drift>
        <div className="pad">
          {isLoading && <p className="muted">{i18n.t("common.loading")}</p>}
          {empty && <p className="groups__empty">{i18n.t("groups.empty")}</p>}
          {groups && groups.length > 0 && (
            <div className="groups__list">
              {groups.map((group) => (
                <GroupCard key={group.id} group={group} />
              ))}
            </div>
          )}
          <Actions />
        </div>
      </Drift>
    </Screen>
  );
}
