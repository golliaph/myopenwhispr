const MEETING_URL_PATTERN =
  /https?:\/\/[^\s<>"']*(?:zoom\.us\/j\/|meet\.google\.com\/|teams\.microsoft\.com\/l\/meetup-join|teams\.live\.com\/meet\/|\.webex\.com\/|chime\.aws\/|telemost\.360\.yandex\.ru\/j\/|telemost\.yandex\.ru\/j\/)[^\s<>"']*/i;

const YANDEX_CALENDAR_EVENT_PATTERN =
  /https?:\/\/[^\s<>"']*(?:calendar\.360\.yandex\.ru\/event|calendar\.yandex\.ru\/event)[^\s<>"']*/i;

const TELEMOST_JOIN_PATTERN =
  /^https?:\/\/(?:telemost\.360\.yandex\.ru|telemost\.yandex\.ru)\/j\//i;

function extractUrl(candidates, pattern) {
  if (!Array.isArray(candidates)) return null;
  for (const candidate of candidates) {
    const match = candidate?.match?.(pattern);
    if (match) return match[0].replace(/[),.;:!?]+$/, "");
  }
  return null;
}

export function getMeetingJoinUrl(event) {
  if (!event) return null;
  const hangoutLink = event.hangout_link?.trim();
  if (hangoutLink) return hangoutLink;
  if (!event.conference_data) return null;
  try {
    const data = JSON.parse(event.conference_data);
    const uri = data?.entryPoints
      ?.find((ep) => ep.entryPointType === "video" && ep.uri?.trim())
      ?.uri?.trim();
    return uri || null;
  } catch {
    return null;
  }
}

export function getCalendarEventUrl(event) {
  if (!event) return null;
  const htmlLink = event.html_link?.trim();
  return htmlLink || null;
}

// Finds a meeting link in loose text (EventKit has no structured conference
// data — Zoom/Meet/Teams/Webex/Telemost links live in url, location, or notes).
export function extractMeetingUrl(candidates) {
  return extractUrl(candidates, MEETING_URL_PATTERN);
}

export function extractYandexCalendarEventUrl(candidates) {
  return extractUrl(candidates, YANDEX_CALENDAR_EVENT_PATTERN);
}

export function isTelemostJoinUrl(url) {
  return typeof url === "string" && TELEMOST_JOIN_PATTERN.test(url.trim());
}
