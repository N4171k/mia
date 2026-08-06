"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

export function FeedbackPrompt({
  visible,
  onRate,
}: {
  visible: boolean;
  onRate: (rating: "up" | "down") => void;
}) {
  const [given, setGiven] = useState<"up" | "down" | null>(null);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          className="flex items-center gap-2 pl-10 text-[13px] text-[#8A6A5F]"
        >
          {given ? (
            <span className="text-[#4A2E2E]">
              {given === "up"
                ? "Yay! Thank you — this helps Mia get better for you. 💛"
                : "Thank you for the feedback — I'll pass it along."}
            </span>
          ) : (
            <>
              <span>Was this helpful?</span>
              <button
                type="button"
                aria-label="Helpful"
                onClick={() => {
                  setGiven("up");
                  onRate("up");
                }}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-[#FFF0EA] text-base transition-transform hover:scale-110 hover:bg-[#FFE3D8]"
              >
                👍
              </button>
              <button
                type="button"
                aria-label="Not helpful"
                onClick={() => {
                  setGiven("down");
                  onRate("down");
                }}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-[#FFF0EA] text-base transition-transform hover:scale-110 hover:bg-[#FFE3D8]"
              >
                👎
              </button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
