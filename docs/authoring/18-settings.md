# 18. Ajustes de quien juega

Volúmenes, idioma, subtítulos y lo que añada el juego, en un solo sitio y aparte de las partidas. Lo usan BASS, Queen y la plantilla.

```ts
export const settings = createGameSettings(webStorage, {
  key: "mi-juego:ajustes",
  languages: [{ id: "es", label: "Español", also: ["ca", "eu", "gl"] }, { id: "en", label: "English" }],
  preferred: webLanguages,          // sin elegir ninguno, el que entienda quien juega
  defaults: { textScale: 1 },       // lo propio del juego
});
```

| Para | |
|---|---|
| Un componente | `const { language, subtitles, textScale, volumes } = useGameSettings(settings)` |
| Cambiar algo | `settings.set({ textScale: 1.5 })`, `settings.volumes.setMusicVolume(0.4)` |
| El sonido del visor y las voces | `audio={{ settingsStore: settings.volumes, … }}`, `createSpeechVoice(settings.volumes, …)` |
| Fuera de React | `settings.get()`, `settings.language()`, `settings.subscribe(…)` y, antes, `settings.start()` |

Lo guardado se valida: un almacén vacío, roto o bloqueado no rompe nada. `read` valida los ajustes propios.

## El panel

```tsx
<SettingsPanel settings={settings} subtitles onBack={cerrar}>
  {/* los ajustes propios */}
</SettingsPanel>
```

Trae los rótulos en siete idiomas y el selector de idioma solo si hay más de uno. Para otra disposición, sus piezas: `<SoundSettings>` (con `show`, qué
volúmenes hay), `<LanguageSetting>` y `<SubtitlesSetting>`.

## Si ya guardabas ajustes con otras claves

`inherit` los recoge una vez, sin pisar lo que ya haya en la nueva:

```ts
inherit: (storage) => ({ language: storage.getItem("mi-juego:idioma"), audio: JSON.parse(storage.getItem("mi-juego:audio") ?? "null") }),
```
