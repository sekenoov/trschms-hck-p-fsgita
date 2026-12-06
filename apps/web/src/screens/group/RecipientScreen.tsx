import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useRecipient, useSetBought } from "../../api/group-hooks";
import { useI18n } from "../../i18n/I18nProvider";
import { IconLink } from "../../ui/controls";
import { DragSlider } from "../../ui/DragSlider";
import { LightsRow } from "../../ui/Garland";
import { Icon } from "../../ui/Icon";
import { PaperSheet } from "../../ui/PaperSheet";
import { Screen } from "../../ui/Screen";
import { GlyphIcon } from "../../ui/StoreIcon";
import { useGroupView } from "./group-view";
import { GiftCard } from "./parts";
import "./group.css";
import { TopBar } from "../../ui/TopBar";

function BoughtFace({ label }: { label: string }) {
  return (
    <div className="bought">
      <LightsRow count={9} />
      <LightsRow count={9} />
      <span className="bought__done">
        <Icon name="check" size={20} />
        {label}
      </span>
    </div>
  );
}

function useBought(id: string, boughtAt: string | null | undefined) {
  const save = useSetBought(id);
  const [bought, setBought] = useState(Boolean(boughtAt));
  useEffect(() => setBought(Boolean(boughtAt)), [boughtAt]);
  const change = (next: boolean) => {
    setBought(next);
    save.mutate(next, { onError: () => setBought(!next) });
  };
  return [bought, change] as const;
}

export function RecipientScreen() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const { data } = useRecipient(view.id, !view.open);
  const [bought, setBought] = useBought(view.id, data?.boughtAt);

  if (view.open) return <Navigate to={view.path()} replace />;

  const wishlist = data?.wishlist;
  return (
    <Screen theme="cranberry" snow={0.8} className="rcp">
      <TopBar
        back={{ to: view.path(), label: i18n.t("tabs.exchange") }}
        title={i18n.t("recipient.title")}
        end={<IconLink icon="chat" label={i18n.t("recipient.chat")} to={view.path("chat/recipient")} />}
      />
      {data && wishlist && (
        <>
          <PaperSheet
            className="rcp__sheet"
            label={i18n.t("exchange.yourRecipient")}
            name={data.receiver.name}
            facts={[i18n.t("groups.budget", { amount: i18n.money(view.details.budget) }), i18n.day(view.details.exchangeAt)]}
          />
          <div className="pad rcp__head">
            <h2 className="title-m">{i18n.t("recipient.wants")}</h2>
            {wishlist.items.length > 0 && <span className="muted">{i18n.t("recipient.ideas", { count: wishlist.items.length })}</span>}
          </div>
          <div className="pad stack-v rcp__body">
            {wishlist.letter && (
              <div className="letter letter--read">
                <span className="letter__label">{i18n.t("wishlist.letter")}</span>
                <p className="letter__text">{wishlist.letter}</p>
              </div>
            )}
            {wishlist.items.length === 0 && <p className="muted rcp__empty">{i18n.t("recipient.empty")}</p>}
            <div className="gifts">
              {wishlist.items.map((item) => (
                <GiftCard key={item.id} item={item} />
              ))}
            </div>
            {(wishlist.sizes || wishlist.dontGive || data.receivedAt) && (
              <div className="ios-list">
                {wishlist.sizes && (
                  <div className="line">
                    <GlyphIcon icon="tag" />
                    <span className="line__main">
                      <span className="line__title">{i18n.t("recipient.sizes")}</span>
                      <span className="line__meta block">{wishlist.sizes}</span>
                    </span>
                  </div>
                )}
                {wishlist.dontGive && (
                  <div className="line">
                    <GlyphIcon icon="close" />
                    <span className="line__main">
                      <span className="line__title">{i18n.t("recipient.dontGive")}</span>
                      <span className="line__meta block">{wishlist.dontGive}</span>
                    </span>
                  </div>
                )}
                {data.receivedAt && (
                  <div className="line">
                    <GlyphIcon icon="check" />
                    <span className="line__main">
                      <span className="line__title">{i18n.t("recipient.received")}</span>
                      {data.thanks && <span className="line__meta block">«{data.thanks}»</span>}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="spacer" />
          <div className="pad rcp__slider">
            <DragSlider
              className="slider--gift"
              label={i18n.t("recipient.markBought")}
              knob={<img className="gift-knob" src="/img/gift.png" alt="" />}
              on={bought}
              onComplete={setBought}
              doneFace={<BoughtFace label={i18n.t("recipient.bought")} />}
            />
          </div>
        </>
      )}
    </Screen>
  );
}
