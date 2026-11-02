import { expect, test, type Page } from "@playwright/test";

// Isolated fake input: never accesses the user's actual microphone.
test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  permissions: ["microphone"],
});

interface TutorMediaMock {
  requests: number;
  starts: number;
  trackStops: number;
  revoked: string[];
  failure: "constructor" | "start" | null;
  empty: boolean;
  resolve: () => void;
  end: () => void;
  fail: () => void;
}

declare global {
  interface Window {
    tutorMedia: TutorMediaMock;
    tutorSpeech: {
      spoken: { text: string; local: boolean; lang: string }[];
      cancels: number;
      fail: boolean;
      setLocal: (available: boolean) => void;
    };
  }
}

async function mockMedia(page: Page, pending = false) {
  await page.addInitScript((waitForPermission) => {
    const media: TutorMediaMock = {
      requests: 0, starts: 0, trackStops: 0, revoked: [], failure: null, empty: false,
      resolve: () => {}, end: () => {}, fail: () => {},
    };
    window.tutorMedia = media;
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = (url) => { media.revoked.push(url); revoke(url); };
    class Track extends EventTarget {
      readyState = "live";
      stop() { this.readyState = "ended"; media.trackStops++; }
    }
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      getUserMedia: () => {
        media.requests++;
        const track = new Track();
        const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
        media.end = () => { track.readyState = "ended"; track.dispatchEvent(new Event("ended")); };
        return new Promise((resolve) => {
          media.resolve = () => resolve(stream);
          if (!waitForPermission) media.resolve();
        });
      },
    } });
    class Recorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor() {
        if (media.failure === "constructor") throw new Error("Unsupported recorder");
        media.fail = () => this.onerror?.();
      }
      start() {
        if (media.failure === "start") throw new Error("Cannot start");
        this.state = "recording";
        media.starts++;
      }
      stop() {
        this.state = "inactive";
        setTimeout(() => {
          this.ondataavailable?.({ data: new Blob(media.empty ? [] : ["synthetic audio"]) });
          this.onstop?.();
        }, 0);
      }
    }
    Object.defineProperty(window, "MediaRecorder", { configurable: true, value: Recorder });
  }, pending);
}

async function startTutor(page: Page) {
  await page.goto("/tutor");
  await page.getByRole("button", { name: "Начать демозанятие" }).click();
}

async function goHome(page: Page) {
  await page.getByRole("navigation", { name: "Основная навигация" }).getByRole("link", { name: "Главная", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Голосовой репетитор", exact: true })).toHaveCount(0);
}

test.describe("mocked recorder lifecycle", () => {
  for (const missing of ["mediaDevices", "MediaRecorder"] as const) {
    test(`missing ${missing} leaves text fallback available`, async ({ page }) => {
      await page.addInitScript((api) => {
        Object.defineProperty(api === "mediaDevices" ? navigator : window, api, { configurable: true, value: undefined });
      }, missing);
      await startTutor(page);
      await page.getByRole("button", { name: "Записать ответ", exact: true }).click();
      await expect(page.getByRole("main").getByRole("alert")).toContainText("Запись недоступна");
      await page.getByLabel("Ответ текстом или заметки").fill("Ответ без устройства");
      await page.getByRole("button", { name: "Показать опорные пункты" }).click();
      await expect(page.getByRole("heading", { name: "Самопроверка по материалам" })).toBeVisible();
    });
  }

  for (const failure of ["constructor", "start"] as const) {
    test(`${failure} failure releases the device and allows retry`, async ({ page }) => {
      await mockMedia(page);
      await startTutor(page);
      await page.getByLabel("Ответ текстом или заметки").fill("Не терять заметки");
      await page.evaluate((reason) => { window.tutorMedia.failure = reason; }, failure);
      await page.getByRole("button", { name: "Записать ответ", exact: true }).click();
      await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось записать звук");
      expect(await page.evaluate(() => window.tutorMedia.trackStops)).toBeGreaterThan(0);
      await expect(page.getByLabel("Ответ текстом или заметки")).toHaveValue("Не терять заметки");
      await expect(page.getByRole("button", { name: "Показать опорные пункты" })).toBeEnabled();
      await page.evaluate(() => { window.tutorMedia.failure = null; });
      await page.getByRole("button", { name: "Записать ответ", exact: true }).click();
      await expect(page.getByRole("button", { name: "Остановить запись" })).toBeVisible();
      await page.getByRole("button", { name: "Остановить запись" }).click();
      await expect(page.getByLabel("Прослушать свой ответ")).toHaveAttribute("src", /^blob:/);
    });
  }

  test("pending permissions lock duplicate requests and a late stream is released after navigation", async ({ page }) => {
    await mockMedia(page, true);
    await startTutor(page);
    expect(await page.evaluate(() => window.tutorMedia.requests)).toBe(0);
    await page.getByRole("button", { name: "Записать ответ", exact: true }).evaluate((element) => {
      element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await expect(page.getByText("Ожидаем разрешение на микрофон…", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ожидаем микрофон…" })).toBeDisabled();
    await page.getByLabel("Ответ текстом или заметки").fill("Текст пока ждём");
    await expect(page.getByRole("button", { name: "Показать опорные пункты" })).toBeDisabled();
    expect(await page.evaluate(() => window.tutorMedia.requests)).toBe(1);
    await goHome(page);
    await page.evaluate(() => window.tutorMedia.resolve());
    await expect.poll(() => page.evaluate(() => window.tutorMedia.trackStops)).toBe(1);
    expect(await page.evaluate(() => window.tutorMedia.starts)).toBe(0);
  });

  test("navigating during recording stops the microphone", async ({ page }) => {
    await mockMedia(page);
    await startTutor(page);
    await page.getByRole("button", { name: "Записать ответ", exact: true }).click();
    await expect(page.getByRole("button", { name: "Остановить запись" })).toBeVisible();
    await goHome(page);
    await expect.poll(() => page.evaluate(() => window.tutorMedia.trackStops)).toBeGreaterThan(0);
  });

  for (const failure of ["end", "fail"] as const) {
    test(`track/recorder ${failure} unlocks text and recording`, async ({ page }) => {
      await mockMedia(page);
      await startTutor(page);
      await page.getByRole("button", { name: "Записать ответ", exact: true }).click();
      await expect(page.getByRole("button", { name: "Остановить запись" })).toBeVisible();
      await page.evaluate((event) => window.tutorMedia[event](), failure);
      await expect(page.getByRole("main").getByRole("alert")).toContainText(failure === "end" ? "Микрофон отключён" : "Не удалось записать звук");
      await expect(page.getByRole("button", { name: "Записать ответ", exact: true })).toBeEnabled();
      await page.getByLabel("Ответ текстом или заметки").fill("Продолжаю текстом");
      await expect(page.getByRole("button", { name: "Показать опорные пункты" })).toBeEnabled();
      expect(await page.evaluate(() => window.tutorMedia.trackStops)).toBeGreaterThan(0);
    });
  }

  test("failed re-recording preserves audio; successful replacement and navigation revoke URLs", async ({ page }) => {
    await mockMedia(page);
    await startTutor(page);
    await page.getByRole("button", { name: "Записать ответ", exact: true }).click();
    await page.getByRole("button", { name: "Остановить запись" }).click();
    const audio = page.getByLabel("Прослушать свой ответ");
    await expect(audio).toHaveAttribute("src", /^blob:/);
    const first = (await audio.getAttribute("src"))!;
    await page.evaluate(() => { window.tutorMedia.failure = "constructor"; });
    await page.getByRole("button", { name: "Перезаписать ответ" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось записать звук");
    await expect(audio).toHaveAttribute("src", first);
    expect(await page.evaluate(() => window.tutorMedia.revoked)).not.toContain(first);
    await page.evaluate(() => { window.tutorMedia.failure = null; window.tutorMedia.empty = true; });
    await page.getByRole("button", { name: "Перезаписать ответ" }).click();
    await page.getByRole("button", { name: "Остановить запись" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Запись пустая");
    await expect(audio).toHaveAttribute("src", first);
    await page.evaluate(() => { window.tutorMedia.empty = false; });
    await page.getByRole("button", { name: "Перезаписать ответ" }).click();
    await page.getByRole("button", { name: "Остановить запись" }).click();
    await expect(audio).not.toHaveAttribute("src", first);
    expect(await page.evaluate(() => window.tutorMedia.revoked)).toContain(first);
    const second = (await audio.getAttribute("src"))!;
    await goHome(page);
    await expect.poll(() => page.evaluate(() => window.tutorMedia.revoked)).toContain(second);
  });

  test("two next clicks advance only one question", async ({ page }) => {
    await startTutor(page);
    await page.getByLabel("Ответ текстом или заметки").fill("Мой ответ");
    await page.getByRole("button", { name: "Показать опорные пункты" }).click();
    await page.getByRole("button", { name: "Следующий вопрос" }).evaluate((element) => {
      element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await expect(page.getByText("Вопрос 2 из 3", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Ответ текстом или заметки")).toHaveValue("");
  });

  test("submitting blocks a simultaneous recording request and duplicate submit", async ({ page }) => {
    await mockMedia(page);
    await startTutor(page);
    await page.getByLabel("Ответ текстом или заметки").fill("Мой ответ");
    await page.evaluate(() => {
      const buttons = [...document.querySelectorAll("button")];
      const submit = buttons.find((button) => button.textContent === "Показать опорные пункты")!;
      const record = buttons.find((button) => button.textContent === "Записать ответ")!;
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      record.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      submit.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await expect(page.getByRole("heading", { name: "Самопроверка по материалам" })).toHaveCount(1);
    expect(await page.evaluate(() => window.tutorMedia.requests)).toBe(0);
    await expect(page.getByRole("button", { name: "Записать ответ", exact: true })).toBeDisabled();
  });
});

for (const missing of ["speechSynthesis", "SpeechSynthesisUtterance"] as const) {
  test(`missing ${missing} disables speech with a visible text fallback`, async ({ page }) => {
    await page.addInitScript((api) => {
      Object.defineProperty(window, api, { configurable: true, value: undefined });
    }, missing);
    await startTutor(page);
    await expect(page.getByRole("button", { name: "Озвучить вопрос" })).toBeDisabled();
    await expect(page.getByText(/Вопрос доступен текстом/)).toBeVisible();
    await page.getByLabel("Ответ текстом или заметки").fill("Текстовый ответ");
    await page.getByRole("button", { name: "Показать опорные пункты" }).click();
    await expect(page.getByRole("heading", { name: "Самопроверка по материалам" })).toBeVisible();
  });
}

test("speech uses only an available local Russian voice and handles failures", async ({ page }) => {
  await mockMedia(page);
  await page.addInitScript(() => {
    let hasLocal = false;
    const voice = (localService: boolean, lang: string) => ({ localService, lang }) as SpeechSynthesisVoice;
    class Synth extends EventTarget {
      getVoices() { return [voice(false, "ru-RU"), voice(true, "en-US"), ...(hasLocal ? [voice(true, "ru-RU")] : [])]; }
      cancel() { window.tutorSpeech.cancels++; }
      speak(utterance: SpeechSynthesisUtterance) {
        if (window.tutorSpeech.fail) throw new Error("Local speech failed");
        window.tutorSpeech.spoken.push({ text: utterance.text, local: !!utterance.voice?.localService, lang: utterance.lang });
      }
    }
    class Utterance { constructor(public text: string) {} }
    const synth = new Synth();
    window.tutorSpeech = {
      spoken: [], cancels: 0, fail: false,
      setLocal: (available) => { hasLocal = available; synth.dispatchEvent(new Event("voiceschanged")); },
    };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synth });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: Utterance });
  });
  await startTutor(page);
  const speak = page.getByRole("button", { name: "Озвучить вопрос" });
  await expect(speak).toBeDisabled();
  await expect(page.getByText(/Локальный русский голос на устройстве не найден/)).toBeVisible();
  await page.evaluate(() => window.tutorSpeech.setLocal(true));
  await expect(speak).toBeEnabled();
  await speak.click();
  expect(await page.evaluate(() => window.tutorSpeech.spoken)).toEqual([
    { text: await page.getByRole("heading", { level: 2 }).textContent(), local: true, lang: "ru-RU" },
  ]);
  await page.evaluate(() => { window.tutorSpeech.fail = true; });
  await speak.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Не удалось озвучить вопрос");
  const beforeRecording = await page.evaluate(() => window.tutorSpeech.cancels);
  await page.getByRole("button", { name: "Записать ответ", exact: true }).click();
  await expect(speak).toBeDisabled();
  expect(await page.evaluate(() => window.tutorSpeech.cancels)).toBeGreaterThan(beforeRecording);
  await page.getByRole("button", { name: "Остановить запись" }).click();
  await page.evaluate(() => window.tutorSpeech.setLocal(false));
  await expect(speak).toBeDisabled();
  const beforeNavigation = await page.evaluate(() => window.tutorSpeech.cancels);
  await goHome(page);
  expect(await page.evaluate(() => window.tutorSpeech.cancels)).toBeGreaterThan(beforeNavigation);
});

test("voice tutor is an honest text-driven local demo", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (!new URL(request.url()).hostname.match(/^(localhost|127\.0\.0\.1)$/)) external.push(request.url());
  });
  await page.goto("/tutor");
  await expect(page.getByRole("heading", { name:"Голосовой репетитор", exact:true })).toBeVisible();
  await expect(page.getByText("Деморежим без ИИ.", { exact:true })).toBeVisible();
  await page.getByLabel("Как меня готовить").fill("Проси объяснять своими словами");
  await page.getByRole("button", { name:"Начать демозанятие" }).click();
  const submit = page.getByRole("button", { name:"Показать опорные пункты" });
  await expect(submit).toBeDisabled();
  for (let i = 0; i < 3; i++) {
    await expect(page.getByText(`Вопрос ${i + 1} из 3`, { exact:true })).toBeVisible();
    await page.getByLabel("Ответ текстом или заметки").fill("Мой ответ по материалу");
    await submit.click();
    await expect(page.getByRole("heading", { name:"Самопроверка по материалам" })).toBeVisible();
    await expect(page.getByText(/а не оценка вашего ответа/)).toBeVisible();
    await expect(page.getByRole("link", { name:"Открыть опорный раздел" })).toHaveAttribute("href", /\?tab=note#/);
    await page.getByRole("button", { name:i === 2 ? "Завершить демозанятие" : "Следующий вопрос" }).click();
  }
  await expect(page.getByRole("heading", { name:"Демозанятие завершено" })).toBeVisible();
  await expect(page.getByText(/Балл не выставлялся/)).toBeVisible();
  expect(external).toEqual([]);
  await page.reload();
  await expect(page.getByLabel("Как меня готовить")).toHaveValue("");
});

test("supporting section opens the actual note from mobile tutor feedback", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startTutor(page);
  await page.getByLabel("Ответ текстом или заметки").fill("Мой ответ");
  await page.getByRole("button", { name: "Показать опорные пункты" }).click();
  const [note] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("link", { name: "Открыть опорный раздел" }).click(),
  ]);
  await expect(note).toHaveURL(/\/topics\/topic-photosynthesis\?tab=note#kratko$/);
  await expect(note.getByRole("heading", { name: "Фотосинтез", level: 1 })).toBeVisible();
  await expect(note.locator("#kratko")).toBeInViewport();
  await expect(page.getByText("Вопрос 1 из 3", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Ответ текстом или заметки")).toHaveValue("Мой ответ");
  await note.close();
});

test("denied microphone keeps text fallback usable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value:async () => { throw new DOMException("Denied", "NotAllowedError"); } });
  });
  await page.goto("/tutor");
  await page.getByRole("button", { name:"Начать демозанятие" }).click();
  await page.getByRole("button", { name:"Записать ответ", exact:true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Доступ к микрофону не получен");
  await page.getByLabel("Ответ текстом или заметки").fill("Продолжаю без микрофона");
  await page.getByRole("button", { name:"Показать опорные пункты" }).click();
  await expect(page.getByRole("heading", { name:"Самопроверка по материалам" })).toBeVisible();
});

test.describe("synthetic microphone, no real device", () => {
  test("recording can be stopped and is released before the next question", async ({ page }) => {
    await page.goto("/tutor");
    await page.getByRole("button", { name:"Начать демозанятие" }).click();
    await page.getByRole("button", { name:"Записать ответ", exact:true }).click();
    await expect(page.getByText(/Идёт запись: [1-9]/)).toBeVisible();
    await page.getByRole("button", { name:"Остановить запись" }).click();
    await expect(page.getByLabel("Прослушать свой ответ")).toHaveAttribute("src", /^blob:/);
    await page.getByRole("button", { name:"Показать опорные пункты" }).click();
    await page.getByRole("button", { name:"Следующий вопрос" }).click();
    await expect(page.getByLabel("Прослушать свой ответ")).toHaveCount(0);
    await expect(page.getByText("Микрофон выключен", { exact:true })).toBeVisible();
  });
});
