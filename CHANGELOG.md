# Rival64 changes

## Online time controls
- The Play online card opens all 13 clocks. Selecting a time never starts a search. Canceling or timing out returns to the picker with the selected clock, variant and rated preference.
- Removed canceled rooms from queue pools and count only successful pairings toward wait estimates.
- Added editable practice collections with local storage and share links in Learn.


## Online Chess960 and training
- Added casual Chess960 queues, friend links, server-validated castling, variant replay and rematches. Removed the live directory limit of 200 games. Recheck restrictions when pairing and before creating online tournament rounds.
- Added shareable custom move sequences and fixed the Learn collection route. Added weekly game summaries, transposition detection, more style samples, optional Lichess endgame checks and extra translations.
- Native clients support Rival64 key login, Blitz ratings and five-minute matchmaking. [Android debug and iOS simulator builds passed](https://github.com/Marvis-ui/Rival64/actions/runs/48968473119). Store signing and physical-device tests remain open.

## Variants, training and community
- Play casual King of the Hill online or by invitation. Try local Chess960 in Learn. Added castling tests and checks for all 960 layouts.
- Added recent queue wait estimates, connection quality, optional Redis notifications with room fallback, and block checks for queues, invitations and rematches.
- Added reviewer-only historical import, restriction expiry details, career promotions and history. Friend results and casual broadcasts require opt-in.
- Added event colors, commentary, calendar reminders for weekly events, series standings and more live directory pages.
- Practice replies in Review. Compare opening branches, share saved lesson lists, rehearse recent opponents and track seven-day recall in Learn.
- Improved keyboard focus and translated more controls into German, Spanish and French.


## Match reliability
- Display recent server round-trip time. Check active restrictions when pairing queued players and requesting rated rematches.
- [Android debug and iOS simulator build artifacts](https://github.com/Marvis-ui/Rival64/actions/runs/47619140899). Neither is a store release.

## Native friend matches
- Android and iOS source supports five-minute guest invitations, server-confirmed moves, restored seats and offline move history. Hardware validation and signed distribution remain pending.
- Additional German, French and Spanish controls for coaching, account settings and puzzles.

## Shared updates, practice opponents and mobile source
- Event streams watch the shared room version and notify clients when another instance writes a move. Browser polling remains as fallback.
- Practice against a move-frequency model from recent signed-in online games. Puzzle statistics recommend a focus once a theme has three attempts.
- Weekly divisions and collectible badges settle on the following week's first rated result.
- Extended German, French and Spanish labels for common controls. Dynamic content remains partly English.
- Native offline board source for iOS and Android with shared chess rules. Neither mobile build has been signed or released.

## Competition, coaching and sync
- Same-instance room change notifications with polling fallback. Public rated standings and weekly points for listed accounts. Both players must enable broadcasting for directory inclusion.
- New upheld fair-play cases pause new rated searches for 24 hours. Appeals require a different reviewer.
- Sync new lesson results and repertoire for signed-in accounts. Earlier local progress can be imported from Learn.
- Annotated PGN downloads, spoken reviews and lessons on supported browsers, repeated mistake drills within a game, recent streaks and weekly comparisons.
- Club event feed, local King of the Hill and navigation labels in English, German, French and Spanish.

## Interactive Learn library
- Eight guided openings with six or seven turns per side, recall challenges and continuation against the coach.
- Three endgame exercises, dedicated classroom setup and direct practice of saved positions. Switch between matching opening lines and save a repertoire by color. Completion and repertoire stay on this device.

## Learn and puzzle layout
- Dedicated Learn navigation for opening lessons, practice and classroom links.
- Puzzle board scales with desktop viewport height. Puzzle modes contain only puzzle activities.

## Mobile and practice
- Faster opponent polling, bounded requests and immediate reconnect checks on return.
- Engine reply explanations, side-specific mistake drills and guided opening lines.
- Android download and iPhone home-screen instructions. Experimental SwiftUI companion source with offline clock, pending Apple build and signing.

## Faster input, reports and training
- Register premoves on pointer release and during online acknowledgement. Poll faster while queued.
- Review new reports, record decisions and accept one appeal. Reviewer access requires RIVAL64_MODERATORS. Decisions do not automatically penalize players.
- Show seven-day accuracy, median solve time and difficulty breakdown for up to 100 newly timed rated attempts.

## Recaptures and clubs
- Queue recaptures on friendly squares. Declined sacrifices invalidate the dependent line.
- Larger desktop puzzle boards.
- Organizer team assignments, combined scores and batches of up to eight dated weekly events with manual starts.

## Board and tactics update
- Keep squares mounted during premove entry and show queue order directly on the board.
- Collapse training modes and personal statistics until opened.
- Show active tournament positions together with spectator links.

## Training update
- Redesigned tactics, hints, session progress and offline packs.
- Friend puzzle battles, opening practice and shared classroom analysis.
- Engine alternatives, sacrifice checks and opening transpositions.
- Player search, recent activity, request blocking and account sync for favorites and race records.

## Implemented in the match update
- Removed resumable local games. Leaving an active bot match forfeits it. Completed history remains available.
- Swiss events for 2–16 entrants, live event board links and head-to-head records under Stats.
- Signed-in puzzle ratings, first-attempt results by theme and synced missed tactics. Training ratings are self-reported practice estimates and separate from competitive ratings.
- Expanded the opening book and added legal-line and Swiss pairing tests.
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


