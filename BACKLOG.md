# Rival64 product backlog

See [implemented changes](CHANGELOG.md). This page tracks open work and validation.

## Play and reliability

- Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for a shared broker. Test delivery across production regions and fallback during broker outages. Until configured, servers watch room revisions.
- Measure clock drift, tap latency, packet loss, round trips, reconnect and prolonged outages on physical phones. Failed refreshes measure requests, not packet loss. Compare displayed queue estimates with real wait times across clock pools.
- Verify broadcasts, reconnect and tournament refresh on independent devices. Validate online Chess960 with full-length games on independent devices.

## Fair play and community

- Assign two trusted, independent account IDs through RIVAL64_MODERATORS. Run Import historical reports from the staff queue and reconcile counts. Audit blocking across tournaments, guest seats and simultaneous requests.
- Extend in-app friend activity and calendar reminders with granular push controls. Validate league promotion pacing with real participation. Load-test the active game index and reconcile abandoned rooms.

## Coaching

- Calibrate grades and sacrifice detection on annotated games. Verify live tablebase responses for every endgame and offer narration beyond device text-to-speech.
- Expand the seven-day report beyond 24 game records with deeper engine analysis. Validate style imitation with larger samples and track recall across transposed move orders. Sync custom practice collections across signed-in devices.

## Accessibility and mobile

- Complete dynamic messages, lessons and screen translations. Audit all color themes and test screen readers and keyboard navigation on real devices.
- Verify native friend matches, restoration, Google sign-in, offline behavior and touch on Android and iPhone. Verify the new native account matchmaking and rating screens on hardware. Configure signed builds and release through TestFlight, App Store and Google Play.
