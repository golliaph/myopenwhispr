const transcriptionProviderBaseUrls = () =>
  require("../models/modelRegistryData.json").transcriptionProviders;

function httpBatchAuthHeaders(auth, apiKey) {
  if (!apiKey) return {};
  if (auth?.scheme === "azure-api-key") return { "api-key": apiKey };
  return { Authorization: `Bearer ${apiKey}` };
}

async function resolveCustomMeetingBatchRoute(options = {}) {
  const { resolveTranscriptionRoute } = await import("./transcriptionRoute.ts");
  const language =
    options.language && options.language !== "auto" ? options.language.split("-")[0] : undefined;
  const route = resolveTranscriptionRoute({
    settings: {
      transcriptionMode: "providers",
      cloudTranscriptionProvider: "custom",
      cloudTranscriptionModel: options.model,
      cloudTranscriptionBaseUrl: options.baseUrl,
      preferredLanguage: language,
    },
    providers: transcriptionProviderBaseUrls(),
    request: { model: options.model, effectiveLanguage: language },
  });
  if (route.transport === "error") {
    const err = new Error(route.message);
    if (route.code) err.code = route.code;
    if (route.messageKey) err.messageKey = route.messageKey;
    throw err;
  }
  if (route.transport !== "http-batch") {
    throw new Error("Custom Note Recording endpoint is not a batch transcription API");
  }
  return route;
}

async function transcribeHttpBatchAudio({
  endpoint,
  auth,
  apiKey,
  model,
  language,
  buffer,
  fileName = "audio.wav",
  contentType = "audio/wav",
  fetchFn,
} = {}) {
  if (typeof fetchFn !== "function") {
    throw new Error("fetchFn is required");
  }
  if (!endpoint) {
    throw new Error("Custom transcription endpoint is missing");
  }

  const formData = new FormData();
  formData.append("file", new Blob([buffer], { type: contentType }), fileName);
  if (model) formData.append("model", model);
  if (language) formData.append("language", language);

  const response = await fetchFn(endpoint, {
    method: "POST",
    headers: httpBatchAuthHeaders(auth, apiKey),
    body: formData,
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`custom API Error: ${response.status} ${errorText}`);
  }
  const data = await response.json();
  const text = (data?.text || "").trim();
  return { success: Boolean(text), text };
}

module.exports = {
  httpBatchAuthHeaders,
  resolveCustomMeetingBatchRoute,
  transcribeHttpBatchAudio,
};
