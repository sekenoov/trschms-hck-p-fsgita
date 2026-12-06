import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAddExclusion, useExclusions, useOpenPairs, usePairs, useProgress, useRemind, useRemoveExclusion, useRemoveMember } from "../../api/group-hooks";
import type { Member, Pair } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import { errorText } from "../../lib/errors";
import { AvatarStack, PEOPLE, personAvatar, personImage } from "../../ui/Avatar";
import { Drift } from "../../ui/Drift";
import { Button, IconButton, Notice } from "../../ui/controls";
import { DragSlider } from "../../ui/DragSlider";
import { Icon } from "../../ui/Icon";
import { BottomSheet } from "../../ui/BottomSheet";
import { Toast, useToast } from "../../ui/Toast";
import { useGroupView } from "./group-view";
import { InvitePanel } from "./invite";
import { FactLine, GroupHeader, ProgressBar, TabScreen } from "./parts";
import "./group.css";

function MemberCard({ member }: { member: Member }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const remove = useRemoveMember(view.id);
  const key = personAvatar(member.id, member.avatar);
  const isOwner = member.id === view.members[0]?.id;
  const sub = view.open ? i18n.t(member.wishlistReady ? "group.ready" : "group.notReady") : isOwner ? i18n.t("group.owner") : "";
  const canRemove = view.isOwner && view.open && member.id !== view.me.id;
  return (
    <div className={`mcard ${PEOPLE[key].light ? "mcard--light" : ""}`} style={{ background: PEOPLE[key].bg }}>
      <span className="mcard__name">{member.name}</span>
      {sub && (
        <span className="mcard__sub">
          {view.open && member.wishlistReady && <Icon name="check" size={14} />}
          {sub}
        </span>
      )}
      <img className="mcard__img" src={personImage(key)} alt="" />
      {member.id === view.me.id && <span className="mcard__badge">{i18n.t("group.you")}</span>}
      {canRemove && (
        <button type="button" className="mcard__remove" aria-label={i18n.t("group.remove", { name: member.name })} onClick={() => remove.mutate(member.id)} disabled={remove.isPending}>
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}

function Members() {
  const { i18n } = useI18n();
  const view = useGroupView();
  return (
    <section className="pad grp__section">
      <h2 className="grp__h grp__h--row">
        <span>{i18n.t("group.members")}</span>
        {view.open && <span className="grp__count">{i18n.t("group.readyCount", { ready: view.readyCount, total: view.members.length })}</span>}
      </h2>
      <div className="mgrid">
        {view.members.map((m) => (
          <MemberCard key={m.id} member={m} />
        ))}
      </div>
    </section>
  );
}

function Invite({ onToast }: { onToast: ReturnType<typeof useToast>["show"] }) {
  const { i18n } = useI18n();
  return (
    <section className="pad grp__section">
      <h2 className="grp__h">{i18n.t("exchange.invite")}</h2>
      <InvitePanel onToast={onToast} />
    </section>
  );
}

function Exclusions() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const { data = [] } = useExclusions(view.id, true);
  const add = useAddExclusion(view.id);
  const remove = useRemoveExclusion(view.id);
  const [pair, setPair] = useState({ a: "", b: "" });
  const [expanded, setExpanded] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.mutate(pair, { onSuccess: () => setPair({ a: "", b: "" }) });
  };

  const select = (key: "a" | "b", label: string) => (
    <select className="select" value={pair[key]} onChange={(e) => setPair({ ...pair, [key]: e.target.value })} aria-label={label} required>
      <option value="" disabled>
        {label}
      </option>
      {view.members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );

  return (
    <section className="pad grp__section">
      <button type="button" className="grp__fold" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <span className="line__main">
          <span className="grp__h">{i18n.t("group.exclusions")}</span>
          <span className="muted grp__hint block">{data.length > 0 ? i18n.t("group.exclusionsCount", { count: data.length }) : i18n.t("group.exclusionsHint")}</span>
        </span>
        <Icon name="chevronDown" className="grp__fold-icon" />
      </button>
      {expanded && (
        <>
          {data.length > 0 && (
            <div className="ios-list">
              {data.map((x) => (
                <div key={x.id} className="line">
                  <span className="line__main line__title">{i18n.t("group.pair", { a: view.name(x.a), b: view.name(x.b) })}</span>
                  <IconButton icon="close" label={i18n.t("common.delete")} className="grp__remove" onClick={() => remove.mutate(x.id)} disabled={remove.isPending} />
                </div>
              ))}
            </div>
          )}
          <form className="grp__pair" onSubmit={submit}>
            {select("a", i18n.t("group.pickA"))}
            {select("b", i18n.t("group.pickB"))}
            <IconButton icon="plus" type="submit" label={i18n.t("group.addExclusion")} disabled={!pair.a || !pair.b || add.isPending} />
          </form>
          {add.error && <Notice>{errorText(i18n, add.error)}</Notice>}
        </>
      )}
    </section>
  );
}

function Facts() {
  const { i18n } = useI18n();
  const view = useGroupView();
  return (
    <section className="pad grp__section">
      <h2 className="grp__h">{i18n.t("group.settings")}</h2>
      <div className="ios-list">
        <FactLine label={i18n.t("group.budget")} value={i18n.t("groups.budget", { amount: i18n.money(view.details.budget) })} />
        <FactLine label={i18n.t("group.drawAt")} value={i18n.moment(view.details.drawAt)} />
        <FactLine label={i18n.t("group.exchangeAt")} value={i18n.moment(view.details.exchangeAt)} />
      </div>
      {view.isOwner && view.open && (
        <Link to={view.path("edit")} className="btn btn--soft grp__edit">
          {i18n.t("group.edit")}
        </Link>
      )}
    </section>
  );
}

function Leave() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const navigate = useNavigate();
  const leave = useRemoveMember(view.id);
  return (
    <div className="pad grp__section">
      <Button variant="danger" onClick={() => leave.mutate(view.me.id, { onSuccess: () => navigate("/", { replace: true }) })} busy={leave.isPending}>
        {i18n.t("group.leave")}
      </Button>
    </div>
  );
}

function OpenGroup() {
  const view = useGroupView();
  const { toast, show, hide } = useToast();
  return (
    <>
      {view.isOwner && <Invite onToast={show} />}
      <Members />
      {view.isOwner && <Exclusions />}
      <Facts />
      {!view.isOwner && <Leave />}
      <Toast toast={toast} onClose={hide} />
    </>
  );
}

function OwnerProgress() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const { data } = useProgress(view.id, true);
  if (!data) return <div className="grp__progress" />;
  const onTheWay = data.bought - data.received;
  return (
    <section className="pad grp__section grp__progress">
      <h2 className="grp__h grp__h--row">
        <span>{i18n.t("group.bought")}</span>
        <span className="grp__count tabular">{i18n.t("group.boughtCount", { bought: data.bought, total: data.total })}</span>
      </h2>
      <ProgressBar
        total={data.total}
        segments={[
          { value: data.received, tone: "spruce" },
          { value: onTheWay, tone: "gold" },
        ]}
        label={i18n.t("group.progressLabel", { received: data.received, bought: data.bought, total: data.total })}
      />
      <div className="pnote">
        {data.received > 0 && (
          <span>
            <i className="pbar__spruce" />
            {i18n.t("group.received", { count: data.received })}
          </span>
        )}
        {onTheWay > 0 && (
          <span>
            <i className="pbar__gold" />
            {i18n.t("group.onTheWay", { count: onTheWay })}
          </span>
        )}
      </div>
    </section>
  );
}

function OpenPairs() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const open = useOpenPairs(view.id);
  const [confirming, setConfirming] = useState(false);
  const { revealOnExchange, exchangeAt } = view.details;
  return (
    <>
      <div className="line">
        <span className="line__main">
          <span className="line__title">{i18n.t("group.openPairs")}</span>
          <span className="line__meta block">{revealOnExchange ? i18n.t("group.openPairsAuto", { date: i18n.moment(exchangeAt) }) : i18n.t("group.openPairsManual")}</span>
        </span>
        <button type="button" className="chip-btn" onClick={() => setConfirming(true)}>
          {i18n.t("group.openNow")}
        </button>
      </div>
      <BottomSheet open={confirming} title={i18n.t("group.openPairs")} onClose={() => setConfirming(false)}>
        <p className="muted">{i18n.t("group.openConfirm")}</p>
        <Button onClick={() => open.mutate(undefined, { onSuccess: () => setConfirming(false) })} busy={open.isPending}>
          {i18n.t("group.openPairs")}
        </Button>
        <Button variant="soft" onClick={() => setConfirming(false)}>
          {i18n.t("common.cancel")}
        </Button>
      </BottomSheet>
    </>
  );
}

function Remind({ onToast }: { onToast: ReturnType<typeof useToast>["show"] }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const remind = useRemind(view.id);
  const run = () =>
    remind.mutate(undefined, {
      onSuccess: ({ notified }) =>
        onToast(
          notified > 0
            ? { title: i18n.t("group.reminded", { count: notified }), note: i18n.t("group.namesHidden"), seconds: 5, ring: true }
            : { title: i18n.t("group.remindedNone") },
        ),
    });
  return (
    <div className="pad grp__remind">
      <DragSlider label={i18n.t("group.remind")} knob={<Icon name="bell" size={24} />} momentary disabled={remind.isPending} onComplete={run} />
    </div>
  );
}

function PairLine({ pair }: { pair: Pair }) {
  const view = useGroupView();
  if (!pair.giver || !pair.receiver) return null;
  return (
    <div className="line">
      <AvatarStack people={[view.person(pair.giver), view.person(pair.receiver)]} size={32} />
      <span className="line__main">
        <span className="line__title grp__pairnames">
          <span>{pair.giver.name}</span>
          <Icon name="chevronRight" size={16} />
          <span>{pair.receiver.name}</span>
        </span>
        {pair.thanks && <span className="line__meta block">«{pair.thanks}»</span>}
      </span>
    </div>
  );
}

function Pairs() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const { data = [] } = usePairs(view.id, true);
  return (
    <section className="pad grp__section">
      <h2 className="grp__h">{i18n.t("group.pairs")}</h2>
      <div className="ios-list">
        {data.map((pair, i) => (
          <PairLine key={pair.giver?.id ?? i} pair={pair} />
        ))}
      </div>
    </section>
  );
}

function DrawnGroup() {
  const view = useGroupView();
  const { toast, show, hide } = useToast();
  return (
    <>
      {view.isOwner && <OwnerProgress />}
      {view.revealed && <Pairs />}
      <Members />
      {view.isOwner && !view.revealed && (
        <section className="pad grp__section">
          <div className="ios-list">
            <OpenPairs />
          </div>
        </section>
      )}
      <Facts />
      {view.isOwner && !view.revealed && (
        <>
          <div className="spacer" />
          <Remind onToast={show} />
        </>
      )}
      <Toast toast={toast} onClose={hide} />
    </>
  );
}

export function GroupTab() {
  const { i18n } = useI18n();
  const view = useGroupView();
  return (
    <TabScreen theme="midnight" className="grp">
      <div className="grp__glow" aria-hidden="true" />
      <img className="grp__house" src="/img/house.png" alt="" />
      <GroupHeader />
      <div className="pad grp__hero">
        <h1 className="title-xl">{view.details.name}</h1>
        <p className="muted">
          {i18n.t("groups.members", { count: view.members.length })}, {i18n.t("groups.budget", { amount: i18n.money(view.details.budget) })}
        </p>
      </div>
      <Drift>{view.open ? <OpenGroup /> : <DrawnGroup />}</Drift>
    </TabScreen>
  );
}
