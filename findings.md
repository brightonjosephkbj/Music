# Findings

## Throth Rust Engine Files
- `/data/data/com.termux/files/home/throth/README.md`: Overview of Throth v1.0 CLI utility, commands (`search`, `movie`, `popular`, `extract`, `inspect`), and installation instructions.
- `/data/data/com.termux/files/home/throth/Cargo.toml`: Cargo configuration defining crate-type `["cdylib", "rlib"]`, edition 2024, and dependencies (`jni`, `reqwest`, `scraper`, `serde`, `tokio`, `tokio-tungstenite`, etc.).
- `/data/data/com.termux/files/home/throth/src/lib.rs`: Library entry point declaring modules `engine`, `providers`, and conditional `android`.
- `/data/data/com.termux/files/home/throth/src/main.rs`: CLI entry point implementing command dispatching (`search`, `music`, `movie`, `popular`, `extract`, `details`, `inspect`, `download`, `sound`).
- `/data/data/com.termux/files/home/throth/src/providers/mod.rs`: Module exports for providers and search types.
- `/data/data/com.termux/files/home/throth/src/providers/provider.rs`: Defines `MediaType`, `SearchResult`, and `SearchProvider` trait.
- `/data/data/com.termux/files/home/throth/src/providers/soundcloud.rs`: Implements `SoundCloudProvider` supporting track searching via API v2 and media resolving.
- `/data/data/com.termux/files/home/throth/src/providers/youtube.rs`: Implements `YouTubeProvider` parsing ytInitialData from YouTube search results.
- `/data/data/com.termux/files/home/throth/src/providers/goojara.rs`: Implements `GoojaraProvider` interfacing with Chromium CDP (`search_goojara_via_cdp`, `fetch_popular_goojara_via_cdp`, `extract_stream`).
- `/data/data/com.termux/files/home/throth/src/providers/movie.rs`: Implements `MovieDetails` extraction via CDP (`fetch_movie_details_via_cdp`).
- `/data/data/com.termux/files/home/throth/src/engine/resolver.rs`: Defines `MediaResolver` trait, `Availability`, `MediaFormat`, and `ResolvedMedia`.
- `/data/data/com.termux/files/home/throth/src/engine/cdp.rs`: Chromium CDP automation helper (`ensure_chromium_running`, `extract_wootly_via_cdp`).
- `/data/data/com.termux/files/home/throth/src/engine/downloader.rs`: HLS manifest parsing (`parse_hls_manifest`, `download_hls_media`, `inspect_hls_segment`, `save_audio_file`).
