export const PEOPLE = {
  irbis: { bg: "#2f563e", light: false },
  bear: { bg: "#90131f", light: false },
  penguin: { bg: "#173692", light: false },
  deer: { bg: "#fabe41", light: true },
  fox: { bg: "#c3dbe7", light: true },
  owl: { bg: "#6d4133", light: false },
  snowman: { bg: "#1b3925", light: false },
  bunny: { bg: "#c34750", light: false },
} as const;

export type PersonAvatar = keyof typeof PEOPLE;

export const PEOPLE_KEYS = Object.keys(PEOPLE) as PersonAvatar[];

function hash(value: string): number {
  let h = 0;
  for (const ch of value) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function personAvatar(id: string, avatar?: string | null): PersonAvatar {
  return avatar && avatar in PEOPLE ? (avatar as PersonAvatar) : PEOPLE_KEYS[hash(id) % PEOPLE_KEYS.length]!;
}

export const personImage = (key: PersonAvatar) => `/img/people/${key}.jpg`;

export interface Person {
  id: string;
  name: string;
  avatar?: string | null;
}

export function Avatar({ person, size = 40 }: { person: Person; size?: number }) {
  const key = personAvatar(person.id, person.avatar);
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: `${PEOPLE[key].bg} center/cover url(${personImage(key)})` }}
      aria-hidden="true"
    />
  );
}

export function AvatarStack({ people, max = 4, size = 28 }: { people: Person[]; max?: number; size?: number }) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="stack">
      {shown.map((p) => (
        <Avatar key={p.id} person={p} size={size} />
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

export function SantaAvatar({ value, size = 40 }: { value: string; size?: number | string }) {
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
