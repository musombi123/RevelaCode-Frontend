import React, { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { SpeechSynthesis } from "@capgo/capacitor-speech-synthesis";
import { useAuth } from "@/context/AuthContext";
import { sendRevelaAIMessage, loadSmartMemory, formatSmartMemoryContext, REVELAAI_API_BASE } from "@/ai/revelaAIClient";
import { prepareSpeechSegments } from "@/ai/voiceSpeech";
import { PhoneOff, Sparkles, Volume2, VolumeX } from "lucide-react";
import VoiceOrbFree from "@/ai/v2-free/VoiceOrbFree";
import LivingHubSelector from "@/ai/v2-free/LivingHubSelector";
import { composeLivingResponse, getLocalBrainMemory } from "@/ai/v2-free/livingBrain";

export default function RevelaAIVoiceChat({
  sessionId,
  hub = "auto",
  memoryScope = "guest",
  freeMode = false,
  onVoiceResult,
  onClose,
}) {
  const { user, isGuest, isAuthenticated, authFetch } = useAuth();
  const [reply, setReply] = useState("");
  const [activeHub, setActiveHub] = useState(hub || "auto");
  const [speaking, setSpeaking] = useState(false);
  const [speechError, setSpeechError] = useState("");
  const mountedRef = useRef(true);
  const speechRunRef = useRef(0);
  const audioRef = useRef(null);

  useEffect(() => {
    setActiveHub(hub || "auto");
  }, [hub]);

  const speakNativeChunk = useCallback(async (chunk, language) => {
    let utteranceId = null;
    let resolveFinished;
    let rejectFinished;

    const finished = new Promise((resolve, reject) => {
      resolveFinished = resolve;
      rejectFinished = reject;
    });

    const endListener = await SpeechSynthesis.addListener("end", (event) => {
      if (utteranceId && event?.utteranceId === utteranceId) resolveFinished();
    });
    const errorListener = await SpeechSynthesis.addListener("error", (event) => {
      if (utteranceId && event?.utteranceId === utteranceId) {
        rejectFinished(new Error(event?.error || "The device could not speak this response."));
      }
    });

    let fallbackTimer = null;
    try {
      const result = await SpeechSynthesis.speak({
        text: chunk,
        language,
        rate: 0.96,
        pitch: 1.02,
        volume: 1,
        queueStrategy: "Flush",
      });
      utteranceId = result?.utteranceId;
      const estimatedWords = chunk.split(/\s+/).filter(Boolean).length;
      fallbackTimer = window.setTimeout(
        resolveFinished,
        Math.max(10000, Math.min(150000, estimatedWords * 430))
      );
      await finished;
    } finally {
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      await endListener.remove().catch(() => {});
      await errorListener.remove().catch(() => {});
    }
  }, []);

  const speakBrowserChunk = useCallback((chunk, language) => new Promise((resolve, reject) => {
    if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
      reject(new Error("Speech output is unavailable in this browser."));
      return;
    }

    const utterance = new window.SpeechSynthesisUtterance(chunk);
    utterance.lang = language;
    utterance.rate = 0.96;
    utterance.pitch = 1.02;
    utterance.volume = 1;
    utterance.onend = resolve;
    utterance.onerror = () => reject(new Error("The browser could not speak the assistant response."));
    window.speechSynthesis.speak(utterance);
  }), []);

  const speakHostedSegments = useCallback(async (segments, runId) => {
    const response = await authFetch(`${REVELAAI_API_BASE}/voice/speak`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        segments,
        sessionId: String(sessionId || "voice"),
      }),
    });
    let payload = {};
    try { payload = await response.json(); } catch { /* Use the stable fallback error below. */ }
    if (!response.ok || payload?.status !== "success" || !Array.isArray(payload?.audio_segments)) {
      throw new Error(
        payload?.error?.message ||
        payload?.message ||
        `Hosted speech synthesis failed (HTTP ${response.status}).`
      );
    }

    for (const segment of payload.audio_segments) {
      if (speechRunRef.current !== runId) return false;
      if (!segment?.audio_url && segment?.fallback) {
        if (Capacitor.isNativePlatform()) {
          await speakNativeChunk(segment.text, "sw-KE");
        } else {
          await speakBrowserChunk(segment.text, "sw-KE");
        }
        continue;
      }
      if (!segment?.audio_url) throw new Error("The speech provider returned an invalid audio segment.");
      const audio = new Audio(segment.audio_url);
      audio.preload = "auto";
      audioRef.current = audio;
      await new Promise((resolve, reject) => {
        audio.onended = resolve;
        audio.onpause = () => { if (speechRunRef.current !== runId) resolve(); };
        audio.onerror = () => reject(new Error("A generated speech segment could not be played."));
        Promise.resolve(audio.play()).catch(reject);
      });
      if (audioRef.current === audio) audioRef.current = null;
    }
    return true;
  }, [authFetch, sessionId, speakNativeChunk, speakBrowserChunk]);

  const speakResponse = useCallback(async (text, selectedLanguage = "en-KE") => {
    const segments = prepareSpeechSegments(text, selectedLanguage);
    if (!segments.length) return;

    const previousAudio = audioRef.current;
    if (previousAudio) {
      previousAudio.pause();
      previousAudio.currentTime = 0;
      audioRef.current = null;
    }
    const runId = speechRunRef.current + 1;
    speechRunRef.current = runId;
    setSpeechError("");
    setSpeaking(true);

    try {
      let hosted = false;
      if (!freeMode && isAuthenticated && !isGuest && typeof authFetch === "function") {
        try {
          hosted = await speakHostedSegments(segments, runId);
        } catch (hostedError) {
          console.warn("Hosted natural speech is unavailable:", hostedError);
          throw new Error(
            hostedError?.message ||
            "Hosted natural speech is unavailable. Please retry shortly."
          );
        }
      }

      if (speechRunRef.current !== runId) return;
      if (!hosted && !freeMode && isAuthenticated && !isGuest) {
        throw new Error("Hosted natural speech did not return playable audio. Device speech fallback was intentionally not used.");
      }
      if (!hosted && Capacitor.isNativePlatform()) {
        const availability = await SpeechSynthesis.isAvailable();
        if (!availability?.isAvailable) {
          throw new Error("Speech output is unavailable. Enable a speech engine in Android settings.");
        }
        await SpeechSynthesis.cancel().catch(() => {});
        await SpeechSynthesis.initialize().catch(() => {});
        for (const segment of segments) {
          if (speechRunRef.current !== runId) return;
          const language = segment.language === "sw" ? "sw-KE" : "en-KE";
          await speakNativeChunk(segment.text, language);
        }
      } else if (!hosted) {
        if (!("speechSynthesis" in window)) {
          throw new Error("Speech output is unavailable in this browser.");
        }
        window.speechSynthesis.cancel();
        for (const segment of segments) {
          if (speechRunRef.current !== runId) return;
          const language = segment.language === "sw" ? "sw-KE" : "en-KE";
          await speakBrowserChunk(segment.text, language);
        }
      }
    } catch (error) {
      if (mountedRef.current) setSpeechError(error?.message || "The response could not be played aloud.");
    } finally {
      if (mountedRef.current && speechRunRef.current === runId) setSpeaking(false);
    }
  }, [speakNativeChunk, speakBrowserChunk, speakHostedSegments, freeMode, isAuthenticated, isGuest, authFetch]);

  useEffect(() => {
    mountedRef.current = true;
    if (Capacitor.isNativePlatform()) {
      void SpeechSynthesis.initialize().catch(() => {});
    }
    return () => {
      mountedRef.current = false;
      speechRunRef.current += 1;
      if (Capacitor.isNativePlatform()) {
        void SpeechSynthesis.cancel().catch(() => {});
      } else {
        window.speechSynthesis?.cancel?.();
      }
      audioRef.current?.pause?.();
      audioRef.current = null;
    };
  }, []);

  const handleTranscript = async (heard, emotionEstimate, recognizedLanguage) => {
    const question = String(heard || "").trim();
    if (!question) return;

    const memory = await getLocalBrainMemory(memoryScope);
    const localResult = composeLivingResponse(question, activeHub, "", memory);
    let response = localResult.reply;
    let metadata = {
      engine: localResult.engine,
      network: false,
      networkUsed: false,
      hub: localResult.hub,
      hubLabel: localResult.hubLabel,
      routeReason: localResult.routeReason,
      emotionEstimate: emotionEstimate || localResult.emotionEstimate,
      intent: localResult.intent,
      sessionId: String(sessionId || ""),
      fallback: true,
    };

    // Speech recognition is handled by the device or browser. Only the
    // resulting text is sent through the same authenticated AI gateway as chat.
    if (!freeMode && isAuthenticated && !isGuest && typeof authFetch === "function") {
      try {
        let memoryContext = "";
        try {
          const savedMemory = await loadSmartMemory({
            authFetch,
            userId: user?.id || user?.user_id || user?.userId,
          });
          memoryContext = formatSmartMemoryContext(savedMemory);
        } catch (memoryError) {
          console.warn("Smart memory is unavailable; continuing voice chat without saved context:", memoryError);
        }

        const remote = await sendRevelaAIMessage({
          authFetch,
          message: question,
          context: [
            "VOICE CONVERSATION MODE — this response will be spoken aloud in a live conversation.",
            "Respond like a thoughtful person talking to someone, not like a report, article, lesson script, or chatbot announcement.",
            "Answer the actual question immediately. Prefer 1–4 natural sentences for ordinary questions. Use short spoken phrases and varied sentence rhythm.",
            "Do not use headings, bullet lists, numbered lists, markdown tables, decorative symbols, or long introductions in ordinary voice replies.",
            "Avoid phrases such as 'Certainly', 'Here is a detailed explanation', 'As an AI language model', and repetitive summaries.",
            "If the user asks for a complex explanation, break it into small conversational parts and offer to continue. Ask at most one concise clarification question when it is genuinely necessary.",
            "Stay accurate. Do not invent personal experiences, emotions, or familiarity. Keep technical terms when they are useful, but explain them naturally.",
            memoryContext,
          ].filter(Boolean).join("\\n\\n"),
          sessionId: String(sessionId || "voice"),
          hub: activeHub,
          userId: user?.id || user?.user_id || user?.userId || user?._id || "",
        });
        response = remote.text || response;
        metadata = {
          ...(remote.metadata || {}),
          engine: remote.metadata?.engine || "revelaai-coordinated-ai",
          network: true,
          networkUsed: true,
          hub: remote.metadata?.domain || remote.metadata?.hub || (activeHub !== "auto" ? activeHub : "general"),
          emotionEstimate: emotionEstimate || localResult.emotionEstimate,
          sessionId: String(sessionId || ""),
          fallback: false,
        };
      } catch (error) {
        console.warn("RevelaAI voice provider unavailable; using device fallback:", error);
      }
    }

    if (mountedRef.current) setReply(response);
    onVoiceResult?.({
      heard: question,
      response,
      meta: metadata,
      streamed: false,
    });

    // Await the complete spoken response. VoiceOrbFree starts its next
    // recognition turn only after this promise resolves, preventing feedback.
    await speakResponse(response, recognizedLanguage || "en-KE");
  };

  const stopSpeaking = () => {
    speechRunRef.current += 1;
    audioRef.current?.pause?.();
    if (audioRef.current) audioRef.current.currentTime = 0;
    audioRef.current = null;
    if (Capacitor.isNativePlatform()) {
      void SpeechSynthesis.cancel().catch(() => {});
    } else {
      window.speechSynthesis?.cancel?.();
    }
    setSpeaking(false);
  };

  const close = () => {
    speechRunRef.current += 1;
    if (Capacitor.isNativePlatform()) {
      void SpeechSynthesis.cancel().catch(() => {});
    } else {
      window.speechSynthesis?.cancel?.();
    }
    audioRef.current?.pause?.();
    audioRef.current = null;
    setSpeaking(false);
    onClose?.();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-overlay/70 p-2 backdrop-blur-sm sm:items-center sm:p-4">
      <section className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-accent/25 bg-popover p-3 text-fg shadow-2xl sm:p-5">
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <Sparkles size={18} />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold">RevelaAI Voice</h2>
              <p className="mt-0.5 text-[10px] text-muted">
                {freeMode ? "Free mode · local intelligence" : "Adaptive voice · authenticated AI gateway"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs text-fg-secondary hover:bg-surface-2"
            aria-label="End voice chat"
          >
            <PhoneOff size={14} /> End
          </button>
        </header>

        <div className="mb-3 rounded-2xl border border-line bg-surface-2 p-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[.12em] text-muted">Choose a specialist</p>
          <LivingHubSelector value={activeHub} onChange={setActiveHub} compact />
        </div>

        <VoiceOrbFree onTranscript={handleTranscript} speaking={speaking} />
        {freeMode && (
          <p className="mt-3 rounded-xl border border-accent/20 bg-accent/5 p-3 text-[11px] leading-5 text-accent">
            Free voice mode uses this device's speech recognition, local rules and speech synthesis. On-device/browser support varies; no hosted AI request is made from this voice session.
          </p>
        )}

        {reply && (
          <div className="mt-3 rounded-2xl border border-accent/20 bg-accent/5 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-fg">RevelaAI's reply</p>
              {speaking ? (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1.5 text-[10px] text-fg-secondary"
                >
                  <VolumeX size={13} /> Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void speakResponse(reply)}
                  className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1.5 text-[10px] text-fg-secondary"
                >
                  <Volume2 size={13} /> Replay
                </button>
              )}
            </div>
            <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap text-xs leading-5 text-fg-secondary">{reply}</p>
            {speaking && <p className="mt-2 text-[10px] text-accent">Speaking naturally…</p>}
            {speechError && <p role="status" className="mt-2 text-[10px] leading-4 text-warning">{speechError}</p>}
          </div>
        )}

        <p className="mt-3 text-[10px] leading-4 text-muted">
          Voice turns are processed as text by the existing RevelaAI gateway. RevelaAI generates hosted natural speech when enabled; device speech remains the fallback. English and Kiswahili are selected per sentence.
        </p>
      </section>
    </div>
  );
}
