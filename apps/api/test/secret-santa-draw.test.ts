import { describe, expect, it } from "vitest";
import { DrawError } from "../src/draw/draw-error.js";
import { SeededRandom } from "../src/draw/random-source.js";
import { SecretSantaDraw, type Assignment, type Exclusion } from "../src/draw/secret-santa-draw.js";

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

const drawWith = (seed: number) => new SecretSantaDraw(new SeededRandom(seed));

const expectValid = (ids: readonly string[], result: readonly Assignment[], exclusions: readonly Exclusion[] = []) => {
  expect(result).toHaveLength(ids.length);
  expect(new Set(result.map((r) => r.giver))).toEqual(new Set(ids));
  expect(new Set(result.map((r) => r.receiver))).toEqual(new Set(ids));
  for (const { giver, receiver } of result) {
    expect(receiver).not.toBe(giver);
    for (const { a, b } of exclusions) {
      expect([giver, receiver].sort()).not.toEqual([a, b].sort());
    }
  }
};

const catchDraw = (fn: () => unknown): DrawError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof DrawError) return error;
    throw error;
  }
  throw new Error("expected DrawError");
};

const feasible = (ids: readonly string[], exclusions: readonly Exclusion[]): boolean => {
  const banned = new Set(exclusions.flatMap(({ a, b }) => [`${a}|${b}`, `${b}|${a}`]));
  const used = new Set<string>();
  const place = (index: number): boolean => {
    if (index === ids.length) return true;
    const giver = ids[index] as string;
    for (const receiver of ids) {
      if (receiver === giver || used.has(receiver) || banned.has(`${giver}|${receiver}`)) continue;
      used.add(receiver);
      if (place(index + 1)) return true;
      used.delete(receiver);
    }
    return false;
  };
  return place(0);
};

describe("SecretSantaDraw", () => {
  it("gives everyone exactly one receiver and nobody draws themselves", () => {
    for (let n = 3; n <= 12; n++) {
      for (let seed = 1; seed <= 25; seed++) {
        const ids = people(n);
        expectValid(ids, drawWith(seed).run(ids));
      }
    }
  });

  it("respects exclusions in both directions", () => {
    const ids = people(6);
    const exclusions = [
      { a: "p1", b: "p2" },
      { a: "p3", b: "p4" },
      { a: "p5", b: "p6" },
    ];
    for (let seed = 1; seed <= 200; seed++) {
      expectValid(ids, drawWith(seed).run(ids, exclusions), exclusions);
    }
  });

  it("produces different pairs on different runs", () => {
    const ids = people(6);
    const outcomes = new Set(
      Array.from({ length: 30 }, (_, seed) =>
        drawWith(seed + 1)
          .run(ids)
          .map((r) => `${r.giver}>${r.receiver}`)
          .sort()
          .join(","),
      ),
    );
    expect(outcomes.size).toBeGreaterThan(5);
  });

  it("works with the default crypto random source", () => {
    const ids = people(8);
    expectValid(ids, new SecretSantaDraw().run(ids));
  });

  it("ignores duplicate participants", () => {
    const result = drawWith(7).run(["a", "b", "c", "a"]);
    expectValid(["a", "b", "c"], result);
  });

  it("refuses groups smaller than three", () => {
    const error = catchDraw(() => drawWith(1).run(["a", "b"]));
    expect(error.code).toBe("TOO_FEW");
  });

  it("names the person excluded with everyone", () => {
    const ids = ["a", "b", "c", "d"];
    const exclusions = [
      { a: "a", b: "b" },
      { a: "a", b: "c" },
      { a: "a", b: "d" },
    ];
    const error = catchDraw(() => drawWith(1).run(ids, exclusions));
    expect(error.code).toBe("NO_OPTIONS");
    expect(error.givers).toEqual(["a"]);
  });

  it("explains a blocked draw with the people and receivers involved", () => {
    const error = catchDraw(() => drawWith(1).run(["a", "b", "c"], [{ a: "a", b: "b" }]));
    expect(error.code).toBe("BLOCKED");
    expect([...error.givers].sort()).toEqual(["a", "b"]);
    expect(error.receivers).toEqual(["c"]);
  });

  it("agrees with brute force on random small groups", () => {
    const random = new SeededRandom(2026);
    for (let round = 0; round < 400; round++) {
      const ids = people(3 + Math.floor(random.next() * 4));
      const exclusions: Exclusion[] = [];
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          if (random.next() < 0.3) exclusions.push({ a: ids[i] as string, b: ids[j] as string });
        }
      }
      const draw = drawWith(round);
      if (feasible(ids, exclusions)) {
        expectValid(ids, draw.run(ids, exclusions), exclusions);
      } else {
        expect(() => draw.run(ids, exclusions)).toThrow(DrawError);
      }
    }
  });

  it("handles a corporate group of 300 with family exclusions", () => {
    const ids = people(300);
    const exclusions = ids.flatMap((id, i) => (i % 2 === 0 ? [{ a: id, b: ids[i + 1] as string }] : []));
    const started = performance.now();
    expectValid(ids, drawWith(3).run(ids, exclusions), exclusions);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
