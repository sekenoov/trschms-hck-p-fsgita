import { storeOf } from "../lib/stores";
import { Icon, type IconName } from "./Icon";

export function StoreIcon({ url }: { url: string | null }) {
  const store = storeOf(url);
  if (store) return <span className="fav" style={{ backgroundImage: `url(/img/stores/${store}.png)` }} aria-hidden="true" />;
  return <GlyphIcon icon={url ? "link" : "gift"} />;
}

export function GlyphIcon({ icon, text }: { icon?: IconName; text?: string }) {
  return (
    <span className="fav fav--glyph" aria-hidden="true">
      {icon ? <Icon name={icon} size={18} /> : text}
    </span>
  );
}
