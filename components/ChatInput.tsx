"use client";

import { useEffect, useRef, useState } from "react";

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionResultEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function ChatInput({
  disabled,
  onSend,
  placeholder,
}: {
  disabled?: boolean;
  onSend: (text: string) => void;
  placeholder?: string;
}) {
  const [value, setValue] = useState("");
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const SpeechRecognition = getSpeechRecognition();
  const micSupported = SpeechRecognition !== null;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [value]);

  const submit = () => {
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text);
    setValue("");
    setMicError(false);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const toggleMic = () => {
    if (!SpeechRecognition) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        transcript += result[0].transcript;
      }
      setValue((prev) => {
        const finalPart = transcript;
        return prev === "" ? finalPart : `${prev} ${finalPart}`.trim();
      });
    };

    recognition.onend = () => {
      setListening(false);
      setMicError(false);
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed") setMicError(true);
    };

    recognitionRef.current = recognition;
    setMicError(false);
    setListening(true);
    recognition.start();
  };

  return (
    <div className="relative flex items-end gap-2 rounded-3xl border border-[#F0D9CE] bg-white p-2 shadow-[0_10px_30px_rgba(74,46,46,0.1)]">
      <textarea
        ref={textareaRef}
        rows={1}
        value={value}
        disabled={disabled}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder ?? "Ask Mia anything about parenting..."}
        className="max-h-[120px] flex-1 resize-none bg-transparent px-3 py-2 text-[15px] text-[#4A2E2E] outline-none placeholder:text-[#B99B8F] disabled:opacity-50"
      />

      {micSupported && (
        <button
          type="button"
          onClick={toggleMic}
          disabled={disabled}
          aria-label={listening ? "Stop voice input" : "Start voice input"}
          className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl transition-colors ${
            listening
              ? "bg-[#E86A7E] text-white"
              : "bg-[#FFF0EA] text-[#C75A6B] hover:bg-[#FFE3D8]"
          } disabled:opacity-50`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
            <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z" />
            <path d="M19 11a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 1 0-2 0 7 7 0 0 0 6 6.92V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.08A7 7 0 0 0 19 11Z" />
          </svg>
          {listening && (
            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#E86A7E]">
              <span className="absolute inset-0 animate-ping rounded-full bg-[#E86A7E] opacity-75" />
            </span>
          )}
        </button>
      )}

      <button
        type="button"
        onClick={submit}
        disabled={disabled || !value.trim()}
        aria-label="Send message"
        className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-2xl bg-[#E86A7E] text-white transition-colors hover:bg-[#D15268] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <path d="M3.4 20.4 22 12 3.4 3.6 3.39 10.2 15 12 3.4 13.8Z" />
        </svg>
      </button>

      {micError && (
        <p className="absolute -bottom-6 left-3 text-xs text-[#C75A6B]">
          Microphone access was denied — you can still type instead.
        </p>
      )}
    </div>
  );
}
