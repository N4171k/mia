export type CategoryId = "general" | "sleep" | "nutrition" | "something-else";

export type AvatarState = "idle" | "thinking" | "speaking";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface SearchResult {
  title: string;
  url: string;
  content: string;
}
