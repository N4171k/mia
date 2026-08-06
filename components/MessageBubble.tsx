"use client";

import { motion } from "framer-motion";
import type { ChatMessage } from "@/lib/types";
import { MiaAvatar } from "./MiaAvatar";

export function MessageBubble({
  message,
  streaming = false,
}: {
  message: ChatMessage;
  streaming?: boolean;
}) {
  const isUser = message.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={`flex items-end gap-2 ${isUser ? "flex-row-reverse" : ""}`}
    >
      {!isUser && <MiaAvatar state={streaming ? "speaking" : "idle"} size={30} />}

      <div
        className={`max-w-[82%] whitespace-pre-wrap break-words rounded-3xl px-4 py-3 text-[14.5px] leading-relaxed ${
          isUser
            ? "rounded-br-lg bg-[#E86A7E] text-white shadow-[0_6px_18px_rgba(232,106,126,0.3)]"
            : "rounded-bl-lg border border-[#F0D9CE] bg-white text-[#4A2E2E] shadow-[0_4px_14px_rgba(74,46,46,0.06)]"
        }`}
      >
        {message.content}
        {streaming && (
          <motion.span
            className="ml-0.5 inline-block h-[14px] w-[2px] translate-y-[2px] bg-[#E86A7E]"
            animate={{ opacity: [1, 0.2, 1] }}
            transition={{ duration: 0.8, repeat: Infinity }}
          />
        )}
      </div>
    </motion.div>
  );
}
