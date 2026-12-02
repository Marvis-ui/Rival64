# Rival64
Browser and Android chess for casual and rated play. Create an account with a username and save the generated sign-in key to reconnect on other devices. Rating pools begin at 1200. Rated matchmaking uses the same clock and game type. Link challenges and bot games are casual. Rooms, clocks, accounts, shared reviews and tournaments persist in private Vercel Blob storage.

## Development
Use Node 22.13 or newer. Run npm ci, npm run build, then npm start. Local development uses a private directory on your computer. Production uses a private Blob store with BLOB_READ_WRITE_TOKEN. Deploy the project with vercel.json. Run npm test for game and competition checks.

## Android
The signed APK is a lightweight Android WebView client for the production website. Internet access is required. The source is in android/. Build with Apktool 2.12.1, then zipalign and sign using your own release key. Never commit signing keys.

## Play
Private games use invite links. Opponents in the public queue must choose the same time control and rated/casual setting. Rated games and tournaments require an account. Physical-board events require matching player reports. Club championships use round-robin pairing; best-of-five and three-life Survival Arena are also available. Organizers advance the rounds.

## Reviews and puzzles
Stockfish 10 runs in a browser worker at depth 8. Paste a PGN or a finished Chess.com share link; public archives may require a username and month. Moves and variations can be shared in synchronized review rooms. Unlimited tactics use a local selection from the Lichess CC0 dataset. Daily Survival Run uses the same sequence for everyone. Engine and dataset attribution are in the credits.
