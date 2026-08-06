import type { Metadata } from "next";
import { MiaChat } from "@/components/MiaChat";

export const metadata: Metadata = {
  title: "M.I.A. — Mom's Interactive Assistant",
  robots: { index: false, follow: false },
};

export default function MiaEmbedPage() {
  return (
    <div className="flex min-h-dvh items-stretch justify-center bg-cream sm:items-center sm:py-6">
      <MiaChat />
    </div>
  );
}
