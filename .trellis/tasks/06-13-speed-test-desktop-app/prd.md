# NetStatus speed test desktop app

## Goal

Build a lightweight Windows `.exe` network testing tool that feels fast, calm, and native. The app should answer one question first: "How good does the network feel right now?" It should combine latency, download throughput, and relay/proxy route performance into a clear gauge-driven dashboard, while keeping detailed history available without cluttering the main experience.

## Product Philosophy

The interaction model should follow a Jobs-style product lens:

* One primary action per screen.
* The main value appears in the first second.
* Numbers are large, readable, and emotionally clear.
* Advanced details are available, but never compete with the core result.
* Motion should explain state, not decorate the app.
* Defaults should be good enough that a non-technical user does not need to configure anything.

## UX Concept

The first screen is a single network-feel dashboard:

* A large semicircular gauge inspired by Fear & Greed index dashboards.
* The gauge score is `0-100`, called the Network Feel Index.
* The pointer animates from rest into the measured score after each test.
* The gauge uses calm, non-alarming bands:
  * `0-24` Poor
  * `25-49` Unstable
  * `50-74` Usable
  * `75-89` Smooth
  * `90-100` Excellent
* The center shows the current score and a short human label, for example `82 Smooth`.
* Under the gauge, show three supporting metrics:
  * Page latency
  * Download speed
  * Relay/proxy route speed
* A single primary button starts the test.

History is a secondary surface:

* Each completed test is saved locally.
* History shows score, latency, download speed, relay speed, timestamp, and tested profile.
* A compact trend line shows whether the network is improving or degrading.
* Users can compare today's results with previous sessions.
* History should be filterable by test type: all, page latency, download, relay.

Settings are tertiary:

* Manage common websites used for latency checks.
* Manage download test endpoints.
* Manage relay/proxy endpoints.
* Choose whether tests run manually only or also as scheduled checks.
* Export history as CSV or JSON.

## Requirements

* Ship as a Windows `.exe`.
* Use a lightweight desktop stack, with Tauri 2 as the preferred baseline.
* Avoid Electron due to app size and runtime overhead.
* Provide a main dashboard with a gauge-style Network Feel Index.
* Animate the gauge pointer after a test finishes.
* Test common page latency against a default set of websites.
* Test download throughput against one or more configurable endpoints.
* Test relay/proxy route speed against configurable relay targets.
* Persist local test history.
* Provide a history view with trend and comparison.
* Provide a restrained, native-feeling UI suitable for repeated daily use.
* Handle offline, timeout, DNS failure, and partial-test failure states clearly.

## Acceptance Criteria

* [ ] The app can be launched as a Windows desktop app.
* [ ] The main screen presents one primary "Start Test" action.
* [ ] Running a test updates the Network Feel Index gauge.
* [ ] Gauge pointer animation is smooth and respects reduced-motion settings.
* [ ] Page latency results include per-site timing and an aggregate score.
* [ ] Download results include Mbps and test duration.
* [ ] Relay results include latency and throughput/route quality where possible.
* [ ] Completed results are written to local history.
* [ ] History can be opened from the main screen without leaving the app flow.
* [ ] Users can export history.
* [ ] Failure states do not crash the app and explain which test failed.
* [ ] Build scripts can produce a Windows `.exe` installer or portable binary.

## Technical Approach

Recommended stack:

* Desktop shell: Tauri 2
* Frontend: React + TypeScript + Vite
* Styling: Tailwind or scoped CSS modules, with a small token system
* Native/core logic: Rust commands exposed through Tauri IPC
* Local data: SQLite via Rust, or Tauri app data directory with a typed local database layer
* Charts/gauge: custom SVG or Canvas component in React, backed by typed test result data

Why this shape:

* Tauri gives a small Windows package and uses the system WebView.
* React keeps the UI iteration loop fast.
* Rust is suitable for network timing, filesystem storage, and reliable packaging.
* Local-first history avoids account/login complexity.

Native-feel guidance:

* T3 - adopt the platform; do not compete with it. Use system window behavior, font smoothing, focus, file dialogs, and tray conventions where possible.
* T4 - performance is a property of perception. Optimize launch, first paint, and test feedback before micro-optimizing memory.
* T6 - cross boundaries intentionally. Batch test results from Rust to the UI instead of streaming noisy per-millisecond IPC.

## Visual Direction

Design read:

* Product type: lightweight network utility.
* Audience: users who need quick confidence in their network quality.
* Vibe: Apple-like restraint, precise instrument, soft motion.
* Dial values: design variance `5`, motion intensity `5`, visual density `4`.

Interface rules:

* No landing page.
* No decorative cards nested inside cards.
* No marketing copy in the app chrome.
* No purple-blue AI gradient theme.
* Prefer true neutrals with one status accent system.
* Use icons for navigation and utility actions.
* Keep the primary dashboard readable at a glance from normal laptop distance.

Gauge animation:

* Initial state rests at zero with subtle idle breathing on the active arc only.
* During test, the pointer performs a controlled scan to communicate measurement.
* On completion, the pointer eases into the final score with a slight settle.
* If reduced motion is enabled, jump directly to the final state with a short opacity change.

## MVP Scope

In scope:

* Tauri app scaffold.
* Main dashboard.
* Gauge score component.
* Manual full test run.
* Page latency checks.
* Download speed check.
* Relay/proxy target check.
* Local history persistence.
* History view.
* Basic settings for endpoints.
* Windows build output.

Out of scope for the first version:

* Cloud sync.
* User accounts.
* Public sharing pages.
* Mobile app.
* Full background monitoring service.
* Advanced traceroute visualization.
* Multi-language UI unless requested later.

## Open Questions

* Should the first MVP be a manual tester only, or should it also include scheduled background testing with tray notifications?

## Technical Notes

* User wants an `.exe` network speed testing tool.
* User prefers lightweight desktop technology and explicitly does not want Electron.
* Reference apps `farion1231/cc-switch` and `VkRainB/ccMesh` are Tauri-based.
* User wants history records.
* User wants a gauge/dashboard animation inspired by Fear & Greed style pointer dashboards.
* Current repository is effectively greenfield after Trellis/bootstrap setup.
