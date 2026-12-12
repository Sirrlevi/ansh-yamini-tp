# Curated music library

This folder ships EMPTY on purpose. Only add tracks you have the licence to redistribute
(for example CC0 / royalty-free music with a licence that allows embedding in user-created pages).

1. Put the audio file here (mp3 / ogg / m4a, ideally under 3 MB).
2. Add an entry to `manifest.json`:

```json
{ "tracks": [ { "id": "soft-piano", "title": "Soft Piano", "file": "soft-piano.mp3" } ] }
```

`id` must match `^[a-z0-9-]{1,40}$`; `file` must be a plain file name in this folder.
Record the licence/source of every track in `LICENSES.md`.
