"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Mic, Square, Volume2 } from "lucide-react";
import { createTutorRecorder, demoTutorProvider, findLocalTutorVoice, TUTOR_QUESTIONS, type TutorFeedback, type TutorRecordingState } from "@/lib/tutor";
import { Button, Card, PageTitle } from "./ui";

export function VoiceTutor() {
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [instructions, setInstructions] = useState("");
  const [feedback, setFeedback] = useState<TutorFeedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState<TutorRecordingState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [localVoice, setLocalVoice] = useState<SpeechSynthesisVoice | null>(null);
  const recorderRef = useRef<ReturnType<typeof createTutorRecorder> | null>(null);
  const submitting = useRef(false);
  const canAdvance = useRef(false);
  const mounted = useRef(false);
  const urlRef = useRef<string | null>(null);
  const question = TUTOR_QUESTIONS[index] ?? TUTOR_QUESTIONS[0];
  const microphoneBusy = recording !== "idle";

  useEffect(() => {
    mounted.current = true;
    const recorder = createTutorRecorder({
      onStateChange: (state) => {
        setRecording(state);
        if (state === "recording") setSeconds(0);
      },
      onError: setError,
      onRecording: (blob) => {
        const url = URL.createObjectURL(blob);
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = url;
        setAudioUrl(url);
      },
    });
    recorderRef.current = recorder;
    const synth = typeof SpeechSynthesisUtterance === "function" ? window.speechSynthesis : null;
    const updateVoice = () => setLocalVoice(synth ? findLocalTutorVoice(synth.getVoices()) : null);
    updateVoice();
    synth?.addEventListener("voiceschanged", updateVoice);
    return () => {
      mounted.current = false;
      recorder.dispose();
      recorderRef.current = null;
      synth?.removeEventListener("voiceschanged", updateVoice);
      synth?.cancel();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  function stopRecording() {
    recorderRef.current?.stop();
  }

  useEffect(() => {
    if (recording !== "recording") return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  function clearAudio() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setAudioUrl(null);
    setSeconds(0);
  }

  function record() {
    if (recorderRef.current?.busy || submitting.current || canAdvance.current) return;
    setError(null);
    window.speechSynthesis?.cancel();
    void recorderRef.current?.start();
  }

  function speak() {
    if (recorderRef.current?.busy || typeof SpeechSynthesisUtterance !== "function") return;
    try {
      const synth = window.speechSynthesis;
      const voice = synth ? findLocalTutorVoice(synth.getVoices()) : null;
      setLocalVoice(voice);
      if (!voice) return;
      setError(null);
      const utterance = new SpeechSynthesisUtterance(question.prompt);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onerror = (event) => {
        if (mounted.current && event.error !== "canceled" && event.error !== "interrupted") {
          setError("Не удалось озвучить вопрос. Он доступен текстом.");
        }
      };
      synth.cancel();
      synth.speak(utterance);
    } catch {
      setError("Не удалось озвучить вопрос. Он доступен текстом.");
    }
  }

  async function submit() {
    if (submitting.current || canAdvance.current || recorderRef.current?.busy || (!answer.trim() && !audioUrl)) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await demoTutorProvider.respond({questionId:question.id,answer,instructions,hasLocalRecording:!!audioUrl});
      if (mounted.current) { canAdvance.current = true; setFeedback(result); }
    } catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : "Не удалось продолжить занятие. Попробуйте ещё раз."); }
    finally { submitting.current = false; if (mounted.current) setBusy(false); }
  }

  function advance() {
    if (!canAdvance.current) return;
    canAdvance.current = false;
    window.speechSynthesis?.cancel();
    clearAudio();
    setAnswer("");
    setFeedback(null);
    setError(null);
    if (index + 1 === TUTOR_QUESTIONS.length) setFinished(true);
    else setIndex((value) => value + 1);
  }

  return <div className="mx-auto max-w-[1000px] px-4 py-6 sm:px-6 lg:px-8">
    <PageTitle sub="Устная подготовка к коллоквиуму по материалам темы">Голосовой репетитор</PageTitle>
    <div className="mt-4 rounded-[10px] border border-warning/30 bg-warning-soft p-4 text-[13px] text-ink">
      <strong>Деморежим без ИИ.</strong> Вопросы и уточнения заранее подготовлены. Репетитор пока не распознаёт и не оценивает ответ. Подключение ИИ запланировано отдельно.
    </div>
    <p className="mt-3 text-[12px] text-ink-secondary">Аудио записывается только после вашего действия, остаётся в памяти этой вкладки и никуда не отправляется. Запись, текст и пожелания не сохраняются после ухода со страницы; перед следующим вопросом запись освобождается. Лимит одной записи - 2 минуты.</p>
    {!started ? <Card className="mt-6 space-y-5 p-5">
      <div><h2 className="text-[18px] font-semibold">Пробное занятие: фотосинтез</h2><p className="mt-1 text-[13px] text-ink-secondary">3 вопроса, опорные пункты и уточняющие вопросы для самостоятельной проверки. Другие темы появятся после подключения материалов и ИИ.</p></div>
      <label className="block text-[14px] font-medium">Как меня готовить<textarea aria-describedby="tutor-instructions-help" value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={2000} rows={3} placeholder="Например: спрашивай определения и проси объяснять связи между этапами" className="mt-2 block w-full rounded-[10px] border border-line bg-surface p-3 text-[14px] font-normal" /></label>
      <p id="tutor-instructions-help" className="text-[12px] text-ink-secondary">Поле подготовлено для будущего ИИ-провайдера. В деморежиме пожелания не меняют заранее заданные вопросы.</p>
      <Button variant="primary" onClick={() => setStarted(true)}><Mic size={17} strokeWidth={1.75} />Начать демозанятие</Button>
    </Card> : finished ? <Card className="mt-6 space-y-4 p-5">
      <h2 className="text-[22px] font-semibold">Демозанятие завершено</h2>
      <p>Вы просмотрели {TUTOR_QUESTIONS.length} вопроса. Балл не выставлялся: ИИ пока не подключён.</p>
      <Link href="/topics/topic-photosynthesis?tab=note" className="inline-flex min-h-11 items-center text-primary underline">Повторить конспект</Link>
      <div><Button onClick={() => {setIndex(0);setFinished(false);setStarted(false);}}>Новое демозанятие</Button></div>
    </Card> : <section className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[13px] text-ink-secondary">Вопрос {index + 1} из {TUTOR_QUESTIONS.length}</p><Button onClick={speak} disabled={!localVoice || microphoneBusy} aria-describedby="tutor-voice-help"><Volume2 size={17} strokeWidth={1.75} />Озвучить вопрос</Button></div>
      <p id="tutor-voice-help" className="text-[12px] text-ink-secondary">{localVoice ? "Озвучивание использует локальный русский голос устройства, не ИИ-сервис." : "Локальный русский голос на устройстве не найден. Вопрос доступен текстом."}</p>
      <h2 className="text-[22px] font-semibold leading-snug">{question.prompt}</h2>
      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={record} disabled={microphoneBusy || !!feedback || busy}><Mic size={17} strokeWidth={1.75} />{recording === "requesting" ? "Ожидаем микрофон…" : audioUrl ? "Перезаписать ответ" : "Записать ответ"}</Button>
          {recording === "recording" && <Button onClick={stopRecording} variant="danger"><Square size={15} strokeWidth={1.75} />Остановить запись</Button>}
          <p role="status" className="text-[13px] text-ink-secondary">{recording === "requesting" ? "Ожидаем разрешение на микрофон…" : recording === "recording" ? `Идёт запись: ${seconds} с` : recording === "stopping" ? "Завершаем запись…" : audioUrl ? "Запись готова к прослушиванию" : "Микрофон выключен"}</p>
        </div>
        {audioUrl && <div><audio src={audioUrl} controls aria-label="Прослушать свой ответ" className="w-full" /><p className="mt-2 text-[12px] text-ink-secondary">Это запись для самопроверки. Автоматического распознавания и анализа пока нет.</p></div>}
        <label className="block text-[14px] font-medium">Ответ текстом или заметки<textarea value={answer} onChange={(event) => setAnswer(event.target.value)} disabled={!!feedback || busy} maxLength={10000} rows={5} className="mt-2 block w-full rounded-[10px] border border-line bg-surface p-3 font-normal disabled:bg-surface-muted" /></label>
        {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
        {!feedback && <Button variant="primary" disabled={(!answer.trim() && !audioUrl) || microphoneBusy || busy} onClick={submit}>{busy ? "Открываем материал…" : "Показать опорные пункты"}</Button>}
      </Card>
      {feedback && <Card className="space-y-4 p-5" role="status">
        <h3 className="text-[18px] font-semibold">Самопроверка по материалам</h3>
        <p className="text-[13px] text-ink-secondary">{feedback.text}</p>
        <ul className="list-disc space-y-2 pl-5">{feedback.checklist.map((item) => <li key={item}>{item}</li>)}</ul>
        <div className="border-t border-line pt-4"><p className="font-medium">Уточняющий вопрос</p><p className="mt-1">{feedback.followUp}</p><p className="mt-2 text-[12px] text-ink-secondary">Попробуйте ответить вслух самостоятельно. Это заранее подготовленное уточнение, не реакция ИИ на ваш ответ.</p></div>
        <Link href={feedback.sourceHref} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 text-primary underline"><BookOpen size={17} strokeWidth={1.75} />Открыть опорный раздел</Link>
        <div><Button variant="primary" onClick={advance}>{index + 1 === TUTOR_QUESTIONS.length ? "Завершить демозанятие" : "Следующий вопрос"}</Button></div>
      </Card>}
    </section>}
  </div>;
}
