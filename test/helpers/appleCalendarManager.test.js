const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");

const managerModulePath = require.resolve("../../src/helpers/appleCalendarManager.js");
const originalLoad = Module._load;

function loadManager() {
  delete require.cache[managerModulePath];
  Module._load = function loadWithElectronMock(request, parent, isMain) {
    if (request === "electron") {
      return { BrowserWindow: { getAllWindows: () => [] } };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    return require(managerModulePath);
  } finally {
    Module._load = originalLoad;
  }
}

test("an unexpected helper exit schedules a restart while Apple Calendar is connected", () => {
  const originalPlatform = process.platform;
  Object.defineProperty(process, "platform", { value: "darwin" });
  try {
    const AppleCalendarManager = loadManager();
    const databaseManager = {
      getAppleCalendars: () => [{ id: "calendar-1" }],
    };
    const manager = new AppleCalendarManager(databaseManager, {});
    const child = {};
    let restartCount = 0;
    manager._helperProcess = child;
    manager._scheduleHelperRestart = () => {
      restartCount += 1;
    };

    manager._onHelperGone(child);

    assert.equal(manager._helperProcess, null);
    assert.equal(restartCount, 1);
  } finally {
    Object.defineProperty(process, "platform", { value: originalPlatform });
  }
});

test("a deliberate stop prevents the exited child from scheduling a restart", () => {
  const AppleCalendarManager = loadManager();
  const databaseManager = {
    getAppleCalendars: () => [{ id: "calendar-1" }],
  };
  const manager = new AppleCalendarManager(databaseManager, {});
  const child = { kill: () => {} };
  let restartCount = 0;
  manager._helperProcess = child;
  manager._scheduleHelperRestart = () => {
    restartCount += 1;
  };

  manager.stop();
  manager._onHelperGone(child);

  assert.equal(restartCount, 0);
});

function appleEvent(overrides = {}) {
  return {
    id: "evt-1",
    calendar_id: "cal-1",
    title: "Sync",
    start: "2026-08-21T10:00:00Z",
    end: "2026-08-21T11:00:00Z",
    is_all_day: 0,
    status: "confirmed",
    url: null,
    location: null,
    notes_urls: [],
    attendees: [],
    ...overrides,
  };
}

test("_mapEvent stores Telemost as hangout_link and Yandex Calendar as html_link", () => {
  const AppleCalendarManager = loadManager();
  const manager = new AppleCalendarManager({}, {});

  const mapped = manager._mapEvent(
    appleEvent({
      url: "https://calendar.360.yandex.ru/event?event_id=abc",
      notes_urls: ["https://telemost.360.yandex.ru/j/12345678901234"],
    })
  );

  assert.equal(mapped.hangout_link, "https://telemost.360.yandex.ru/j/12345678901234");
  assert.equal(mapped.html_link, "https://calendar.360.yandex.ru/event?event_id=abc");
});

test("_mapEvent keeps a Yandex Calendar page as hangout_link when there is no Telemost join", () => {
  const AppleCalendarManager = loadManager();
  const manager = new AppleCalendarManager({}, {});

  const mapped = manager._mapEvent(
    appleEvent({
      url: "https://calendar.360.yandex.ru/event?event_id=abc",
    })
  );

  assert.equal(mapped.hangout_link, "https://calendar.360.yandex.ru/event?event_id=abc");
  assert.equal(mapped.html_link, null);
});

test("_mapEvent does not set html_link for Zoom or other meeting vendors", () => {
  const AppleCalendarManager = loadManager();
  const manager = new AppleCalendarManager({}, {});

  const mapped = manager._mapEvent(
    appleEvent({
      url: "https://zoom.us/j/123456789",
      notes_urls: ["https://calendar.360.yandex.ru/event?event_id=abc"],
    })
  );

  assert.equal(mapped.hangout_link, "https://zoom.us/j/123456789");
  assert.equal(mapped.html_link, null);
});
