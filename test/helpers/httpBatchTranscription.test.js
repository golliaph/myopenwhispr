const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../../src/helpers/httpBatchTranscription.js");

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

test("httpBatchAuthHeaders omits auth when there is no key", async () => {
  const { httpBatchAuthHeaders } = await load();
  assert.deepEqual(httpBatchAuthHeaders({ scheme: "bearer", keyRef: "custom" }, ""), {});
  assert.deepEqual(httpBatchAuthHeaders({ scheme: "azure-api-key" }, null), {});
});

test("httpBatchAuthHeaders uses Bearer or Azure api-key", async () => {
  const { httpBatchAuthHeaders } = await load();
  assert.deepEqual(httpBatchAuthHeaders({ scheme: "bearer" }, "sk-test"), {
    Authorization: "Bearer sk-test",
  });
  assert.deepEqual(httpBatchAuthHeaders({ scheme: "bearer" }, "Bearer sk-test"), {
    Authorization: "Bearer sk-test",
  });
  assert.deepEqual(httpBatchAuthHeaders({ scheme: "azure-api-key" }, "azure-key"), {
    "api-key": "azure-key",
  });
});

test("transcribeHttpBatchAudio posts WAV with model, language, and Bearer auth", async () => {
  const { transcribeHttpBatchAudio } = await load();
  const calls = [];
  const result = await transcribeHttpBatchAudio({
    endpoint: "https://asr.example.com/v1/audio/transcriptions",
    auth: { scheme: "bearer", keyRef: "custom" },
    apiKey: "sk-custom",
    model: "whisper-1",
    language: "en",
    buffer: Buffer.from("RIFF"),
    fetchFn: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ text: " hello there " });
    },
  });

  assert.equal(result.success, true);
  assert.equal(result.text, "hello there");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://asr.example.com/v1/audio/transcriptions");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.headers.Authorization, "Bearer sk-custom");
  assert.match(calls[0].init.headers["Content-Type"], /^multipart\/form-data; boundary=/);
  assert.equal(Buffer.isBuffer(calls[0].init.body), true);
  const body = calls[0].init.body.toString("utf8");
  assert.match(body, /name="model"/);
  assert.match(body, /whisper-1/);
  assert.match(body, /name="language"/);
  assert.match(body, /\ben\b/);
});

test("transcribeHttpBatchAudio uses Azure api-key and allows a missing key", async () => {
  const { transcribeHttpBatchAudio } = await load();
  const calls = [];
  await transcribeHttpBatchAudio({
    endpoint:
      "https://resource.cognitiveservices.azure.com/openai/deployments/my-whisper/audio/transcriptions",
    auth: { scheme: "azure-api-key", keyRef: "custom" },
    apiKey: "",
    model: "my-whisper",
    buffer: Buffer.from("RIFF"),
    fetchFn: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ text: "ok" });
    },
  });
  assert.equal(calls[0].init.headers.Authorization, undefined);
  assert.equal(calls[0].init.headers["api-key"], undefined);
  assert.match(calls[0].init.headers["Content-Type"], /^multipart\/form-data; boundary=/);

  calls.length = 0;
  await transcribeHttpBatchAudio({
    endpoint:
      "https://resource.cognitiveservices.azure.com/openai/deployments/my-whisper/audio/transcriptions",
    auth: { scheme: "azure-api-key", keyRef: "custom" },
    apiKey: "azure-secret",
    model: "my-whisper",
    buffer: Buffer.from("RIFF"),
    fetchFn: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ text: "ok" });
    },
  });
  assert.equal(calls[0].init.headers["api-key"], "azure-secret");
  assert.equal(calls[0].init.headers.Authorization, undefined);
});

test("transcribeHttpBatchAudio surfaces HTTP errors", async () => {
  const { transcribeHttpBatchAudio } = await load();
  await assert.rejects(
    () =>
      transcribeHttpBatchAudio({
        endpoint: "https://asr.example.com/v1/audio/transcriptions",
        auth: { scheme: "bearer" },
        apiKey: "sk",
        model: "whisper-1",
        buffer: Buffer.from("RIFF"),
        fetchFn: async () => jsonResponse({ error: "nope" }, { ok: false, status: 401 }),
      }),
    /custom API Error: 401/
  );
});

test("transcribeHttpBatchAudio omits language when it is unset or auto", async () => {
  const { transcribeHttpBatchAudio } = await load();
  for (const language of [undefined, "", "auto"]) {
    const calls = [];
    await transcribeHttpBatchAudio({
      endpoint: "https://asr.example.com/v1/audio/transcriptions",
      auth: { scheme: "bearer" },
      apiKey: "sk",
      model: "whisper-1",
      language,
      buffer: Buffer.from("RIFF"),
      fetchFn: async (_url, init) => {
        calls.push(init);
        return jsonResponse({ text: "ok" });
      },
    });
    const body = calls[0].body.toString("utf8");
    assert.equal(body.includes('name="language"'), false, `language=${language}`);
  }
});

test("resolveCustomMeetingBatchRoute builds an OpenAI-compatible transcription URL", async () => {
  const { resolveCustomMeetingBatchRoute } = await load();
  const route = await resolveCustomMeetingBatchRoute({
    model: "fast-whisper",
    baseUrl: "https://asr.example.com/v1",
    language: "ru",
  });
  assert.equal(route.transport, "http-batch");
  assert.equal(route.provider, "custom");
  assert.equal(route.endpoint, "https://asr.example.com/v1/audio/transcriptions");
  assert.equal(route.model, "fast-whisper");
  assert.equal(route.language, "ru");
  assert.deepEqual(route.auth, { scheme: "bearer", keyRef: "custom" });
});

test("resolveCustomMeetingBatchRoute drops auto language so Whisper can detect it", async () => {
  const { resolveCustomMeetingBatchRoute } = await load();
  const route = await resolveCustomMeetingBatchRoute({
    model: "fast-whisper",
    baseUrl: "https://asr.example.com/v1",
    language: "auto",
  });
  assert.equal(route.language, undefined);
});

test("resolveCustomMeetingBatchRoute fails closed on an empty or public-http URL", async () => {
  const { resolveCustomMeetingBatchRoute } = await load();
  await assert.rejects(
    () => resolveCustomMeetingBatchRoute({ model: "whisper-1", baseUrl: "" }),
    /Custom transcription endpoint is invalid/
  );
  await assert.rejects(
    () =>
      resolveCustomMeetingBatchRoute({
        model: "whisper-1",
        baseUrl: "http://public.example.com/v1",
      }),
    /Custom transcription endpoint is invalid/
  );
});
