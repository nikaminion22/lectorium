import { describe, expect, it } from "vitest";

import { createRng, shuffle } from "./random";

describe("createRng", () => {
  it("выдаёт одинаковую последовательность для одного seed", () => {
    const take = (seed: string) => {
      const rng = createRng(seed);
      return [rng(), rng(), rng(), rng(), rng()];
    };

    expect(take("seed-42")).toEqual(take("seed-42"));
  });

  it("выдаёт разные последовательности для разных seed", () => {
    const first = createRng("a");
    const second = createRng("b");
    expect([first(), first(), first()]).not.toEqual([second(), second(), second()]);
  });

  it("держится в диапазоне [0, 1)", () => {
    const rng = createRng("range");
    for (let i = 0; i < 200; i += 1) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("shuffle", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it("на одном seed даёт один и тот же порядок", () => {
    expect(shuffle(items, createRng("quiz-1"))).toEqual(shuffle(items, createRng("quiz-1")));
  });

  it("не теряет и не дублирует элементы", () => {
    const result = shuffle(items, createRng("quiz-2"));
    expect([...result].sort((a, b) => a - b)).toEqual(items);
  });

  it("не мутирует исходный массив", () => {
    const source = [...items];
    shuffle(source, createRng("quiz-3"));
    expect(source).toEqual(items);
  });

  it("на разных seed обычно даёт разный порядок", () => {
    expect(shuffle(items, createRng("seed-x"))).not.toEqual(shuffle(items, createRng("seed-y")));
  });
});
