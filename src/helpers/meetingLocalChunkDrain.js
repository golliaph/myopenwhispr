/**
 * Custom (and local) meeting STT transcribes 5s WAV clips. Stop must wait for
 * any in-flight HTTP call, then drain leftover PCM. A newer session generation
 * drops results that finish after that meeting has already ended.
 */

function isCurrentMeetingLocalGeneration(sessionGen, chunkGen) {
  return sessionGen === chunkGen;
}

function hasPendingMeetingLocalPcm(buffers) {
  return Boolean(buffers?.mic?.length || buffers?.system?.length);
}

async function drainMeetingLocalChunks({ waitInFlight, hasPendingPcm, transcribeAll }) {
  if (typeof waitInFlight === "function") {
    await waitInFlight();
  }
  while (hasPendingPcm()) {
    await transcribeAll();
  }
}

module.exports = {
  isCurrentMeetingLocalGeneration,
  hasPendingMeetingLocalPcm,
  drainMeetingLocalChunks,
};
