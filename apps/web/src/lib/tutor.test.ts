import { afterEach, describe, expect, it, vi } from "vitest";
import { createTutorRecorder, demoTutorProvider, findLocalTutorVoice, TUTOR_QUESTIONS } from "./tutor";

describe("деморепетитор", () => {
  it("честно возвращает опорный материал без оценки ответа", async () => {
    const result = await demoTutorProvider.respond({ questionId:TUTOR_QUESTIONS[0].id, answer:"Мой ответ", instructions:"Задавай уточнения", hasLocalRecording:false });
    expect(result.mode).toBe("demo");
    expect(result.text).toContain("не оценка");
    expect(result.followUp).toBeTruthy();
    expect(result.sourceHref).toContain("?tab=note#");
    expect(result).not.toHaveProperty("score");
  });
  it("не выдаёт анализ аудио за работающий ИИ", async () => {
    const result = await demoTutorProvider.respond({ questionId:TUTOR_QUESTIONS[1].id, answer:"", instructions:"", hasLocalRecording:true });
    expect(result.text).toContain("запись не анализировалась");
  });
  it("отклоняет пустой ответ и неизвестный вопрос", async () => {
    await expect(demoTutorProvider.respond({questionId:TUTOR_QUESTIONS[0].id,answer:"  ",instructions:"",hasLocalRecording:false})).rejects.toThrow();
    await expect(demoTutorProvider.respond({questionId:"unknown",answer:"text",instructions:"",hasLocalRecording:false})).rejects.toThrow();
  });
});

class FakeTrack extends EventTarget {
  readyState: MediaStreamTrackState = "live";
  stop = vi.fn(() => { this.readyState = "ended"; });
  end() {
    this.readyState = "ended";
    this.dispatchEvent(new Event("ended"));
  }
}

class FakeRecorder {
  static instances: FakeRecorder[] = [];
  static failure: "constructor" | "start" | "stop" | null = null;
  state: RecordingState = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    if (FakeRecorder.failure === "constructor") throw new Error("constructor failed");
    FakeRecorder.instances.push(this);
  }
  start = vi.fn(() => {
    if (FakeRecorder.failure === "start") throw new Error("start failed");
    this.state = "recording";
  });
  stop = vi.fn(() => {
    if (FakeRecorder.failure === "stop") throw new Error("stop failed");
    this.state = "inactive";
  });
  finish(data = "synthetic audio") {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob([data]) });
    this.onstop?.();
  }
}

const captures: ReturnType<typeof createTutorRecorder>[] = [];

function setupRecorder() {
  const track = new FakeTrack();
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
  const getUserMedia = vi.fn(async () => stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  const events = { onStateChange: vi.fn(), onRecording: vi.fn(), onError: vi.fn() };
  const capture = createTutorRecorder(events);
  captures.push(capture);
  return { capture, events, track, stream, getUserMedia };
}

afterEach(() => {
  captures.splice(0).forEach((capture) => capture.dispose());
  FakeRecorder.instances = [];
  FakeRecorder.failure = null;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("локальная запись без реального микрофона", () => {
  it("не запрашивает доступ до действия и блокирует повторное начало и остановку", async () => {
    const { capture, events, getUserMedia, track } = setupRecorder();
    expect(getUserMedia).not.toHaveBeenCalled();
    const pending = capture.start();
    await capture.start();
    await pending;
    expect(getUserMedia).toHaveBeenCalledExactlyOnceWith({ audio: true });
    expect(events.onStateChange.mock.calls.flat()).toEqual(["requesting", "recording"]);
    const recorder = FakeRecorder.instances[0]!;
    capture.stop();
    capture.stop();
    await capture.start();
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalled();
    expect(capture.busy).toBe(true);
    recorder.finish();
    expect(capture.busy).toBe(false);
    expect(events.onRecording).toHaveBeenCalledTimes(1);
    expect(await events.onRecording.mock.calls[0]![0].text()).toBe("synthetic audio");
    expect(events.onStateChange).toHaveBeenLastCalledWith("idle");
  });

  it.each(["mediaDevices", "getUserMedia", "MediaRecorder"])("объясняет отсутствие %s без запроса разрешений", async (missing) => {
    const { capture, getUserMedia, events } = setupRecorder();
    if (missing === "MediaRecorder") vi.stubGlobal("MediaRecorder", undefined);
    else vi.stubGlobal("navigator", missing === "mediaDevices" ? {} : { mediaDevices: {} });
    await capture.start();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(events.onError).toHaveBeenCalledWith(expect.stringContaining("Запись недоступна"));
    expect(capture.busy).toBe(false);
  });

  it("разрешает повтор после отказа в доступе", async () => {
    const { capture, events, getUserMedia } = setupRecorder();
    getUserMedia.mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"));
    await capture.start();
    expect(events.onError).toHaveBeenCalledWith(expect.stringContaining("Доступ к микрофону не получен"));
    expect(capture.busy).toBe(false);
    await capture.start();
    expect(events.onStateChange).toHaveBeenLastCalledWith("recording");
  });

  it.each(["constructor", "start", "stop"] as const)("освобождает устройство при сбое %s и позволяет повторить", async (failure) => {
    const { capture, track, events } = setupRecorder();
    FakeRecorder.failure = failure;
    await capture.start();
    if (failure === "stop") capture.stop();
    expect(track.stop).toHaveBeenCalled();
    expect(events.onError).toHaveBeenLastCalledWith(expect.stringContaining("Не удалось записать звук"));
    expect(events.onRecording).not.toHaveBeenCalled();
    expect(capture.busy).toBe(false);
    FakeRecorder.failure = null;
    track.readyState = "live";
    await capture.start();
    expect(events.onStateChange).toHaveBeenLastCalledWith("recording");
  });

  it("освобождает поздно разрешённый поток после ухода без запуска записи", async () => {
    const { capture, stream, track, events, getUserMedia } = setupRecorder();
    let resolve!: (stream: MediaStream) => void;
    getUserMedia.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    const pending = capture.start();
    capture.dispose();
    const calls = events.onStateChange.mock.calls.length;
    resolve(stream);
    await pending;
    await capture.start();
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(FakeRecorder.instances).toHaveLength(0);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(events.onStateChange).toHaveBeenCalledTimes(calls);
    expect(events.onError).not.toHaveBeenCalled();
  });

  it("игнорирует поздний отказ разрешений после ухода", async () => {
    const { capture, events, getUserMedia } = setupRecorder();
    let reject!: (error: Error) => void;
    getUserMedia.mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
    const pending = capture.start();
    capture.dispose();
    reject(new Error("denied after navigation"));
    await pending;
    expect(events.onError).not.toHaveBeenCalled();
    expect(events.onStateChange.mock.calls.flat()).toEqual(["requesting"]);
  });

  it("сообщает об отключении микрофона и снимает блокировку", async () => {
    const { capture, events, track } = setupRecorder();
    await capture.start();
    track.end();
    expect(events.onError).toHaveBeenCalledWith(expect.stringContaining("Микрофон отключён"));
    expect(events.onStateChange).toHaveBeenLastCalledWith("idle");
    expect(track.stop).toHaveBeenCalled();
    expect(capture.busy).toBe(false);
    expect(FakeRecorder.instances[0]!.onstop).toBeNull();
  });

  it("не запускает запись с уже отключённым микрофоном", async () => {
    const { capture, track, events } = setupRecorder();
    track.readyState = "ended";
    await capture.start();
    expect(FakeRecorder.instances).toHaveLength(0);
    expect(events.onError).toHaveBeenCalledWith(expect.stringContaining("Микрофон отключён"));
    expect(capture.busy).toBe(false);
  });

  it("освобождает поток без аудиодорожек", async () => {
    const { capture, stream, track, events, getUserMedia } = setupRecorder();
    getUserMedia.mockResolvedValueOnce({ ...stream, getAudioTracks: () => [] });
    await capture.start();
    expect(FakeRecorder.instances).toHaveLength(0);
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(events.onError).toHaveBeenCalledWith(expect.stringContaining("Микрофон отключён"));
    expect(capture.busy).toBe(false);
  });

  it("дожидается данных уже остановившегося рекордера без повторного stop", async () => {
    const { capture, events } = setupRecorder();
    await capture.start();
    const recorder = FakeRecorder.instances[0]!;
    recorder.state = "inactive";
    capture.stop();
    expect(recorder.stop).not.toHaveBeenCalled();
    expect(capture.busy).toBe(true);
    recorder.finish();
    expect(events.onRecording).toHaveBeenCalledTimes(1);
    expect(capture.busy).toBe(false);
  });

  it("события старого рекордера после ошибки не портят повторную запись", async () => {
    const { capture, events, track } = setupRecorder();
    await capture.start();
    const old = FakeRecorder.instances[0]!;
    const lateStop = old.onstop!;
    const lateData = old.ondataavailable!;
    const lateError = old.onerror!;
    old.onerror!();
    track.readyState = "live";
    await capture.start();
    lateData({ data: new Blob(["old audio"]) });
    lateStop();
    lateError();
    expect(capture.busy).toBe(true);
    expect(events.onStateChange).toHaveBeenLastCalledWith("recording");
    expect(events.onRecording).not.toHaveBeenCalled();
    expect(events.onError).toHaveBeenCalledTimes(1);
    FakeRecorder.instances[1]!.finish("new audio");
    expect(await events.onRecording.mock.calls[0]![0].text()).toBe("new audio");
  });

  it("останавливает запись через две минуты и освобождает таймер", async () => {
    vi.useFakeTimers();
    const { capture, track, events } = setupRecorder();
    await capture.start();
    const recorder = FakeRecorder.instances[0]!;
    vi.advanceTimersByTime(119_999);
    expect(recorder.stop).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalled();
    recorder.finish();
    expect(events.onRecording).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("освобождает активную запись при уходе и игнорирует финальные события", async () => {
    vi.useFakeTimers();
    const { capture, track, events } = setupRecorder();
    await capture.start();
    const recorder = FakeRecorder.instances[0]!;
    const lateStop = recorder.onstop!;
    capture.dispose();
    capture.dispose();
    lateStop();
    track.end();
    expect(recorder.stop).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(events.onRecording).not.toHaveBeenCalled();
    expect(events.onError).not.toHaveBeenCalled();
  });

  it("объясняет пустую запись и допускает повтор", async () => {
    const { capture, events } = setupRecorder();
    await capture.start();
    FakeRecorder.instances[0]!.finish("");
    expect(events.onRecording).not.toHaveBeenCalled();
    expect(events.onError).toHaveBeenCalledWith(expect.stringContaining("Запись пустая"));
    expect(capture.busy).toBe(false);
  });
});

describe("выбор голоса для локального озвучивания", () => {
  const voice = (lang: string, localService: boolean) => ({ lang, localService }) as SpeechSynthesisVoice;
  it("исключает облачные голоса, даже если они русские и стоят первыми", () => {
    const local = voice("ru-RU", true);
    expect(findLocalTutorVoice([voice("ru-RU", false), voice("en-US", true), local])).toBe(local);
  });
  it("не подставляет облачный или нерусский голос при отсутствии локального русского", () => {
    expect(findLocalTutorVoice([voice("ru-RU", false), voice("en-US", true), voice("rum", true)])).toBeNull();
    expect(findLocalTutorVoice([])).toBeNull();
  });
  it.each(["ru", "RU-ru", "ru_RU"])("поддерживает код русского языка %s", (lang) => {
    const local = voice(lang, true);
    expect(findLocalTutorVoice([local])).toBe(local);
  });
});
