# Rival64 product backlog

## Faster play
- Test queued moves during prolonged mobile network outages. Same-tab reload was verified with two local browser sessions.
- Test clock drift and input latency under slow mobile connections. Replace polling with push updates for bullet.
- Test keyboard navigation with screen readers.

## Review and training
- Compare alternative engine lines to identify only moves and verify sacrifices before awarding Brilliant.
- Expand opening coverage and calibrate grades against player strength.
- Sync the missed-tactics retry queue across devices and add progress by theme.
- Add puzzle ratings and head-to-head puzzle battles.
- Let friends replay the same critical position and compare their continuations side by side.

## Community and competition
- Add presence and notification controls. Extend exact username lookup to partial search.
- Add Swiss events, live spectator directories, tournament broadcasts.
- Add club seasons, rivalry records, team standings and recurring events.
- Build a moderation queue for reports, blocking, appeals and fair-play decisions.

## Cross-device experience
- Sync training progress across signed-in devices.
- Verify Google sign-in and touch controls on physical Android devices.
- Add accessible announcements, high-contrast indicators and offline puzzle packs.

## Implemented in the match update
- Timed solo puzzle races, unified match history, differentiated bots and audible opening deadlines.
- Permanent usernames, profile cards, public profile lookup by exact username, mutual friends and private timed challenges.
- Signed-in board settings saved to the account.
- Unique account usernames, fixed nine-point decisive results, searchable history and local favorites.
- Shared fresh puzzle rotation across normal and Survival modes, generated mate fallback, optional spaced retries on this device and larger boards.
- Live move navigation, replay to current position, Back to undo a queued move, and promotion artwork matching the board.
- Ten seconds per player for the opening move in timed online games. Aborts do not change ratings.
- Rating forecasts, connection retry countdown and printable tournament pairings.
- Auto color assignment, optional strict matchmaking colors and bot side selection.
- Ordered premoves with cancellation, optional auto-queen, draw offers and early aborts.
- Captures, material balance, arrow keys and a board focus view.

## Product experiments
- Opening lab. Choose a defense, play both sides from the same position, then compare the first decision that changed the evaluation.
- One week later. Replay a missed tactic without hints and measure whether the player recognizes it in a different move order.
- Club classroom. Let a host pause a shared position, collect private candidate moves and reveal the group's choices together.
- Track improvement by successful retries after seven days, time spent finding a move and repeated errors per opening.
