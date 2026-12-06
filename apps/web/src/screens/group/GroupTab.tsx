import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAddExclusion, useExclusions, useOpenPairs, usePairs, useProgress, useRemind, useRemoveExclusion, useRemoveMember } from "../../api/group-hooks";
import type { Member, Pair } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import { errorText } from "../../lib/errors";
import { Avatar, AvatarStack } from "../../ui/Avatar";
import { Button, IconButton, Notice } from "../../ui/controls";
import { DragSlider } from "../../ui/DragSlider";
import { Icon } from "../../ui/Icon";
import { BottomSheet } from "../../ui/BottomSheet";
import { Toast, useToast } from "../../ui/Toast";
import { useGroupView } from "./group-view";
import { InvitePanel } from "./invite";
import { BigStat, FactLine, GroupHeader, ProgressBar, TabScreen } from "./parts";
import "./group.css";

function sentence(parts: (string | false)[]): string {
  const text = parts.filter(Boolean).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function MemberLine({ member }: { member: Member }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const remove = useRemoveMember(view.id);
  const roles = [member.id === view.me.id && i18n.t("group.you"), member.id === view.members[0]?.id && i18n.t("group.owner")];
  const meta = sentence([...roles, view.open && i18n.t(member.wishlistReady ? "group.ready" : "group.notReady")]);
  const canRemove = view.isOwner && view.open && member.id !== view.me.id;
  return (
    <div className="line">
      <Avatar id={member.id} name={member.name} />
      <span className="line__main">
        <span className="line__title">{member.name}</span>
        {meta && <span className="line__meta block">{meta}</span>}
      </span>
      {view.open && member.wishlistReady && <Icon name="check" className="line__end grp__ready" size={20} />}
      {canRemove && <IconButton icon="close" label={i18n.t("group.remove", { name: member.name })} className="grp__remove" onClick={() => remove.mutate(member.id)} disabled={remove.isPending} />}
    </div>
  );
}

function Members() {
  const { i18n } = useI18n();
  const view = useGroupView();
  return (
    <section className="pad grp__section">
      <h2 className="grp__h">{i18n.t("group.members")}</h2>
      <div className="ios-list">
        {view.members.map((m) => (
          <MemberLine key={m.id} member={m} />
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
  const { i18n } = useI18n();
  const view = useGroupView();
  const { toast, show, hide } = useToast();
  const total = view.members.length;
  return (
    <>
      <BigStat label={i18n.t("group.readyTitle")} value={view.readyCount} total={total} />
      <ProgressBar total={total} segments={[{ value: view.readyCount, tone: "spruce" }]} label={`${view.readyCount} / ${total}`} />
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
    <div className="grp__progress">
      <BigStat label={i18n.t("group.bought")} value={data.bought} total={data.total} />
      <ProgressBar
        total={data.total}
        segments={[
          { value: data.received, tone: "spruce" },
          { value: onTheWay, tone: "gold" },
        ]}
        label={i18n.t("group.progressLabel", { received: data.received, bought: data.bought, total: data.total })}
      />
      <div className="pad pnote">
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
    </div>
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
  if (!pair.giver || !pair.receiver) return null;
  return (
    <div className="line">
      <AvatarStack people={[pair.giver, pair.receiver]} size={32} />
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
  const { i18n } = useI18n();
  const view = useGroupView();
  const { toast, show, hide } = useToast();
  return (
    <>
      {view.isOwner && <OwnerProgress />}
      {view.revealed && <Pairs />}
      <section className="pad grp__section">
        <div className="ios-list">
          <div className="line">
            <span className="line__main line__title">{i18n.t("group.members")}</span>
            <AvatarStack people={view.members} max={4} size={30} />
          </div>
          {view.isOwner && !view.revealed && <OpenPairs />}
        </div>
      </section>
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
  const view = useGroupView();
  return (
    <TabScreen theme="midnight" className="grp">
      <div className="grp__glow" aria-hidden="true" />
      <img className="grp__house" src="/img/house.png" alt="" />
      <GroupHeader />
      {view.open ? <OpenGroup /> : <DrawnGroup />}
    </TabScreen>
  );
}
