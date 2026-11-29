# Musicly project rules
- App is plain HTML, CSS, JavaScript in /app. No frameworks, no Node, no build tools.
- All music sources are plug-ins in app/sources/ registered through sources.js.
- Every track uses one shape: id, title, artist, album, cover, audioUrl, source, license, duration.
- Only legal, free sources. No downloaders, no audio extraction, no scraping.
- No API keys or secrets in code. Never commit secrets.
- Keep code simple, commented, beginner-readable. Explain every change.
- Do not rewrite files that were not asked to change.
