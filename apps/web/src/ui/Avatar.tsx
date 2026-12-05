const PALETTE = [
  ["#a3202b", "#f0eee9"],
  ["#2f5a44", "#f0eee9"],
  ["#f2c14e", "#2a1d02"],
  ["#f0eee9", "#1f3a2b"],
  ["#21409a", "#f0eee9"],
] as const;

function hash(value: string): number {
  let h = 0;
  for (const ch of value) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

interface AvatarProps {
  id: string;
  name: string;
  size?: number;
  image?: string | null;
}

export function Avatar({ id, name, size = 40, image }: AvatarProps) {
  const [bg, fg] = PALETTE[hash(id) % PALETTE.length]!;
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: image ? `center/cover url(${image})` : bg, color: fg, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {image ? null : initials(name)}
    </span>
  );
}

export function AvatarStack({ people, max = 4, size = 28 }: { people: { id: string; name: string }[]; max?: number; size?: number }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="stack">
      {shown.map((p) => (
        <Avatar key={p.id} id={p.id} name={p.name} size={size} />
      ))}
      {rest > 0 && (
        <span className="avatar avatar--more" style={{ width: size, height: size, fontSize: size * 0.36 }}>
          +{rest}
        </span>
      )}
    </span>
  );
}

export const SANTA_IMAGES: Record<string, string> = {
  moroz: "/img/santa/moroz.jpg",
  hood: "/img/santa/hood.jpg",
  mitten: "/img/santa/mitten.jpg",
  bauble: "/img/bauble.png",
  hat: "/img/hat.png",
  house: "/img/house.png",
};

export function SantaAvatar({ value, size = 40 }: { value: string; size?: number }) {
  const src = SANTA_IMAGES[value] ?? SANTA_IMAGES.moroz;
  const photo = src?.endsWith(".jpg");
  return (
    <span
      className="avatar avatar--santa"
      style={{ width: size, height: size, background: photo ? `center/cover url(${src})` : `#2a3d31 center/78% no-repeat url(${src})` }}
      aria-hidden="true"
    />
  );
}
