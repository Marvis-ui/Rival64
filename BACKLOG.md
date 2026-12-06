# Rival64 product backlog

See [completed changes](CHANGELOG.md).

## Play and reliability
- Measure the new server round-trip indicator under mobile network loss. Replace shared storage revision checks with a dedicated cross-region message broker. Measure clock drift, tap latency, packet loss, reconnect and prolonged outages on physical phones.
- Verify production broadcasts, reconnect and tournament refresh with independent devices. Add queue estimates and network quality.
- Expand King of the Hill to online play. Add Chess960 with castling tests.

## Fair play and community
- Configure two trusted independent reviewers using RIVAL64_MODERATORS. Migrate historical reports, audit restrictions across rematches and pending queues, extend blocking and explain decisions.
- Add promotion matches and persistent league history beyond weekly badges. Add friend activity, notification preferences, reminders, series standings, broadcast commentary and custom tournament branding.
- Expand the live directory beyond the latest opted-in rated games.

## Coaching
- Calibrate grades and sacrifice detection against annotated games. Teach playable refutations and compare opening branches.
- Track recurring mistakes across games, seven-day recall and long-term achievements. Add personalized weekly recommendations, opponent preparation, style imitation and shared lesson collections.
- Verify endgames with tablebases. Expand spoken coaching beyond device text-to-speech.

## Accessibility and mobile
- Translate remaining screens, coaching explanations and dynamic messages, audit contrast and test keyboard navigation with screen readers.
- Android debug and iOS simulator builds compiled in Actions. Verify on physical devices, test restoration and native friend matches, then add signed-in matchmaking and ratings. Test Google sign-in, offline behavior and touch on physical devices. Configure signing and release through TestFlight, App Store and Google Play.
