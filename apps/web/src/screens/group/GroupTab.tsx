import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAddExclusion, useExclusions, useOpenPairs, usePairs, useProgress, useRemind, useRemoveExclusion, useRemindWishlist, useRemoveMember, useSetReveal } from "../../api/group-hooks";
import type { Member, Pair, RevealMode } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import { errorText } from "../../lib/errors";
import { Avatar, AvatarStack } from "../../ui/Avatar";
import { Drift } from "../../ui/Drift";
import { Button, IconButton, Notice } from "../../ui/controls";
import { DragSlider } from "../../ui/DragSlider";
import { Icon } from "../../ui/Icon";
import { BottomSheet } from "../../ui/BottomSheet";
import { Toast, useToast } from "../../ui/Toast";
import { REVEAL_FACTS, RevealChoice } from "../RevealChoice";
import { useGroupView } from "./group-view";
import { InvitePanel } from "./invite";
import { FactLine, GroupHeader, ProgressBar, TabScreen } from "./parts";
import "./group.css";

function MemberRow({ member }: { member: Member }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const remove = useRemoveMember(view.id);
  const isOwner = member.id === view.members[0]?.id;
  const isMe = member.id === view.me.id;
  const sub = view.open ? i18n.t(member.wishlistReady ? "group.ready" : "group.notReady") : isOwner ? i18n.t("group.owner") : "";
  const canRemove = view.isOwner && view.open && !isMe;
  return (
    <div className="line mrow">
      <Avatar person={member} size={40} />
      <span className="line__main">
        <span className="line__title">
          {member.name}
          {isMe && <span className="mrow__you">{i18n.t("group.you")}</span>}
        </span>
        {sub && (
          <span className={`line__meta block ${view.open && member.wishlistReady ? "mrow__ready" : ""}`}>
            {view.open && member.wishlistReady && <Icon name="check" size={14} />}
            {sub}
          </span>
        )}
      </span>
      {canRemove && (
        <IconButton icon="close" label={i18n.t("group.remove", { name: member.name })} className="grp__remove" onClick={() => remove.mutate(member.id)} disabled={remove.isPending} />
      )}
    </div>
  );
}

function Members({ onToast }: { onToast: ReturnType<typeof useToast>["show"] }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  return (
    <section className="pad grp__section">
      <h2 className="grp__h grp__h--row">
        <span>{i18n.t("group.members")}</span>
        {view.open && <span className="grp__count">{i18n.t("group.readyCount", { ready: view.readyCount, total: view.members.length })}</span>}
      </h2>
      <div className="ios-list">
        {view.members.map((m) => (
          <MemberRow key={m.id} member={m} />
        ))}
      </div>
      {view.open && view.isOwner && view.readyCount < view.members.length && <RemindWishlist onToast={onToast} />}
    </section>
  );
}

function RemindWishlist({ onToast }: { onToast: ReturnType<typeof useToast>["show"] }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const remind = useRemindWishlist(view.id);
  const run = () =>
    remind.mutate(undefined, {
      onSuccess: ({ notified }) =>
        onToast({ title: notified > 0 ? i18n.t("group.remindedWishlist", { count: notified }) : i18n.t("group.remindedWishlistNone") }),
    });
  return (
    <Button variant="soft" icon="bell" className="grp__nudge" onClick={run} busy={remind.isPending}>
      {i18n.t("group.remindWishlist")}
    </Button>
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
        <FactLine label={i18n.t("group.drawAt")} value={view.open ? i18n.moment(view.details.drawAt) : i18n.t("group.drawDone")} />
        <FactLine label={i18n.t("group.exchangeAt")} value={i18n.moment(view.details.exchangeAt)} />
        {!view.revealed && <FactLine label={i18n.t("reveal.factLabel")} value={i18n.t(REVEAL_FACTS[view.details.reveal], { date: i18n.moment(view.details.exchangeAt) })} />}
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
      <Members onToast={show} />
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
      <h2 className="grp__stat">
        <span className="grp__stat-label">{i18n.t("group.bought")}</span>
        <span className="grp__stat-value tabular">{i18n.t("group.boughtCount", { bought: data.bought, total: data.total })}</span>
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

function PairsSetting({ onToast }: { onToast: ReturnType<typeof useToast>["show"] }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const open = useOpenPairs(view.id);
  const setReveal = useSetReveal(view.id);
  const [step, setStep] = useState<"closed" | "choose" | "confirm">("closed");
  const { reveal, exchangeAt } = view.details;
  const meta = reveal === "exchange" ? i18n.t("group.openPairsAuto", { date: i18n.moment(exchangeAt) }) : reveal === "manual" ? i18n.t("group.openPairsManual") : i18n.t("reveal.neverHint");
  const close = () => setStep("closed");
  const choose = (mode: RevealMode) => {
    if (mode !== reveal) setReveal.mutate(mode, { onSuccess: () => onToast({ title: i18n.t("reveal.saved") }) });
  };
  return (
    <>
      <div className="line">
        <span className="line__main">
          <span className="line__title">{i18n.t("reveal.title")}</span>
          <span className="line__meta block">{meta}</span>
        </span>
        <button type="button" className="chip-btn" onClick={() => setStep("choose")}>
          {i18n.t("reveal.settings")}
        </button>
      </div>
      <BottomSheet open={step !== "closed"} title={i18n.t("reveal.title")} onClose={close}>
        {step === "choose" ? (
          <>
            <RevealChoice value={reveal} exchangeAt={exchangeAt} onChange={choose} disabled={setReveal.isPending} />
            {setReveal.error && <Notice>{errorText(i18n, setReveal.error)}</Notice>}
            {reveal !== "never" && (
              <Button variant="soft" onClick={() => setStep("confirm")}>
                {i18n.t("reveal.openNow")}
              </Button>
            )}
          </>
        ) : (
          <>
            <p className="muted">{i18n.t("group.openConfirm")}</p>
            {open.error && <Notice>{errorText(i18n, open.error)}</Notice>}
            <Button onClick={() => open.mutate(undefined, { onSuccess: close })} busy={open.isPending}>
              {i18n.t("group.openPairs")}
            </Button>
            <Button variant="soft" onClick={() => setStep("choose")}>
              {i18n.t("common.cancel")}
            </Button>
          </>
        )}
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
      <Members onToast={show} />
      {view.isOwner && !view.revealed && (
        <section className="pad grp__section">
          <div className="ios-list">
            <PairsSetting onToast={show} />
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
