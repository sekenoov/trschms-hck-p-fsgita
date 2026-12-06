import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAddItem, usePreferences, useProductPreview, useRemoveItem, useUpdateItem, useWishlist, type ItemInput } from "../../api/group-hooks";
import type { ProductPreview, WishlistItem } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import type { MessageKey } from "../../i18n/messages/ru";
import { errorText } from "../../lib/errors";
import { parseUrl, STORE_NAMES, storeOf } from "../../lib/stores";
import { hasInList, toggleInList } from "../../lib/suggest";
import { BottomSheet } from "../../ui/BottomSheet";
import { Button, Field, Notice } from "../../ui/controls";
import { Drift } from "../../ui/Drift";
import { Icon } from "../../ui/Icon";
import { Toast, useToast, type ToastMessage } from "../../ui/Toast";
import { useGroupView } from "./group-view";
import { GiftCard, GroupHeader, TabScreen } from "./parts";
import "./group.css";

interface Draft {
  id?: string;
  title: string;
  url: string;
  price: string;
  note: string;
  imageUrl: string;
}

type Hint = "sizes" | "dontGive";

type Sheet = { kind: "gift"; draft: Draft } | { kind: "letter" } | { kind: "hint"; field: Hint } | null;

const emptyDraft: Draft = { title: "", url: "", price: "", note: "", imageUrl: "" };

const grouped = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

function toDraft(item: WishlistItem): Draft {
  return { id: item.id, title: item.title, url: item.url ?? "", price: item.price ? grouped(String(item.price)) : "", note: item.note ?? "", imageUrl: item.imageUrl ?? "" };
}

function toInput(draft: Draft): ItemInput {
  const url = parseUrl(draft.url)?.toString() ?? null;
  const price = Number(draft.price.replace(/\D/g, ""));
  return { title: draft.title.trim(), url, store: storeOf(url), price: price > 0 ? price : null, note: draft.note.trim() || null, imageUrl: url && draft.imageUrl ? draft.imageUrl : null };
}

type Lookup = { state: "idle" | "loading" } | { state: "found" | "missed"; store: string };

function useProductLookup(url: string, onFound: (product: ProductPreview) => void): Lookup {
  const preview = useProductPreview();
  const [lookup, setLookup] = useState<Lookup>({ state: "idle" });
  const checked = useRef(url);

  useEffect(() => {
    const parsed = parseUrl(url);
    const store = storeOf(url);
    if (url === checked.current) return;
    if (!parsed || !store) {
      setLookup({ state: "idle" });
      return;
    }
    const timer = setTimeout(() => {
      checked.current = url;
      setLookup({ state: "loading" });
      preview.mutate(parsed.toString(), {
        onSuccess: (product) => {
          if (product.found) onFound(product);
          setLookup({ state: product.found ? "found" : "missed", store: STORE_NAMES[store] });
        },
        onError: () => setLookup({ state: "missed", store: STORE_NAMES[store] }),
      });
    }, 450);
    return () => clearTimeout(timer);
  }, [url]);

  return lookup;
}

interface FormProps {
  onDone(message: ToastMessage): void;
}

function GiftForm({ draft, onDone }: FormProps & { draft: Draft }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const add = useAddItem(view.id);
  const update = useUpdateItem(view.id);
  const remove = useRemoveItem(view.id);
  const [form, setForm] = useState(draft);
  const busy = add.isPending || update.isPending || remove.isPending;
  const error = add.error ?? update.error ?? remove.error;

  const set = (key: keyof Draft) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });
  const lookup = useProductLookup(form.url, (product) =>
    setForm((current) => ({
      ...current,
      title: current.title.trim() ? current.title : (product.title ?? ""),
      price: current.price || !product.price ? current.price : grouped(String(product.price)),
      imageUrl: product.imageUrl ?? current.imageUrl,
    })),
  );
  const budget = view.details.budget;
  const priceValue = Number(form.price.replace(/\D/g, ""));
  const over = priceValue > budget;
  const priceSuggestions = [...new Set([budget, Math.round((budget * 0.7) / 500) * 500, Math.round(budget / 2 / 500) * 500])]
    .filter((amount) => amount > 0)
    .map((amount) => ({ label: i18n.money(amount), value: grouped(String(amount)), active: amount === priceValue }));
  const priceHint = !priceValue ? undefined : i18n.t(over ? "wishlist.priceOver" : "wishlist.priceFits", { budget: i18n.money(budget) });
  const urlHint =
    lookup.state === "loading"
      ? i18n.t("wishlist.fetching")
      : lookup.state === "found"
        ? i18n.t("wishlist.fetched", { store: lookup.store })
        : lookup.state === "missed"
          ? i18n.t("wishlist.notFetched", { store: lookup.store })
          : i18n.t("wishlist.urlHint");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = toInput(form);
    if (form.id) update.mutate({ itemId: form.id, ...input }, { onSuccess: () => onDone({ title: i18n.t("wishlist.giftSaved") }) });
    else add.mutate(input, { onSuccess: () => onDone({ title: i18n.t("wishlist.giftAdded") }) });
  };

  return (
    <form className="stack-v" onSubmit={submit}>
      <Field
        label={i18n.t("wishlist.urlFirst")}
        hint={urlHint}
        type="url"
        inputMode="url"
        placeholder="https://kaspi.kz/shop/p/…"
        value={form.url}
        onChange={set("url")}
        trailing={lookup.state === "loading" ? <span className="field__spinner" aria-hidden="true" /> : undefined}
      />
      {form.imageUrl && parseUrl(form.url) && (
        <div className="gift-photo">
          <img src={form.imageUrl} alt="" referrerPolicy="no-referrer" />
        </div>
      )}
      <Field
        label={i18n.t("wishlist.itemTitle")}
        placeholder={i18n.t("wishlist.itemTitleHint")}
        value={form.title}
        onChange={set("title")}
        maxLength={200}
        required
        suggestions={form.title ? undefined : i18n.t("suggest.gifts").split("|").map((title) => ({ label: title, value: title }))}
        onPick={(title) => setForm({ ...form, title })}
      />
      <Field
        label={i18n.t("wishlist.price")}
        inputMode="numeric"
        value={form.price}
        onChange={(e) => setForm({ ...form, price: grouped(e.target.value.replace(/\D/g, "").slice(0, 9)) })}
        trailing={<span className="field__suffix">₸</span>}
        hint={priceHint}
        className={over ? "field--warn" : ""}
        suggestions={priceSuggestions}
        onPick={(price) => setForm({ ...form, price })}
      />
      <Field
        label={i18n.t("wishlist.note")}
        placeholder={i18n.t("wishlist.notePlaceholder")}
        value={form.note}
        onChange={set("note")}
        maxLength={500}
        suggestions={i18n.t("suggest.notes").split("|").map((note) => ({ label: note, value: note, active: hasInList(form.note, note) }))}
        onPick={(note) => setForm({ ...form, note: toggleInList(form.note, note) })}
      />
      {error && <Notice>{errorText(i18n, error)}</Notice>}
      <Button type="submit" busy={busy} disabled={!form.title.trim()}>
        {i18n.t(form.id ? "common.save" : "wishlist.giftAdd")}
      </Button>
      {form.id && (
        <Button type="button" variant="danger" icon="trash" onClick={() => remove.mutate(form.id!, { onSuccess: () => onDone({ title: i18n.t("wishlist.giftRemoved") }) })}>
          {i18n.t("common.delete")}
        </Button>
      )}
    </form>
  );
}

function LetterForm({ value, onDone }: FormProps & { value: string | null }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const save = usePreferences(view.id);
  const [text, setText] = useState(value ?? "");
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ letter: text.trim() || null }, { onSuccess: () => onDone({ title: i18n.t("wishlist.letterSaved"), note: i18n.t("wishlist.letterHint") }) });
  };

  return (
    <form className="stack-v" onSubmit={submit}>
      <div className="letter">
        <textarea
          ref={area}
          className="letter__text"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={i18n.t("wishlist.letterPlaceholder")}
          aria-label={i18n.t("wishlist.letter")}
          maxLength={600}
         
        />
      </div>
      <p className="muted form-note">{i18n.t("wishlist.letterHint")}</p>
      {save.error && <Notice>{errorText(i18n, save.error)}</Notice>}
      <Button type="submit" busy={save.isPending}>
        {i18n.t("wishlist.letterSave")}
      </Button>
    </form>
  );
}

const HINT_TEXT: Record<Hint, { label: MessageKey; placeholder: MessageKey }> = {
  sizes: { label: "wishlist.sizes", placeholder: "wishlist.sizesPlaceholder" },
  dontGive: { label: "wishlist.dontGive", placeholder: "wishlist.dontGivePlaceholder" },
};

function HintForm({ field, value, onDone }: FormProps & { field: Hint; value: string | null }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const save = usePreferences(view.id);
  const [text, setText] = useState(value ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ [field]: text.trim() || null }, { onSuccess: () => onDone({ title: i18n.t("wishlist.hintsSaved") }) });
  };

  return (
    <form className="stack-v" onSubmit={submit}>
      <Field
        className="field--bare"
        label={i18n.t(HINT_TEXT[field].label)}
        placeholder={i18n.t(HINT_TEXT[field].placeholder)}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={field === "sizes" ? 200 : 500}
        suggestions={i18n.t(field === "sizes" ? "suggest.sizes" : "suggest.dontGive").split("|").map((item) => ({ label: item, value: item, active: hasInList(text, item) }))}
        onPick={(item) => setText(toggleInList(text, item))}
      />
      {save.error && <Notice>{errorText(i18n, save.error)}</Notice>}
      <Button type="submit" busy={save.isPending}>
        {i18n.t("common.save")}
      </Button>
    </form>
  );
}

function LetterCard({ value, onOpen }: { value: string | null; onOpen(): void }) {
  const { i18n } = useI18n();
  return (
    <button type="button" className={`letter letter--card ${value ? "" : "letter--empty"}`} onClick={onOpen}>
      <span className="letter__text">{value ?? i18n.t("wishlist.letterEmpty")}</span>
      <span className="letter__action">
        {!value && <Icon name="plus" size={18} />}
        {i18n.t(value ? "common.edit" : "wishlist.letterWrite")}
      </span>
    </button>
  );
}

function HintRow({ label, value, onOpen }: { label: string; value: string | null; onOpen(): void }) {
  const { i18n } = useI18n();
  return (
    <button type="button" className="line line--button" onClick={onOpen}>
      <span className="line__main">
        <span className="line__title">{label}</span>
        <span className={`line__meta block ${value ? "" : "wish__unset"}`}>{value ?? i18n.t("wishlist.notSet")}</span>
      </span>
      <Icon name="chevronRight" className="line__end" />
    </button>
  );
}

export function WishlistTab() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const { data } = useWishlist(view.id);
  const [sheet, setSheet] = useState<Sheet>(null);
  const { toast, show, hide } = useToast();
  const items = data?.items ?? [];

  const close = () => setSheet(null);
  const done = (message: ToastMessage) => {
    close();
    show(message);
  };

  return (
    <TabScreen theme="cocoa" className="wish">
      <GroupHeader />
      <img className="wish__gift" src="/img/gift.png" alt="" />
      <h1 className="pad title-xl wish__title">{i18n.t("wishlist.title")}</h1>
      <p className="pad muted wish__sub">{i18n.t("wishlist.sub")}</p>
      {data && (
        <Drift>
          <div className="pad wish__body">
            <section>
              <h2 className="drift-h">{i18n.t("wishlist.letter")}</h2>
              <LetterCard value={data.letter} onOpen={() => setSheet({ kind: "letter" })} />
            </section>
            <section>
              <h2 className="drift-h grp__h--row">
                <span>{i18n.t("wishlist.gifts")}</span>
                {items.length > 0 && <span className="grp__count tabular">{items.length}</span>}
              </h2>
              {items.length > 0 && !view.myWishlistReady && (
                <p className="wish__budget">{i18n.t("wishlist.budgetNeeded", { budget: i18n.money(view.details.budget) })}</p>
              )}
              {items.length === 0 ? (
                <p className="muted wish__empty">{i18n.t("wishlist.empty")}</p>
              ) : (
                <div className="gifts">
                  {items.map((item) => (
                    <GiftCard key={item.id} item={item} onEdit={() => setSheet({ kind: "gift", draft: toDraft(item) })} />
                  ))}
                </div>
              )}
              <Button variant={items.length ? "soft" : "primary"} icon="plus" className="wish__add-gift" onClick={() => setSheet({ kind: "gift", draft: emptyDraft })}>
                {i18n.t("wishlist.addGift")}
              </Button>
            </section>
            <section>
              <h2 className="drift-h">{i18n.t("wishlist.hints")}</h2>
              <div className="ios-list">
                {(["sizes", "dontGive"] as const).map((field) => (
                  <HintRow key={field} label={i18n.t(HINT_TEXT[field].label)} value={data[field]} onOpen={() => setSheet({ kind: "hint", field })} />
                ))}
              </div>
            </section>
          </div>
          <BottomSheet open={sheet?.kind === "gift"} title={i18n.t(sheet?.kind === "gift" && sheet.draft.id ? "wishlist.giftEdit" : "wishlist.giftNew")} onClose={close}>
            {sheet?.kind === "gift" && <GiftForm key={sheet.draft.id ?? "new"} draft={sheet.draft} onDone={done} />}
          </BottomSheet>
          <BottomSheet open={sheet?.kind === "letter"} title={i18n.t("wishlist.letter")} onClose={close}>
            <LetterForm value={data.letter} onDone={done} />
          </BottomSheet>
          <BottomSheet open={sheet?.kind === "hint"} title={sheet?.kind === "hint" ? i18n.t(HINT_TEXT[sheet.field].label) : ""} onClose={close}>
            {sheet?.kind === "hint" && <HintForm key={sheet.field} field={sheet.field} value={data[sheet.field]} onDone={done} />}
          </BottomSheet>
        </Drift>
      )}
      <Toast toast={toast} onClose={hide} />
    </TabScreen>
  );
}
