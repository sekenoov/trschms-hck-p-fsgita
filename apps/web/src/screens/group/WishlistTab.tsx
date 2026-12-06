import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAddItem, usePreferences, useRemoveItem, useUpdateItem, useWishlist, type ItemInput } from "../../api/group-hooks";
import type { WishlistItem } from "../../api/types";
import { useI18n } from "../../i18n/I18nProvider";
import { errorText } from "../../lib/errors";
import { parseUrl, storeOf } from "../../lib/stores";
import { Button, Field, Notice } from "../../ui/controls";
import { Drift } from "../../ui/Drift";
import { Icon } from "../../ui/Icon";
import { useGroupView } from "./group-view";
import { GiftCard, GroupHeader, TabScreen } from "./parts";
import "./group.css";

interface Draft {
  id?: string;
  title: string;
  url: string;
  price: string;
  note: string;
}

const emptyDraft: Draft = { title: "", url: "", price: "", note: "" };

function toDraft(item: WishlistItem): Draft {
  return { id: item.id, title: item.title, url: item.url ?? "", price: item.price ? String(item.price) : "", note: item.note ?? "" };
}

function toInput(draft: Draft): ItemInput {
  const url = parseUrl(draft.url)?.toString() ?? null;
  const price = Number(draft.price.replace(/\D/g, ""));
  return { title: draft.title.trim(), url, store: storeOf(url), price: price > 0 ? price : null, note: draft.note.trim() || null };
}

function ItemEditor({ draft, onClose }: { draft: Draft; onClose(): void }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const add = useAddItem(view.id);
  const update = useUpdateItem(view.id);
  const remove = useRemoveItem(view.id);
  const [form, setForm] = useState(draft);
  const title = useRef<HTMLInputElement>(null);
  const busy = add.isPending || update.isPending || remove.isPending;
  const error = add.error ?? update.error ?? remove.error;

  useEffect(() => title.current?.focus(), []);

  const set = (key: keyof Draft) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = toInput(form);
    if (form.id) update.mutate({ itemId: form.id, ...input }, { onSuccess: onClose });
    else add.mutate(input, { onSuccess: onClose });
  };

  return (
    <form className="stack-v wish__editor" onSubmit={submit}>
      <Field ref={title} label={i18n.t("wishlist.itemTitle")} placeholder={i18n.t("wishlist.itemTitleHint")} value={form.title} onChange={set("title")} maxLength={200} required />
      <Field label={i18n.t("wishlist.url")} type="url" inputMode="url" placeholder="https://kaspi.kz/shop/p/…" value={form.url} onChange={set("url")} />
      <Field label={i18n.t("wishlist.price")} inputMode="numeric" value={form.price} onChange={set("price")} />
      <Field label={i18n.t("wishlist.note")} placeholder={i18n.t("wishlist.notePlaceholder")} value={form.note} onChange={set("note")} maxLength={500} />
      {error && <Notice>{errorText(i18n, error)}</Notice>}
      <Button type="submit" busy={busy} disabled={!form.title.trim()}>
        {i18n.t("common.save")}
      </Button>
      <div className="wish__editor-row">
        {form.id && (
          <Button type="button" variant="danger" icon="trash" onClick={() => remove.mutate(form.id!, { onSuccess: onClose })}>
            {i18n.t("common.delete")}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={onClose}>
          {i18n.t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}

function AddBar({ onDraft }: { onDraft(draft: Draft): void }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const add = useAddItem(view.id);
  const [text, setText] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    if (parseUrl(value)) onDraft({ ...emptyDraft, url: value });
    else add.mutate(toInput({ ...emptyDraft, title: value }));
    setText("");
  };

  return (
    <form className="wish__add" onSubmit={submit}>
      <Icon name="link" />
      <input
        className="wish__add-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={i18n.t("wishlist.addPlaceholder")}
        aria-label={i18n.t("wishlist.addPlaceholder")}
        maxLength={1000}
      />
      <button className="wish__add-btn" type="submit" aria-label={i18n.t("common.add")} disabled={add.isPending}>
        <Icon name="plus" />
      </button>
    </form>
  );
}

const splitTags = (value: string | null) =>
  (value ?? "")
    .split(/[,;\n]/)
    .map((tag) => tag.trim())
    .filter(Boolean);

function DontGive({ value }: { value: string | null }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const save = usePreferences(view.id);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const tags = splitTags(value);

  const commit = (next: string[]) => save.mutate({ dontGive: next.length ? next.join(", ") : null });

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const tag = text.trim();
    if (tag && !tags.includes(tag)) commit([...tags, tag]);
    setText("");
    setAdding(false);
  };

  return (
    <div className="pad tags">
      {tags.map((tag) => (
        <button key={tag} type="button" className="tag" onClick={() => commit(tags.filter((t) => t !== tag))} aria-label={i18n.t("wishlist.removeTag", { tag })}>
          <span>{tag}</span>
          <Icon name="close" size={14} />
        </button>
      ))}
      {adding ? (
        <form onSubmit={submit} className="tag tag--input">
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onBlur={() => submit()} placeholder={i18n.t("wishlist.tagPlaceholder")} maxLength={60} aria-label={i18n.t("wishlist.dontGive")} />
        </form>
      ) : (
        <button type="button" className="tag tag--add" onClick={() => setAdding(true)}>
          <Icon name="plus" size={14} />
          <span>{i18n.t("wishlist.addTag")}</span>
        </button>
      )}
    </div>
  );
}

function Sizes({ value }: { value: string | null }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const save = usePreferences(view.id);
  const [text, setText] = useState(value ?? "");
  useEffect(() => setText(value ?? ""), [value]);

  return (
    <div className="pad wish__sizes">
      <Field
        label={i18n.t("wishlist.sizes")}
        placeholder={i18n.t("wishlist.sizesPlaceholder")}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text.trim() !== (value ?? "") && save.mutate({ sizes: text.trim() || null })}
        maxLength={200}
      />
    </div>
  );
}

function Letter({ value }: { value: string | null }) {
  const { i18n } = useI18n();
  const view = useGroupView();
  const save = usePreferences(view.id);
  const [text, setText] = useState(value ?? "");
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setText(value ?? ""), [value]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  return (
    <label className="letter">
      <span className="letter__label">{i18n.t("wishlist.letter")}</span>
      <textarea
        ref={area}
        className="letter__text"
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text.trim() !== (value ?? "") && save.mutate({ letter: text.trim() || null })}
        placeholder={i18n.t("wishlist.letterPlaceholder")}
        maxLength={600}
      />
    </label>
  );
}

export function WishlistTab() {
  const { i18n } = useI18n();
  const view = useGroupView();
  const { data } = useWishlist(view.id);
  const [draft, setDraft] = useState<Draft | null>(null);

  return (
    <TabScreen theme="cocoa" className="wish">
      <GroupHeader />
      <img className="wish__gift" src="/img/gift.png" alt="" />
      <h1 className="pad title-xl wish__title">{i18n.t("wishlist.title")}</h1>
      <p className="pad muted wish__sub">{i18n.t("wishlist.sub")}</p>
      <Drift>
        <div className="pad">
          {data && <Letter value={data.letter} />}
          <h2 className="drift-h">{i18n.t("wishlist.gifts")}</h2>
        </div>
        <AddBar onDraft={setDraft} />
        <div className="pad gifts">
          {draft && !draft.id && <ItemEditor key="new" draft={draft} onClose={() => setDraft(null)} />}
          {data?.items.length === 0 && !draft && <p className="muted wish__empty">{i18n.t("wishlist.empty")}</p>}
          {data?.items.map((item) =>
            draft?.id === item.id ? (
              <ItemEditor key={item.id} draft={draft} onClose={() => setDraft(null)} />
            ) : (
              <GiftCard key={item.id} item={item} onEdit={() => setDraft(toDraft(item))} />
            ),
          )}
        </div>
        <h2 className="pad drift-h">{i18n.t("wishlist.dontGive")}</h2>
        {data && <DontGive value={data.dontGive} />}
        {data && <Sizes value={data.sizes} />}
      </Drift>
    </TabScreen>
  );
}
