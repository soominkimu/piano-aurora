# Piano Aurora (web)

## Deploy
Copy the **contents of `dist/`** to any static web server. No build or backend is needed,
and it works in a subfolder. **Serve it over HTTPS**: browsers block the microphone and
offline install on plain HTTP (except `localhost`).

nginx example (inside your HTTPS `server` block):

    location /piano/ {
        alias /var/www/piano/;
        index index.html;
        add_header Cache-Control "no-cache";
    }

Check that `.webmanifest` is served as `application/manifest+json`.

Quick local test: `python3 -m http.server 8000 -d dist`, then open http://localhost:8000

## Install on iPhone
Open the site in Safari, tap Share, then Add to Home Screen.

## Update a running copy
Replace the files, then reload the page twice (the first reload fetches the new version).

## Sheet music and chords
The score runs about 1.2 s behind (`DELAY` in `src/score/engrave.ts`). It has no bar lines, rests or ties.
Chords recognised: major, minor, 7, m7, maj7, dim, sus2, sus4, m7b5, dim7, aug, and slash chords.

## Visual styles
Tap the visual area to switch: Aurora, Bars, Starry night, Fireworks, Bloom. Add your own in `src/visuals`.

## Keyboard
Shows what the app hears, about 0.1 s behind. With the sustain pedal, keys stay down while the string
is still audible. Low bass and dense chords are the least reliable.

## Change the code
    npm install
    npm run typecheck
    npm run build

Mood targets are in `src/audio/analyzer.ts`.
