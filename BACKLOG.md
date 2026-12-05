# Rival64 product backlog

See [completed changes](CHANGELOG.md).

## Play and reliability
- Move from same-instance notifications plus polling to shared push across regions. Measure clock drift, tap latency, packet loss, reconnect and prolonged outages on physical phones.
- Verify production broadcasts, reconnect and tournament refresh with independent devices. Add queue estimates and network quality.
- Expand King of the Hill to online play. Add Chess960 with castling tests.

## Fair play and community
- Configure two trusted independent reviewers using RIVAL64_MODERATORS. Migrate historical reports, audit restrictions across rematches and pending queues, extend blocking and explain decisions.
- Expand weekly points into divisions, promotions and rewards. Add friend activity, notification preferences, reminders, series standings, broadcast commentary and custom tournament branding.
- Expand the live directory beyond the latest opted-in rated games.

## Coaching
- Calibrate grades and sacrifice detection against annotated games. Teach playable refutations and compare opening branches.
- Track recurring mistakes across games, seven-day recall and long-term achievements. Add personalized weekly recommendations, opponent preparation, style imitation and shared lesson collections.
- Verify endgames with tablebases. Expand spoken coaching beyond device text-to-speech.

## Accessibility and mobile
- Translate remaining screens, audit contrast and test keyboard navigation with screen readers.
- Build native gameplay on Android and iOS. Test Google sign-in, offline behavior and touch on physical devices. Configure signing and release through TestFlight, App Store and Google Play.
