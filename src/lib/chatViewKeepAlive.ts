/**
 * ChatView stores messages and the in-flight stream in component state.
 * Unmounting it (Control Panel nav) aborts the request and drops the reply.
 * Keep it mounted after the first visit; unmount only when agent access is revoked.
 */
export function shouldKeepChatViewMounted({
  hasMounted,
  activeViewIsChat,
  agentAllowed,
}: {
  hasMounted: boolean;
  activeViewIsChat: boolean;
  agentAllowed: boolean;
}): boolean {
  if (!agentAllowed) return false;
  return hasMounted || activeViewIsChat;
}
