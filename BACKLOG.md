# Rival64 product backlog

See [implemented changes](CHANGELOG.md). This page tracks open work and validation.

## Play and reliability

- Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for a shared broker. Test delivery across production regions and fallback during broker outages. Until configured, servers watch room revisions.
- Measure clock drift, tap latency, packet loss, round trips, reconnect and prolonged outages on physical phones. Failed refreshes measure requests, not packet loss. Validate queue estimates against actual successful pairings.
- Verify broadcasts, reconnect and tournament refresh on independent devices. Extend local Chess960 to online games and test full game replays.

## Fair play and community

- Assign two trusted, independent account IDs through RIVAL64_MODERATORS. Run Import historical reports from the staff queue and reconcile counts. Audit blocking across tournaments, guest seats and simultaneous requests.
- Extend in-app friend activity and calendar reminders with granular push controls. Validate league promotion pacing with real participation. Replace the 200-room Watch index with an active game index.

## Coaching

- Calibrate grades and sacrifice detection on annotated games. Verify endgames with tablebases and offer narration beyond device text-to-speech.
- Extend personal recommendations beyond saved positions to automatic weekly analysis. Validate style imitation with larger samples and track recall across transposed move orders. Add custom authored lessons to shared lists.

## Accessibility and mobile

- Complete dynamic messages, lessons and screen translations. Audit all color themes and test screen readers and keyboard navigation on real devices.
- Verify native friend matches, restoration, Google sign-in, offline behavior and touch on Android and iPhone. Add native account matchmaking and ratings. Configure signed builds and release through TestFlight, App Store and Google Play.
