# Velo — edit studio

A browser video editor for short, beat-synced "velocity" edits. It's plain HTML, CSS and JS: no build step and no server-side code.

## Run

Open `editor/index.html` in Chrome or Edge, or serve the folder:

```bash
cd editor && python3 -m http.server 8000   # then open http://localhost:8000
```

Click **Demo clips** to try it without your own media.

## Features

- **Timeline**: import video, photos and music (button or drag & drop). Reorder clips by dragging, trim by dragging clip edges, split, duplicate and delete. Undo and redo.
- **Speed**: set a constant speed (0.1x–10x) or draw a speed curve with a point editor. Curve presets include Velocity, Montage, Hero, Bullet, Flash in/out, Jump cut and Pulse.
- **Effects**: one-click effect packs (Velocity, Beat Shake, Glitch, Flash, Dreamy, Retro, Hype, Cinema) and color looks. Sliders cover motion blur, shake, zoom, Ken Burns, blur, RGB split, glow, vignette and grain.
- **Beat-reactive effects**: zoom pulse, shake hits, flashes and RGB hits fire on each beat.
- **Music and beats**: beats are detected automatically when you import a song. You can also tap beats with `B`. **Sync cuts to beats** trims the clips so every cut lands on a beat.
- **Transitions**: zoom in/out, whip (←, →, ↑), spin, flash, dip to black, glitch, blur and impact. The ◆ markers on the timeline open them.
- **Text**: style presets (Bold, Neon, Title, Subtitle, Typewriter, Script) and animations (pop, fade, slide, typewriter, beat bounce). Drag text directly on the preview to move it.
- **Export**: 9:16, 4:5, 1:1 or 16:9 at 720p or 1080p, 30 or 60 fps. The file is MP4 where the browser can record it, otherwise WebM, and includes the audio.

## Shortcuts

| Key | Action |
| --- | --- |
| Space | Play / pause |
| S | Split at playhead |
| B | Tap a beat marker |
| Del | Delete selected |
| ← / → (Shift) | Step a frame (1 s) |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo |
| Ctrl+D | Duplicate |

Export records in real time, so keep the tab visible while it runs. Effects use canvas filters, which work best in Chromium-based browsers and Firefox.
