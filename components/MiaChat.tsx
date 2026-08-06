"use client";

import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getCategory } from "@/lib/categories";
import type { AvatarState, CategoryId, ChatMessage } from "@/lib/types";
import { MiaAvatar } from "./MiaAvatar";
import { CategoryPicker } from "./CategoryPicker";
import { ChatInput } from "./ChatInput";
import { MessageBubble } from "./MessageBubble";
import { FeedbackPrompt } from "./FeedbackPrompt";
import { useMiaHeight } from "./useMiaHeight";

const GREETING: ChatMessage = {
  role: "assistant",
  content: "Hi! I am Mia. How can I help you today?",
};

export function MiaChat() {
  const heightRef = useMiaHeight();
  const [step, setStep] = useState<"category" | "chat">("category");
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [streamingText, setStreamingText] = useState("");
  const [avatarState, setAvatarState] = useState<AvatarState>("idle");
  const [busy, setBusy] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  }, []);

  const selectCategory = (id: CategoryId) => {
    setCategory(id);
    setStep("chat");
    scrollToBottom();
  };

  const sendMessage = async (text: string) => {
    if (busy) return;
    const cat = category ?? "general";

    const userMessage: ChatMessage = { role: "user", content: text };
    setMessages((prev) => [...prev, userMessage]);
    setShowFeedback(false);
    setStreamingText("");
    setBusy(true);
    setAvatarState("thinking");
    scrollToBottom();

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/mia/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: cat,
          message: text,
          history: messages,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get("content-type") ?? "";

      if (!contentType.includes("text/plain")) {
        let data: { refusal?: string; error?: string } = {};
        try {
          data = (await res.json()) as { refusal?: string; error?: string };
        } catch {
          data = {};
        }
        const fallback: ChatMessage = {
          role: "assistant",
          content:
            data.refusal ??
            data.error ??
            "Sorry — something went wrong on my end. Could you try again?",
        };
        setMessages((prev) => [...prev, fallback]);
        setAvatarState("idle");
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let assistantText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        assistantText += decoder.decode(value, { stream: true });
        setStreamingText(assistantText);
        setAvatarState("speaking");
        scrollToBottom();
      }

      const finalText = assistantText.trim();
      if (finalText) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: finalText },
        ]);
      }
      setStreamingText("");
      setAvatarState("idle");
      setShowFeedback(true);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "Sorry — I hit a snag. Could you ask me that again?",
          },
        ]);
        setAvatarState("idle");
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
      scrollToBottom();
    }
  };

  const rateAnswer = (rating: "up" | "down") => {
    void fetch("/api/mia/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, category }),
    }).catch(() => {});
  };

  const categoryMeta = category ? getCategory(category) : null;

  return (
    <div
      ref={heightRef}
      className="mx-auto flex h-dvh w-full max-w-[420px] flex-col bg-cream sm:h-[560px] sm:max-h-[calc(100dvh-110px)]"
    >
      <main className="flex flex-1 flex-col overflow-hidden rounded-none bg-cream sm:rounded-[28px] sm:border sm:border-[#F0D9CE] sm:shadow-[0_24px_60px_rgba(74,46,46,0.18)]">
        <div className="flex items-center gap-3 px-5 pb-3 pt-5">
          <div className="relative">
            <MiaAvatar state={avatarState} size={54} />
          </div>
          <div>
            <p className="text-[15px] font-bold leading-tight text-[#4A2E2E]">
              Mia
            </p>
            <p className="text-xs text-[#8A6A5F]">
              {busy ? "Thinking..." : "Mom's Interactive Assistant"}
            </p>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pb-5"
        >
          {messages.map((msg, i) => (
            <MessageBubble key={`${msg.role}-${i}`} message={msg} />
          ))}

          {streamingText && (
            <MessageBubble
              message={{ role: "assistant", content: streamingText }}
              streaming
            />
          )}

          <AnimatePresence mode="wait">
            {step === "category" ? (
              <motion.div
                key="picker"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.25 }}
                className="flex flex-col gap-2"
              >
                <p className="px-1 text-sm font-semibold text-[#4A2E2E]">
                  What would you like to talk about?
                </p>
                <CategoryPicker onSelect={selectCategory} />
              </motion.div>
            ) : (
              <motion.div
                key="chat"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col gap-3"
              >
                {categoryMeta && (
                  <motion.div
                    layoutId={`category-${categoryMeta.id}`}
                    className="flex w-fit items-center gap-1.5 self-start rounded-full border border-[#F0D9CE] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#4A2E2E]"
                  >
                    <span>{categoryMeta.emoji}</span>
                    <span>{categoryMeta.label}</span>
                  </motion.div>
                )}

                <FeedbackPrompt visible={showFeedback && !busy} onRate={rateAnswer} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="px-4 pb-4 pt-1">
          <ChatInput
            disabled={busy}
            onSend={(text) => void sendMessage(text)}
            placeholder={
              categoryMeta
                ? `Ask about ${categoryMeta.label.toLowerCase()}...`
                : "Ask Mia anything about parenting..."
            }
          />
        </div>
      </main>
    </div>
  );
}
