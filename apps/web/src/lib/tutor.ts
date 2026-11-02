export interface TutorQuestion {
  id: string;
  prompt: string;
  followUp: string;
  checklist: string[];
  sourceHref: string;
}

export const TUTOR_QUESTIONS = [
  {
    id: "photosynthesis-purpose",
    prompt: "Объясните своими словами, что такое фотосинтез и какую роль он играет в жизни растения.",
    followUp: "Какие вещества растение получает извне, а какие образуются в результате процесса?",
    checklist: ["Преобразование световой энергии в химическую", "Углекислый газ и вода как исходные вещества", "Образование органических веществ и выделение кислорода"],
    sourceHref: "/topics/topic-photosynthesis?tab=note#kratko",
  },
  {
    id: "light-stage",
    prompt: "Где протекает световая фаза и какие продукты передаются следующей стадии?",
    followUp: "Как связаны фотолиз воды, перенос электронов и появление кислорода?",
    checklist: ["Мембраны тилакоидов", "Свет поглощается хлорофиллом", "Образуются АТФ и НАДФН", "Кислород выделяется при расщеплении воды"],
    sourceHref: "/topics/topic-photosynthesis?tab=note#svetovaya-faza",
  },
  {
    id: "calvin-cycle",
    prompt: "Почему темновая фаза не требует прямого света, но зависит от световой фазы?",
    followUp: "Что изменится, если растение перестанет получать продукты световой фазы?",
    checklist: ["Цикл Кальвина идёт в строме хлоропласта", "Рубиско участвует в фиксации CO₂", "Используются АТФ и НАДФН световой фазы", "Название не означает, что процесс идёт только ночью"],
    sourceHref: "/topics/topic-photosynthesis?tab=note#temnovaya-faza",
  },
] as const satisfies readonly TutorQuestion[];

export interface TutorInput {
  questionId: string;
  answer: string;
  instructions: string;
  hasLocalRecording: boolean;
}

export interface TutorFeedback {
  mode: "demo" | "ai";
  text: string;
  checklist: readonly string[];
  followUp: string;
  sourceHref: string;
}

/** Boundary for a future model. No API keys, audio uploads or external calls here. */
export interface TutorProvider {
  readonly mode: "demo" | "ai";
  respond(input: TutorInput): Promise<TutorFeedback>;
}

export const demoTutorProvider: TutorProvider = {
  mode: "demo",
  async respond(input) {
    const question = TUTOR_QUESTIONS.find((item) => item.id === input.questionId);
    if (!question) throw new Error("Неизвестный вопрос занятия");
    if (!input.answer.trim() && !input.hasLocalRecording) throw new Error("Сначала запишите или введите ответ");
    return {
      mode: "demo",
      text: "Это опорные пункты из демонстрационного материала, а не оценка вашего ответа. Сравните с ними своё объяснение. ИИ пока не подключён и запись не анализировалась.",
      checklist: question.checklist,
      followUp: question.followUp,
      sourceHref: question.sourceHref,
    };
  },
};

export function findLocalTutorVoice(voices: readonly SpeechSynthesisVoice[]) {
  return voices.find((voice) => voice.localService && /^ru(?:[-_]|$)/i.test(voice.lang)) ?? null;
}

export type TutorRecordingState = "idle" | "requesting" | "recording" | "stopping";

interface RecordingSession {
  stream: MediaStream | null;
  recorder: MediaRecorder | null;
  timer: ReturnType<typeof setTimeout> | null;
  detachTracks: () => void;
  stopping: boolean;
}

/** One local capture at a time; disposal also invalidates pending permission requests. */
export function createTutorRecorder(events: {
  onStateChange: (state: TutorRecordingState) => void;
  onRecording: (blob: Blob) => void;
  onError: (message: string) => void;
}) {
  let disposed = false;
  let active: RecordingSession | null = null;
  const recordingError = "Не удалось записать звук. Попробуйте ещё раз или введите ответ текстом.";
  const isCurrent = (session: RecordingSession) => !disposed && active === session;

  function release(session: RecordingSession) {
    if (session.timer !== null) clearTimeout(session.timer);
    session.detachTracks();
    if (session.recorder) {
      session.recorder.ondataavailable = null;
      session.recorder.onerror = null;
      session.recorder.onstop = null;
      try {
        if (session.recorder.state !== "inactive") session.recorder.stop();
      } catch {
        // A failed recorder must not prevent releasing the device tracks.
      }
    }
    session.stream?.getTracks().forEach((track) => track.stop());
  }

  function fail(session: RecordingSession, message: string) {
    if (!isCurrent(session)) return;
    active = null;
    release(session);
    events.onError(message);
    events.onStateChange("idle");
  }

  function stop() {
    const session = active;
    if (!session?.recorder || session.stopping) return;
    session.stopping = true;
    events.onStateChange("stopping");
    try {
      // An inactive recorder may already have its final data/stop events queued.
      if (session.recorder.state !== "inactive") session.recorder.stop();
      session.stream?.getTracks().forEach((track) => track.stop());
    } catch {
      fail(session, recordingError);
    }
  }

  async function start() {
    if (disposed || active) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== "function") {
      events.onError("Запись недоступна в этом браузере. Используйте текстовый ответ; микрофон работает только в поддерживаемом браузере на localhost или HTTPS.");
      return;
    }
    const session: RecordingSession = { stream: null, recorder: null, timer: null, detachTracks: () => {}, stopping: false };
    active = session;
    events.onStateChange("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isCurrent(session)) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      session.stream = stream;
      const tracks = stream.getAudioTracks();
      if (!tracks.length || tracks.some((track) => track.readyState === "ended")) {
        fail(session, "Микрофон отключён. Подключите его и повторите запись или введите ответ текстом.");
        return;
      }
      const recorder = new MediaRecorder(stream);
      session.recorder = recorder;
      const chunks: Blob[] = [];
      const onTrackEnd = () => fail(session, "Микрофон отключён. Подключите его и повторите запись или введите ответ текстом.");
      tracks.forEach((track) => track.addEventListener("ended", onTrackEnd));
      session.detachTracks = () => tracks.forEach((track) => track.removeEventListener("ended", onTrackEnd));
      recorder.ondataavailable = (event) => { if (isCurrent(session) && event.data.size) chunks.push(event.data); };
      recorder.onerror = () => fail(session, recordingError);
      recorder.onstop = () => {
        if (!isCurrent(session)) return;
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        active = null;
        release(session);
        if (blob.size) events.onRecording(blob);
        else events.onError("Запись пустая. Проверьте микрофон или введите текстовый ответ.");
        events.onStateChange("idle");
      };
      recorder.start();
      if (!isCurrent(session)) return;
      session.timer = setTimeout(stop, 120_000);
      events.onStateChange("recording");
    } catch {
      fail(session, session.stream ? recordingError : "Доступ к микрофону не получен. Разрешите его в браузере или продолжите текстом.");
    }
  }

  return {
    start,
    stop,
    get busy() { return active !== null; },
    dispose() {
      disposed = true;
      const session = active;
      active = null;
      if (session) release(session);
    },
  };
}
