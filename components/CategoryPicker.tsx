"use client";

import { motion } from "framer-motion";
import { CATEGORIES } from "@/lib/categories";
import type { CategoryId } from "@/lib/types";

export function CategoryPicker({
  onSelect,
  disabled = false,
}: {
  onSelect: (id: CategoryId) => void;
  disabled?: boolean;
}) {
  return (
    <motion.div layout className="grid grid-cols-2 gap-3">
      {CATEGORIES.map((cat, i) => (
        <motion.button
          key={cat.id}
          layoutId={`category-${cat.id}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06 * i, duration: 0.3 }}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => onSelect(cat.id)}
          disabled={disabled}
          className="group flex cursor-pointer flex-col items-start gap-1.5 rounded-3xl border border-[#F5DDD3] bg-white p-4 text-left shadow-[0_6px_18px_rgba(74,46,46,0.07)] transition-colors hover:border-[#E86A7E] hover:bg-[#FFF3EF] disabled:cursor-not-allowed"
        >
          <motion.span
            className="text-2xl"
            whileHover={{ scale: 1.15, rotate: -8 }}
            transition={{ type: "spring", stiffness: 400, damping: 12 }}
          >
            {cat.emoji}
          </motion.span>
          <span className="text-[15px] font-semibold text-[#4A2E2E]">
            {cat.label}
          </span>
          <span className="text-xs leading-snug text-[#8A6A5F]">
            {cat.description}
          </span>
        </motion.button>
      ))}
    </motion.div>
  );
}
