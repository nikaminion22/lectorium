import { describe, expect, it } from "vitest";

import { findNavigation, searchMaterials } from "./search";

describe("searchMaterials", () => {
  it("на вопрос о темновой фазе первым отдаёт нужный раздел, а не «Самопроверку»", () => {
    const hits = searchMaterials("Что происходит в темновой фазе?");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]!.title).toContain("Темновая фаза");
  });

  it("склеивает русские окончания: «фазе» находит «фаза»", () => {
    const hits = searchMaterials("световая фазе");
    expect(hits.some((hit) => hit.title.includes("Световая фаза"))).toBe(true);
  });

  it("даёт ссылку на якорь раздела конспекта", () => {
    const hit = searchMaterials("цикл Кальвина")[0];
    expect(hit?.href).toMatch(/\/topics\/topic-photosynthesis\?tab=note#/);
  });

  it("находит лекции общей библиотеки по предмету", () => {
    const hits = searchMaterials("лекции по экономике");
    expect(hits.some((hit) => hit.title.includes("экономике"))).toBe(true);
  });

  it("отсекает совпадение по одному случайному слову", () => {
    expect(searchMaterials("расписание автобусов до общежития")).toHaveLength(0);
  });

  it("на пустой запрос ничего не возвращает", () => {
    expect(searchMaterials("   ")).toHaveLength(0);
  });
});

describe("findNavigation", () => {
  it("подсказывает загрузку по слову «загрузить»", () => {
    const links = findNavigation("Где загрузить лекцию?");
    expect(links.map((link) => link.label)).toContain("Добавить источник");
  });

  it("ведёт в библиотеку по слову «папку»", () => {
    const links = findNavigation("Как создать свою папку?");
    expect(links.map((link) => link.label)).toContain("Библиотека");
  });

  it("не подсовывает «Темы» на вопрос про темновую фазу", () => {
    const links = findNavigation("Что происходит в темновой фазе?");
    expect(links.map((link) => link.label)).not.toContain("Темы");
  });

  it("не срабатывает на предметный вопрос без навигационных слов", () => {
    expect(findNavigation("Какова роль фермента рубиско?")).toHaveLength(0);
  });

  it("отдаёт не больше двух подсказок", () => {
    const links = findNavigation("Где найти конспекты, тесты, библиотеку и настройки?");
    expect(links.length).toBeLessThanOrEqual(2);
  });
});
