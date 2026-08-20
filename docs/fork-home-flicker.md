# Home flicker and “Managed by your organization”

Personal-fork note for MyOpenWhispr. Do not copy this into upstream OpenWhispr docs.

Confirmed fixed in packaged **1.8.3-dk.5** (`dist/MyOpenWhispr.dmg`).

## Symptoms

On first launch of the signed-in control panel (Home):

- The **Transcriptions** column flashed empty / spinner / content (and calendar vs notes layout jumped earlier in the same investigation).
- Clicking the dictation control stacked **Managed by your organization** toasts and did not start recording.
- An OpenWhispr **Keychain** prompt appeared on early builds (later gone). An account **sign-in** prompt is expected and was not the bug.

`npm run dev` is the wrong way to verify this: it uses a different binary, `userData`, and TCC identity than the packaged `.app`.

## What was going on

Several independent bugs stacked. The last one is what still remounted Home after the UI and Keychain fixes.

### 1. Home layout remounted on calendar state

`HistoryView` gated the two-column layout on calendar `isConnected`. Apple EventKit flipping connected/loading unmounted the transcriptions DOM, which looked like flicker and made clicks miss.

**Fix:** always render the two-column Home layout; `useUpcomingEvents` shows a spinner only on the first fetch.

### 2. Keychain blocked the main process

`src/helpers/secretCrypto.js` used Keychain service `OpenWhispr`, so the fork asked for the official app’s item. The OS dialog stalled main-process IPC (`getTranscriptions`), and the column flashed loading/empty.

**Fix:** service name is `MyOpenWhispr`. Official OpenWhispr and this fork keep separate Keychain items.

### 3. Transcriptions loader ran more than once

Control Panel re-ran `initializeTranscriptions` when `t` / callback identity changed, which put the spinner back over an already-loaded list.

**Fix:** load transcriptions once on mount (empty dependency list).

### 4. Org policy fail-closed (the remaining flicker)

The control panel **unmounts** while workspace policy is `loading`. Signed-in users hit official `api.openwhispr.com/api/workspace-policy`. Fail-closed rules then deny dictation (`Managed by your organization`) and, on every retry (window focus, 5‑minute refresh, auth reconciliation), set status back to `loading` — Home remounts, transcriptions show **Loading...** again.

Two version issues made that fetch fail or deny every time:

| Mechanism | Effect |
| --- | --- |
| Package version `1.8.3-dk.N` is not canonical `x.y.z` | Policy request headers threw; status became `error`; next fetch set `loading` again |
| Even a successful **managed** policy | `minAppVersion` compared `1.8.3-dk.N` as older than `1.8.3`, so actions stayed denied |

`toCanonicalAppVersion` strips `-dk.N` for those headers and comparisons. That was necessary but **not sufficient**: this binary is not an org-managed OpenWhispr install, yet the official account still returned a fail-closed / managed verdict.

**Fix that stopped the remaining flicker:** disable org workspace policy for the fork.

- `DISABLE_ORG_POLICY` in `src/helpers/orgPolicy.js`
- `isOrgPolicyDisabled: () => true` in `preload.js` (sandbox cannot require the helper)
- `policyStore` treats the session as **unmanaged** and does not `suspendPolicy` into `loading`
- `workspacePolicyManager` skips `/api/workspace-policy` when `disableOrgPolicy` is set
- `AppRouter` does not wait on policy when it is disabled

Local dictation no longer depends on org allowlists. Cloud sign-in and note sync still use the same OpenWhispr account.

## Notes from standard OpenWhispr

Seeing the same notes as the official app is expected after sign-in: they sync from the OpenWhispr cloud account, not from the official app’s `userData`.

| Data | Shared? |
| --- | --- |
| Cloud notes (signed-in account) | Yes |
| Model cache `~/.cache/openwhispr/` | Yes (intentional) |
| macOS `userData` / SQLite / Keychain | No — `app.setName('MyOpenWhispr')` and Keychain service `MyOpenWhispr` |

## How to retest

1. Quit every old copy (Dock included). Replace `/Applications/MyOpenWhispr.app` if a previous DMG was copied there.
2. Open `dist/MyOpenWhispr.dmg` (always that filename; rebuilds overwrite it).
3. Home should stay put: no transcriptions spinner loop, no org toasts on dictation.
4. About / version inside the app should read `1.8.3-dk.N` (currently dk.5+).
