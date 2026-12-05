import { DrawError } from "./draw-error.js";
import { CryptoRandom, type RandomSource } from "./random-source.js";

export interface Exclusion {
  readonly a: string;
  readonly b: string;
}

export interface Assignment {
  readonly giver: string;
  readonly receiver: string;
}

type Options = ReadonlyMap<string, readonly string[]>;

class Matching {
  readonly receiverOf = new Map<string, string>();
  readonly giverOf = new Map<string, string>();

  link(giver: string, receiver: string): void {
    this.receiverOf.set(giver, receiver);
    this.giverOf.set(receiver, giver);
  }
}

export class SecretSantaDraw {
  static readonly MIN_PARTICIPANTS = 3;

  constructor(private readonly random: RandomSource = new CryptoRandom()) {}

  run(participants: readonly string[], exclusions: readonly Exclusion[] = []): Assignment[] {
    const ids = [...new Set(participants)];
    if (ids.length < SecretSantaDraw.MIN_PARTICIPANTS) {
      throw DrawError.tooFew(ids.length, SecretSantaDraw.MIN_PARTICIPANTS);
    }

    const options = this.buildOptions(ids, exclusions);
    const stranded = ids.filter((id) => options.get(id)?.length === 0);
    if (stranded.length > 0) {
      throw DrawError.noOptions(stranded);
    }

    const matching = new Matching();
    for (const giver of this.random.shuffle(ids)) {
      if (!this.augment(giver, options, matching, new Set())) {
        throw this.blockedBy(giver, options, matching);
      }
    }

    return ids.map((giver) => ({ giver, receiver: matching.receiverOf.get(giver) as string }));
  }

  private buildOptions(ids: readonly string[], exclusions: readonly Exclusion[]): Options {
    const banned = new Set(exclusions.flatMap(({ a, b }) => [`${a}\u0000${b}`, `${b}\u0000${a}`]));
    return new Map(
      ids.map((giver) => [
        giver,
        ids.filter((receiver) => receiver !== giver && !banned.has(`${giver}\u0000${receiver}`)),
      ]),
    );
  }

  private augment(giver: string, options: Options, matching: Matching, visited: Set<string>): boolean {
    for (const receiver of this.random.shuffle(options.get(giver) ?? [])) {
      if (visited.has(receiver)) continue;
      visited.add(receiver);
      const current = matching.giverOf.get(receiver);
      if (current === undefined || this.augment(current, options, matching, visited)) {
        matching.link(giver, receiver);
        return true;
      }
    }
    return false;
  }

  private blockedBy(start: string, options: Options, matching: Matching): DrawError {
    const givers = new Set([start]);
    const receivers = new Set<string>();
    const queue = [start];
    while (queue.length > 0) {
      const giver = queue.shift() as string;
      for (const receiver of options.get(giver) ?? []) {
        if (receivers.has(receiver)) continue;
        receivers.add(receiver);
        const next = matching.giverOf.get(receiver);
        if (next !== undefined && !givers.has(next)) {
          givers.add(next);
          queue.push(next);
        }
      }
    }
    return DrawError.blocked([...givers], [...receivers]);
  }
}
