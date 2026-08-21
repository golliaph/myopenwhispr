const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../../src/utils/languageSupport.ts");

test("appendLanguageInstruction adds the preferred-language context", async () => {
  const { appendLanguageInstruction } = await load();
  const prompt = appendLanguageInstruction("Clean these notes.", "ru");
  assert.match(prompt, /^Clean these notes\.\n\n/);
  assert.match(prompt, /preferred language is Russian/i);
  assert.match(prompt, /entire output in Russian/i);
});

test("appendLanguageInstruction keeps auto-detect and skips empty language", async () => {
  const { appendLanguageInstruction } = await load();
  assert.match(appendLanguageInstruction("Prompt.", "auto"), /auto-detect/);
  assert.equal(appendLanguageInstruction("Prompt.", null), "Prompt.");
  assert.equal(appendLanguageInstruction("Prompt.", undefined), "Prompt.");
  assert.equal(appendLanguageInstruction("Prompt.", ""), "Prompt.");
});
