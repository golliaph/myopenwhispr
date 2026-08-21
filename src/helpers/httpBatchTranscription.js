const transcriptionProviderBaseUrls = () =>
  require("../models/modelRegistryData.json").transcriptionProviders;

function httpBatchAuthHeaders(auth, apiKey) {
  const key = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!key) return {};
  if (auth?.scheme === "azure-api-key") return { "api-key": key };
  const token = key.replace(/^Bearer\s+/i, "");
  return { Authorization: `Bearer ${token}` };
}

function buildMultipartBody(fileBuffer, fileName, contentType, fields = {}) {
  const boundary = `----OpenWhispr${Date.now()}`;
  const parts = [];

  parts.push(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${fileName}"\r\n` +
      `Content-Type: ${contentType}\r\n\r\n`
  );
  parts.push(fileBuffer);
  parts.push("\r\n");

  for (const [name, value] of Object.entries(fields)) {
    if (value != null && value !== "") {
      parts.push(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="${name}"\r\n\r\n` +
          `${value}\r\n`
      );
    }
  }

  parts.push(`--${boundary}--\r\n`);
  const bodyParts = parts.map((p) => (typeof p === "string" ? Buffer.from(p) : p));
  return { body: Buffer.concat(bodyParts), boundary };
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

  const fields = {};
  if (model) fields.model = model;
  if (language && language !== "auto") fields.language = language;
  const { body, boundary } = buildMultipartBody(buffer, fileName, contentType, fields);
  const headers = {
    "Content-Type": `multipart/form-data; boundary=${boundary}`,
    ...httpBatchAuthHeaders(auth, apiKey),
  };

  const response = await fetchFn(endpoint, {
    method: "POST",
    headers,
    body,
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
  buildMultipartBody,
  resolveCustomMeetingBatchRoute,
  transcribeHttpBatchAudio,
};
