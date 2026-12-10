import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppState, PaymentEntry, QuickNote, SimpleTask } from '../types';
import { formatCOP, todayISO, uid } from '../utils/format';
import { DetectedPayment, parseVoiceInput } from '../utils/voiceParser';

interface VoiceDayChatProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onToast: (msg: string) => void;
}

interface ChatExchange {
  id: string;
  userText: string;
  addedTaskIds: string[];
  addedTaskTexts: string[];
  addedNoteIds: string[];
  detectedPayments: (DetectedPayment & { saved?: boolean })[];
  reply: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function VoiceDayChat({ state, setState, onToast }: VoiceDayChatProps) {
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [draftText, setDraftText] = useState('');
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<ChatExchange[]>([]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalBufferRef = useRef('');
  const liveRef = useRef('');
  const manualStopRef = useRef(false);

  const speechSupported = Boolean(getSpeechCtor());

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const speakConfirmation = (text: string) => {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'es-CO';
      utter.rate = 1.08;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore tts errors
    }
  };

  const processTranscript = (rawText: string, spoken: boolean) => {
    const clean = rawText.trim();
    if (!clean) return;

    const parsed = parseVoiceInput(clean, state.contract.planRate, state.contract.implRate);
    const today = todayISO();

    const newTasks: SimpleTask[] = parsed.tasks.map((t) => ({
      id: uid('vt'),
      text: t.text,
      done: false,
      category: t.category,
      createdAt: today,
    }));

    const newNotes: QuickNote[] = parsed.notes.map((n) => ({
      id: uid('vn'),
      text: n,
      pinned: false,
      updatedAt: today,
    }));

    // Fallback: if nothing parsed into tasks/notes/payments, add the clean sentence as 1 task
    if (newTasks.length === 0 && newNotes.length === 0 && parsed.payments.length === 0) {
      newTasks.push({
        id: uid('vt'),
        text: clean.charAt(0).toUpperCase() + clean.slice(1),
        done: false,
        category: 'tarea',
        createdAt: today,
      });
    }

    if (newTasks.length > 0 || newNotes.length > 0) {
      setState((prev) => ({
        ...prev,
        tasks: [...newTasks, ...prev.tasks],
        notes: [...newNotes, ...prev.notes],
      }));
    }

    const parts: string[] = [];
    if (newTasks.length > 0) {
      parts.push(
        newTasks.length === 1
          ? 'enlisté 1 tarea para hoy'
          : `enlisté ${newTasks.length} tareas para hoy`
      );
    }
    if (newNotes.length > 0) {
      parts.push(newNotes.length === 1 ? 'guardé 1 nota' : `guardé ${newNotes.length} notas`);
    }
    if (parsed.payments.length > 0) {
      parts.push(
        parsed.payments.length === 1
          ? 'detecté 1 pago listo para calcular tu %'
          : `detecté ${parsed.payments.length} pagos`
      );
    }

    const reply = `Listo: ${parts.join(' y ')}.`;

    const ex: ChatExchange = {
      id: uid('ex'),
      userText: clean,
      addedTaskIds: newTasks.map((t) => t.id),
      addedTaskTexts: newTasks.map((t) => t.text),
      addedNoteIds: newNotes.map((n) => n.id),
      detectedPayments: parsed.payments.map((p) => ({ ...p, saved: false })),
      reply,
    };

    setExchanges((prev) => [ex, ...prev].slice(0, 4));
    onToast(reply);
    if (spoken) {
      speakConfirmation(reply);
    }
  };

  const startListening = () => {
    setErrorMsg(null);
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setErrorMsg(
        'Este navegador no soporta dictado directo. Escribe o usa el micrófono del teclado abajo.'
      );
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'es-CO';
      rec.continuous = true;
      rec.interimResults = true;

      finalBufferRef.current = '';
      liveRef.current = '';
      manualStopRef.current = false;
      setLiveTranscript('');

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalBufferRef.current = `${finalBufferRef.current} ${text}`.trim();
          } else {
            interim = `${interim} ${text}`.trim();
          }
        }
        const combined = `${finalBufferRef.current} ${interim}`.trim();
        liveRef.current = combined;
        setLiveTranscript(combined);
      };

      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          setErrorMsg('Permiso de micrófono bloqueado. Actívalo en el navegador o escribe abajo.');
        } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
          setErrorMsg('No se pudo escuchar bien. Intenta de nuevo o escribe abajo.');
        }
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
        const captured = liveRef.current.trim();
        if (captured) {
          processTranscript(captured, true);
        }
        finalBufferRef.current = '';
        liveRef.current = '';
        setLiveTranscript('');
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setCollapsed(false);
    } catch {
      setErrorMsg('No se pudo iniciar el micrófono. Prueba escribiendo abajo.');
      setIsListening(false);
    }
  };

  const stopListeningAndEnlist = () => {
    manualStopRef.current = true;
    try {
      recognitionRef.current?.stop();
    } catch {
      setIsListening(false);
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftText.trim();
    if (!clean) return;
    processTranscript(clean, false);
    setDraftText('');
  };

  const undoExchange = (ex: ChatExchange) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => !ex.addedTaskIds.includes(t.id)),
      notes: prev.notes.filter((n) => !ex.addedNoteIds.includes(n.id)),
    }));
    setExchanges((prev) => prev.filter((item) => item.id !== ex.id));
    onToast('Dictado deshecho');
  };

  const saveDetectedPayment = (exchangeId: string, payIndex: number, p: DetectedPayment) => {
    const today = todayISO();
    const day = Number(today.split('-')[2]) || new Date().getDate();
    const entry: PaymentEntry = {
      id: uid('pay'),
      concept: p.concept,
      type: p.type,
      grossAmount: p.grossAmount,
      includesIva: false,
      netAmount: p.grossAmount,
      rate: p.rate,
      commission: p.commission,
      date: today,
      cutoff: day <= 15 ? 'Q1' : 'Q2',
      status: 'pendiente',
      hasOrder: true,
    };

    setState((prev) => ({ ...prev, payments: [entry, ...prev.payments] }));
    setExchanges((prev) =>
      prev.map((ex) =>
        ex.id === exchangeId
          ? {
              ...ex,
              detectedPayments: ex.detectedPayments.map((dp, i) =>
                i === payIndex ? { ...dp, saved: true } : dp
              ),
            }
          : ex
      )
    );
    onToast(`Pago guardado · Tu ${p.rate}%: ${formatCOP(p.commission)}`);
  };

  return (
    <section
      className={`rounded-2xl border transition-all shadow-sm overflow-hidden ${
        isListening
          ? 'bg-emerald-950 text-white border-emerald-500 ring-2 ring-emerald-400/40'
          : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800'
      }`}
    >
      {/* Top Bar */}
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
              isListening
                ? 'bg-emerald-400 text-slate-950 animate-pulse'
                : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2
              className={`text-sm sm:text-base font-bold leading-tight truncate ${
                isListening ? 'text-white' : 'text-slate-900 dark:text-white'
              }`}
            >
              {isListening ? 'Te escucho… cuéntame qué harás hoy' : 'Plan de hoy por voz'}
            </h2>
            <p
              className={`text-xs truncate ${
                isListening ? 'text-emerald-200' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {isListening
                ? 'Habla natural; al detener te enlisto todo automáticamente'
                : 'Dime todo lo que harás hoy y lo anoto y enlisto al instante'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setVoiceReplyEnabled((v) => !v)}
            title={voiceReplyEnabled ? 'Silenciar respuesta por voz' : 'Activar respuesta por voz'}
            className={`p-2 rounded-lg transition cursor-pointer ${
              isListening
                ? 'text-emerald-200 hover:bg-white/10'
                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {voiceReplyEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? 'Expandir chat de voz' : 'Minimizar'}
            className={`p-2 rounded-lg transition cursor-pointer ${
              isListening
                ? 'text-emerald-200 hover:bg-white/10'
                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="px-4 sm:px-5 pb-4 space-y-3">
          {/* Live Speech Transcript Box while recording */}
          {isListening && (
            <div className="rounded-xl bg-white/10 border border-emerald-400/30 px-3.5 py-3 text-sm text-emerald-50 min-h-[56px] flex items-center justify-between gap-3">
              <p className="leading-relaxed">
                {liveTranscript || (
                  <span className="text-emerald-200/70 italic">
                    Ej: "Hoy voy a subir el video de caja, llamar a Licores Kai Kai, revisar el Anexo 2 y Bambino pagó 350 mil de plan…"
                  </span>
                )}
              </p>
              <span className="flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-3 rounded-full bg-emerald-300 animate-bounce" />
                <span className="w-1.5 h-5 rounded-full bg-emerald-400 animate-bounce [animation-delay:120ms]" />
                <span className="w-1.5 h-3.5 rounded-full bg-emerald-300 animate-bounce [animation-delay:240ms]" />
              </span>
            </div>
          )}

          {/* Voice Button + Quick Chat Input */}
          <div className="flex flex-col sm:flex-row gap-2">
            {isListening ? (
              <button
                type="button"
                onClick={stopListeningAndEnlist}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-sm px-5 py-3 transition cursor-pointer shadow-sm shrink-0"
              >
                <Square className="w-4 h-4 fill-current" />
                Listo, enlistar
              </button>
            ) : (
              <button
                type="button"
                onClick={startListening}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm px-5 py-3 transition cursor-pointer shadow-xs shrink-0"
              >
                {speechSupported ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                Hablar ahora
              </button>
            )}

            <form onSubmit={handleTextSubmit} className="flex-1 flex gap-2">
              <input
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                disabled={isListening}
                placeholder='O escribe todo seguido: "Subir video de caja, llamar a Kai Kai y revisar Anexo 2"'
                className={`flex-1 min-w-0 rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                  isListening
                    ? 'bg-white/10 border-white/15 text-white placeholder:text-emerald-200/60 opacity-60'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400'
                }`}
              />
              <button
                type="submit"
                disabled={isListening || !draftText.trim()}
                className={`rounded-xl px-3.5 py-2.5 font-semibold text-sm transition cursor-pointer shrink-0 disabled:opacity-40 ${
                  isListening
                    ? 'bg-white/15 text-white'
                    : 'bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white'
                }`}
                aria-label="Enlistar mensaje"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

          {errorMsg && (
            <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">{errorMsg}</p>
          )}

          {/* Mini Conversation Feed */}
          {exchanges.length > 0 && (
            <div className="space-y-2 pt-1">
              {exchanges.map((ex, idx) => (
                <div
                  key={ex.id}
                  className={`rounded-xl p-3 text-xs space-y-2 border ${
                    isListening
                      ? 'bg-white/8 border-white/15 text-emerald-50'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`italic ${
                        isListening ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      “{ex.userText}”
                    </p>
                    {idx === 0 && (ex.addedTaskIds.length > 0 || ex.addedNoteIds.length > 0) && (
                      <button
                        type="button"
                        onClick={() => undoExchange(ex)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-rose-500 shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Deshacer
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{ex.reply}</span>
                  </div>

                  {ex.addedTaskTexts.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ex.addedTaskTexts.map((txt, i) => (
                        <span
                          key={i}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            isListening
                              ? 'bg-white/12 text-white'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          ✓ {txt}
                        </span>
                      ))}
                    </div>
                  )}

                  {ex.detectedPayments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {ex.detectedPayments.map((dp, pIdx) => (
                        <button
                          key={pIdx}
                          type="button"
                          disabled={dp.saved}
                          onClick={() => saveDetectedPayment(ex.id, pIdx, dp)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                            dp.saved
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-default'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-2xs'
                          }`}
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          {dp.saved
                            ? `Guardado: ${dp.concept} (${formatCOP(dp.commission)})`
                            : `Guardar pago: ${dp.concept} (${formatCOP(dp.grossAmount)} → Tu ${dp.rate}%: ${formatCOP(dp.commission)})`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
