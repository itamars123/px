# Joltcut

A video editor that runs in the browser and installs as an app. Everything happens on the device.

- `src/` engine (WebGL2 transitions, effects, looks), core (project model, beat detection, music), app (media, playback, export), ui
- `demo/` sample pictures, `vendor/` mp4-muxer (MIT)
- `python3 build.py` writes `site/`

The effect pack is in `src/pack/`: one line per transition (`trans.txt`), effect (`fx.txt`), and filter, animation, template or sound (`more.txt`), with names in six languages.
