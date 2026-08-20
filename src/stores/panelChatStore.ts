import { create } from "zustand";
import type { Message } from "../components/chat/types";

type MessagesUpdater = Message[] | ((prev: Message[]) => Message[]);

interface PanelChatState {
  messages: Message[];
  conversationId: number | null;
  isNewChat: boolean;
  setMessages: (update: MessagesUpdater) => void;
  setConversationId: (conversationId: number | null) => void;
  setIsNewChat: (isNewChat: boolean) => void;
}

export const usePanelChatStore = create<PanelChatState>()((set, get) => ({
  messages: [],
  conversationId: null,
  isNewChat: true,
  setMessages: (update) =>
    set({
      messages: typeof update === "function" ? update(get().messages) : update,
    }),
  setConversationId: (conversationId) => set({ conversationId }),
  setIsNewChat: (isNewChat) => set({ isNewChat }),
}));
