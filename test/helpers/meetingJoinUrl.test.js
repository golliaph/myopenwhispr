const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../../src/helpers/meetingJoinUrl.js");

test("prefers hangout_link when present", async () => {
  const { getMeetingJoinUrl } = await load();
  const event = {
    hangout_link: "https://meet.google.com/abc-defg-hij",
    conference_data: JSON.stringify({
      entryPoints: [{ entryPointType: "video", uri: "https://zoom.us/j/123" }],
    }),
  };
  assert.equal(getMeetingJoinUrl(event), "https://meet.google.com/abc-defg-hij");
});

test("falls back to the video entry point in conference_data", async () => {
  const { getMeetingJoinUrl } = await load();
  const event = {
    conference_data: JSON.stringify({
      entryPoints: [
        { entryPointType: "phone", uri: "tel:+15551234567" },
        { entryPointType: "video", uri: "https://zoom.us/j/123" },
      ],
    }),
  };
  assert.equal(getMeetingJoinUrl(event), "https://zoom.us/j/123");
});

test("returns null without a video entry point", async () => {
  const { getMeetingJoinUrl } = await load();
  const event = {
    conference_data: JSON.stringify({
      entryPoints: [{ entryPointType: "phone", uri: "tel:+15551234567" }],
    }),
  };
  assert.equal(getMeetingJoinUrl(event), null);
});

test("returns null for malformed conference_data", async () => {
  const { getMeetingJoinUrl } = await load();
  assert.equal(getMeetingJoinUrl({ conference_data: "not json" }), null);
});

test("returns null for missing event or links", async () => {
  const { getMeetingJoinUrl } = await load();
  assert.equal(getMeetingJoinUrl(null), null);
  assert.equal(getMeetingJoinUrl({}), null);
});

test("extractMeetingUrl matches known meeting vendors", async () => {
  const { extractMeetingUrl } = await load();
  const urls = [
    "https://zoom.us/j/123456789",
    "https://us02web.zoom.us/j/123456789?pwd=abc",
    "https://meet.google.com/abc-defg-hij",
    "https://teams.microsoft.com/l/meetup-join/19%3ameeting_x/0",
    "https://teams.live.com/meet/9876543210",
    "https://company.webex.com/meet/jdoe",
    "https://chime.aws/1234567890",
    "https://telemost.360.yandex.ru/j/12345678901234",
    "https://telemost.yandex.ru/j/abcdEFGH",
  ];
  for (const url of urls) {
    assert.equal(extractMeetingUrl([url]), url);
  }
});

test("extractMeetingUrl finds a link inside a location string", async () => {
  const { extractMeetingUrl } = await load();
  assert.equal(
    extractMeetingUrl(["Join here: https://meet.google.com/abc-defg-hij (passcode 42)"]),
    "https://meet.google.com/abc-defg-hij"
  );
  assert.equal(
    extractMeetingUrl(["Zoom: https://zoom.us/j/123456789, dial-in below"]),
    "https://zoom.us/j/123456789"
  );
});

test("extractMeetingUrl returns the first matching candidate", async () => {
  const { extractMeetingUrl } = await load();
  assert.equal(
    extractMeetingUrl([
      null,
      "Conference Room 4B",
      "https://zoom.us/j/111",
      "https://meet.google.com/zzz",
    ]),
    "https://zoom.us/j/111"
  );
});

test("extractMeetingUrl returns null when nothing matches", async () => {
  const { extractMeetingUrl } = await load();
  assert.equal(extractMeetingUrl([]), null);
  assert.equal(extractMeetingUrl(null), null);
  assert.equal(extractMeetingUrl(undefined), null);
  assert.equal(extractMeetingUrl("not an array"), null);
  assert.equal(extractMeetingUrl([null, undefined, ""]), null);
  assert.equal(extractMeetingUrl(["Conference Room 4B", "https://example.com/agenda"]), null);
  assert.equal(extractMeetingUrl(["https://calendar.360.yandex.ru/event?event_id=abc"]), null);
});

test("extractYandexCalendarEventUrl finds Yandex Calendar event pages", async () => {
  const { extractYandexCalendarEventUrl } = await load();
  assert.equal(
    extractYandexCalendarEventUrl(["https://calendar.360.yandex.ru/event?event_id=abc"]),
    "https://calendar.360.yandex.ru/event?event_id=abc"
  );
  assert.equal(
    extractYandexCalendarEventUrl([
      "Open: https://calendar.yandex.ru/event?event_id=xyz (details)",
    ]),
    "https://calendar.yandex.ru/event?event_id=xyz"
  );
  assert.equal(
    extractYandexCalendarEventUrl(["https://telemost.360.yandex.ru/j/12345678901234"]),
    null
  );
  assert.equal(extractYandexCalendarEventUrl(null), null);
});

test("isTelemostJoinUrl matches Telemost join links only", async () => {
  const { isTelemostJoinUrl } = await load();
  assert.equal(isTelemostJoinUrl("https://telemost.360.yandex.ru/j/12345678901234"), true);
  assert.equal(isTelemostJoinUrl("  https://telemost.yandex.ru/j/abcdEFGH  "), true);
  assert.equal(isTelemostJoinUrl("https://calendar.360.yandex.ru/event?event_id=abc"), false);
  assert.equal(isTelemostJoinUrl("https://zoom.us/j/123456789"), false);
  assert.equal(isTelemostJoinUrl(null), false);
  assert.equal(isTelemostJoinUrl(""), false);
});

test("getCalendarEventUrl reads html_link", async () => {
  const { getCalendarEventUrl } = await load();
  assert.equal(
    getCalendarEventUrl({
      html_link: "  https://calendar.360.yandex.ru/event?event_id=abc  ",
    }),
    "https://calendar.360.yandex.ru/event?event_id=abc"
  );
  assert.equal(getCalendarEventUrl({ html_link: "   " }), null);
  assert.equal(getCalendarEventUrl({}), null);
  assert.equal(getCalendarEventUrl(null), null);
});

test("getMeetingJoinUrl trims hangout_link and skips whitespace-only links", async () => {
  const { getMeetingJoinUrl } = await load();

  const eventWithSpace = {
    hangout_link: "  https://meet.google.com/abc-defg-hij  ",
  };
  assert.equal(getMeetingJoinUrl(eventWithSpace), "https://meet.google.com/abc-defg-hij");

  const eventWithWhitespaceOnly = {
    hangout_link: "   ",
    conference_data: JSON.stringify({
      entryPoints: [{ entryPointType: "video", uri: " https://zoom.us/j/123 " }],
    }),
  };
  assert.equal(getMeetingJoinUrl(eventWithWhitespaceOnly), "https://zoom.us/j/123");
});
