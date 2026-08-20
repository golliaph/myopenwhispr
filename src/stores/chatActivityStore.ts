import { create } from "zustand";
import type { AgentState } from "../components/chat/types";

const BUSY_STATES: ReadonlySet<AgentState> = new Set([
  "listening",
  "transcribing",
  "thinking",
  "streaming",
  "tool-executing",
]);

export function isChatAgentBusy(state: AgentState): boolean {
  return BUSY_STATES.has(state);
}

interface ChatActivityState {
  agentState: AgentState;
  setAgentState: (agentState: AgentState) => void;
}

export const useChatActivityStore = create<ChatActivityState>()((set) => ({
  agentState: "idle",
  setAgentState: (agentState) => set({ agentState }),
}));
