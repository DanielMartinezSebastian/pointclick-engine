# Changelog

## [0.7.0] — Unreleased (local candidate)

- Old screens come alive with a shader: snow, the mains bar, the tube warming up, reflections that follow the pointer and a shaken signal when the scene
  changes (`pulse`). Two new ones, video tape and film projector. `moving: false` keeps them still, and so does the system's reduced motion.
- `<PictureFilter>`: the light, contrast and colour of the whole game, with a tint if wanted.
- `<MonitorScene>`, `monitorStyle`, `useMonitorHere` and `useMonitorDistance`: the game on the screen of an old monitor, in a drawing of the game's, that one steps back from
  with the wheel.
- `<PointerLabel>`: the name of what is under the mouse, that goes with it; and `<GameCursor state>`, for a pointer with several drawings.
- `<ScreenEffect powerOn>`: when the old screen switches on, instead of every time it appears.
- `<PhoneControls>`, `<GameButton>` and `<GameStick>`: what goes over the game on a phone, where the thumbs are, dressed with the variables of the menus.
- `<SettingsPanel>` and its parts (`SoundSettings`, `LanguageSetting`, `SubtitlesSetting`, `ButtonsSetting`) on top of `createGameSettings`, with labels in seven languages.
- First version, out of the two ported adventures: menu layers with keyboard and focus, save slots, settings, questions, old-screen
  effects (CRT, TV, LCD) and the game's own pointer. A neutral theme to start with (`pce-theme`).
