"use client";

import { motion } from "framer-motion";
import type { AvatarState } from "@/lib/types";

const BLINK = {
  scaleY: [1, 1, 0.08, 1],
  transition: { duration: 4.2, times: [0, 0.88, 0.92, 1], repeat: Infinity },
};

function SoundWaves() {
  return (
    <div className="absolute -right-4 top-1/2 flex -translate-y-1/2 items-end gap-[3px]">
      {[0, 1, 2, 3].map((i) => (
        <motion.span
          key={i}
          className="w-[4px] rounded-full bg-[#E86A7E]"
          style={{ height: 8 + i * 3 }}
          animate={{ scaleY: [0.4, 1.2, 0.5, 1, 0.4] }}
          transition={{
            duration: 0.9,
            repeat: Infinity,
            delay: i * 0.12,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

function ThinkingDots() {
  return (
    <div className="absolute -top-3 left-1/2 flex -translate-x-1/2 gap-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-2 w-2 rounded-full bg-[#E86A7E]/70"
          animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: i * 0.18,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

export function MiaAvatar({
  state,
  size = 96,
}: {
  state: AvatarState;
  size?: number;
}) {
  const eyesUp = state === "thinking";

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      aria-label={`M.I.A. avatar — ${state}`}
    >
      <motion.div
        className="absolute inset-0"
        animate={state === "thinking" ? { y: 0 } : { y: [0, -3, 0] }}
        transition={
          state === "thinking"
            ? undefined
            : { duration: 3.2, repeat: Infinity, ease: "easeInOut" }
        }
      >
        <svg
          viewBox="0 0 100 100"
          width={size}
          height={size}
          className="drop-shadow-[0_8px_16px_rgba(232,106,126,0.35)]"
        >
          <defs>
            <linearGradient id="mia-skin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFC9B6" />
              <stop offset="100%" stopColor="#F59B8A" />
            </linearGradient>
            <linearGradient id="mia-hair" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8C5A45" />
              <stop offset="100%" stopColor="#6E4433" />
            </linearGradient>
          </defs>

          <ellipse cx="50" cy="86" rx="26" ry="7" fill="#E86A7E" opacity="0.18" />

          <path
            d="M50 8 C30 8 16 22 16 42 C16 60 24 72 38 80 L50 88 L62 80 C76 72 84 60 84 42 C84 22 70 8 50 8 Z"
            fill="url(#mia-skin)"
          />

          <path
            d="M50 12 C38 12 30 16 25 24 C35 20 45 18 50 18 C55 18 65 20 75 24 C70 16 62 12 50 12 Z"
            fill="url(#mia-hair)"
          />

          <ellipse cx="50" cy="30" rx="16" ry="5" fill="url(#mia-hair)" opacity="0.9" />

          <circle cx="26" cy="62" r="7" fill="#F58F7C" opacity="0.55" />
          <circle cx="74" cy="62" r="7" fill="#F58F7C" opacity="0.55" />

          <g transform={eyesUp ? "translate(0,-3)" : undefined}>
            <motion.ellipse
              cx="38"
              cy="52"
              rx="7"
              ry="8.5"
              fill="#4A2E2E"
              animate={BLINK}
              style={{ originY: 0.8 }}
            />
            <motion.ellipse
              cx="62"
              cy="52"
              rx="7"
              ry="8.5"
              fill="#4A2E2E"
              animate={BLINK}
              style={{ originY: 0.8 }}
            />
            <circle cx="38" cy="52" r="2.6" fill="#FFF7F2" />
            <circle cx="62" cy="52" r="2.6" fill="#FFF7F2" />
          </g>

          {state === "idle" && (
            <motion.path
              d="M40 70 Q50 78 60 70"
              stroke="#4A2E2E"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
              animate={{ d: ["M40 70 Q50 78 60 70", "M40 72 Q50 80 60 72"] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            />
          )}

          {state === "thinking" && (
            <motion.ellipse
              cx="50"
              cy="73"
              rx="6"
              ry="4.5"
              fill="#4A2E2E"
              animate={{ rx: [6, 7, 6], ry: [4.5, 5.5, 4.5] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            />
          )}

          {state === "speaking" && (
            <motion.ellipse
              cx="50"
              cy="72"
              rx="8"
              fill="#4A2E2E"
              animate={{ ry: [5, 10, 5] }}
              transition={{ duration: 0.35, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
        </svg>
      </motion.div>

      {state === "thinking" && <ThinkingDots />}
      {state === "speaking" && <SoundWaves />}
    </div>
  );
}
