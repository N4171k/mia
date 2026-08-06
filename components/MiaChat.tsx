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
    setShowFeedback(false);
  };

  const categoryMeta = category ? getCategory(category) : null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="mb-4 h-[600px] w-[380px] max-h-[80vh] w-[calc(100vw-3rem)] overflow-hidden rounded-2xl bg-white/90 backdrop-blur-md shadow-2xl ring-1 ring-black/5 flex flex-col"
          >
            <header className="relative z-10 flex items-center gap-3 border-b border-[#F0D9CE]/50 bg-white/80 px-5 pb-4 pt-5 backdrop-blur-xl">
              <div className="relative">
                <MiaAvatar state={avatarState} size={54} />
                <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-[#4ADE80] shadow-[0_0_10px_rgba(74,222,128,0.5)]" />
              </div>
              <div>
                <p className="text-[15px] font-bold leading-tight text-[#4A2E2E]">
                  Mia
                </p>
                <p className="text-xs text-[#8A6A5F]">
                  {busy ? "Thinking…" : "Mom's Interactive Assistant"}
                </p>
              </div>
              <motion.button
                whileHover={{ scale: 1.05, rotate: 90 }}
                whileTap={{ scale: 0.95 }}
                onClick={onClose}
                className="ml-auto p-2 rounded-full hover:bg-[#F0D9CE]/50 transition-colors"
                aria-label="Close chat"
              >
                <svg className="h-4 w-4 text-[#8A6A5F]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </motion.button>
            </header>

            <div
              ref={scrollRef}
              className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pb-5 pt-4"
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
                    <p className="flex items-center gap-2 px-1 text-sm font-semibold text-[#4A2E2E]">
                      <span className="text-base">💬</span>
                      What would you like to talk about?
                    </p>
                    <CategoryPicker onSelect={selectCategory} />
                  </motion.div>
                ) : (
                  <motion.div
                    key="chat"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col gap-4"
                  >
                    {categoryMeta && (
                      <motion.div
                        layoutId={`category-${categoryMeta.id}`}
                        className="flex w-fit items-center gap-1.5 self-start rounded-full border border-[#E86A7E]/25 bg-white/95 px-3 py-1.5 text-[13px] font-semibold text-[#4A2E2E] shadow-[0_4px_12px_rgba(74,46,46,0.08)] backdrop-blur"
                      >
                        <span>{categoryMeta.emoji}</span>
                        <span>{categoryMeta.label}</span>
                      </motion.div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="relative z-10 px-4 pb-4 pt-2">
              <ChatInput
                disabled={busy}
                onSend={(text) => void sendMessage(text)}
                placeholder={
                  categoryMeta
                    ? `Ask about ${categoryMeta.label.toLowerCase()}...`
                    : "Ask Mia anything about parenting..."
                }
              />
              <p className="mt-3 text-center text-[11px] font-medium tracking-wide text-[#B99B8F]">
                Mia may make mistakes — always double-check important info.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => { if (isOpen) onClose(); else setStep("category"); }}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E86A7E] text-white shadow-lg transition-colors hover:bg-[#D15268]"
      >
        {isOpen ? (
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
            <path d="M20.2 6H14.8C14.4 4.8 13.3 4 12 4c-1.3 0-2.4.8-2.8 2H3.8C2.8 6 2 7.2 2 8.6v10.8C2 20.8 3.8 22 5.8 22h12.4c1.9 0 3.8-1.2 3.8-3.4V8.6c0-1.4-.8-2.6-2-2.6zm-2.7 6.2c0 .5-.4.9-.9.9s-.9-.4-.9-.9v-2.5l-2.3 2.3c-.5.5-1.3.5-1.8 0-.5-.5-.5-1.3 0-1.8l2.3-2.3h-2.5c-.5 0-.9-.4-.9-.9s.4-.9.9-.9h4.5c.5 0 .9.4.9.9v4.5c0 .5-.4.9-.9.9z" />
          </svg>
        )}
      </motion.button>
    </div>
  );
}