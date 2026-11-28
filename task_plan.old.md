# Task Plan: Adding Throth Media & Movie Search to B24music

## Goal
Integrate Throth's capabilities into B24music keeping the frontend lightweight (no embedded browser, no heavy new dependencies, no new state machines). Throth runs via native Kotlin JNI / module methods interfacing with `libthroth.so`, and the app calls these methods to search movies/streams and pass the resulting stream URL to the existing audio/video player.

## What Throth Can Do Today
- Multi-provider search (`nativeSearch`)
- Goojara movie search with posters and durations (`nativeMovieSearch`)
- Direct Wootly/Goojara stream URL extraction (`nativeMovieExtract`)
- JNI integration via `libthroth.so` loaded in `ThrothModule.kt`.

## What the App Needs
- A lightweight UI screen or tab (e.g. Movies / Throth search) where users can search movies, view posters, select a movie, extract its stream URL, and play it directly in the app's player without embedded browser overhead.

## Smallest Set of Changes
1. Create or refine a dedicated movie search and playback screen in B24music utilizing `searchMoviesThroth` and `extractMovieThroth`.
2. Hook up player playback bridge (`playNext` / `queueBridge` or video player) to accept the extracted stream URL.
3. Test integration end-to-end.

## Risks
- Stream URLs extracted from Wootly/Goojara may expire or require specific headers/User-Agent.
- Native library (`libthroth.so`) compatibility across target architectures.

## Step-by-Step Implementation Steps
1. **Step 1**: Verify TypeScript definitions and React Native wrappers in `modules/throth-media/index.ts` for movie search and extraction.
2. **Step 2**: Create/update the Movies screen (`screens/MoviesScreen.js` or `screens/ThrothTestScreen.js`) to display movie search results, poster thumbnails, and movie extraction actions.
3. **Step 3**: Connect the extracted stream URL to the existing player service (`playbackBridge.js` / `queueBridge.js` / `expo-video`).
4. **Step 4**: Perform end-to-end testing and verification.
