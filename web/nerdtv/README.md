# NerdTV (Plug OS app)

NerdTV's streaming app: Home, Live TV with a channel guide, Watch, Music and My Stuff.
This is the version first deployed to nerdtv-app.netlify.app, rebuilt as clean source with a
free-to-stream catalog.

## What plays
- **Open movies**: Sintel, Tears of Steel, Big Buck Bunny, Elephants Dream (Blender Foundation, Creative Commons Attribution; the credit shows on each title).
- **Classics**: 14 films from the NerdTV public-domain rights review (Nov 2026 batch). Silent films always play muted.
- **Live TV**: five scheduled channels on a shared clock (everyone sees the same thing), plus NASA TV and Apple's test stream. You can import more channels from an M3U playlist.
- **Music**: SoundHelix demo tracks, with a queue, shuffle, repeat, playlists and a sleep timer.
- **Your uploads**: drop video, audio and subtitles in My Stuff. They stay in the browser (IndexedDB) and also become channel 8, "My Uploads TV".

Videos stream from the Internet Archive. Durations in `src/data.js` are exact, because the scheduled channels depend on them.

## Build
    npm ci && npm run build      # output in dist/, works from any folder (base './', hash routes)

The Plug Apps workflow builds this into https://vcarey7.github.io/plug-os/nerdtv/, which the
`io.github.vcarey7.NerdTV` app opens.

## Layout
- `src/data.js`: catalog, channels, schedule, music
- `src/store.jsx`: uploads, saved lists, music player
- `src/components/Player.jsx`: the video player (MP4 + HLS, subtitles, shortcuts)
- `src/pages/`: Home, Live, Browse, Watch, Music, Library, Search
