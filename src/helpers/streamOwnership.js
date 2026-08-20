/**
 * ReasoningService holds one AbortController for the window. Every
 * useChatStreaming instance used to call cancelActiveStream() on unmount,
 * so leaving Notes aborted the Control Panel chat reply.
 */
function shouldAbortOwnedStream(activeOwnerId, requestedOwnerId) {
  if (requestedOwnerId == null) return true;
  return activeOwnerId === requestedOwnerId;
}

module.exports = { shouldAbortOwnedStream };
