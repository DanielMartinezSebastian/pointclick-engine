/** The look of the windows. In the page itself, so that whoever loads the studio does not have to load a style sheet too. */
export const STYLE = `
.pce-studio { position: fixed; inset: 0; z-index: 10000; pointer-events: none; font: 13px/1.35 system-ui, sans-serif; color: #dfe8f5; }
.pce-studio[data-over]::after { content: attr(data-drop); position: absolute; inset: 12px; display: grid; place-items: center; border: 3px dashed #ffc857; font-size: 28px; background: #0a1220b0; }
.pce-studio-hands { position: absolute; inset: 0; pointer-events: auto; touch-action: none; cursor: grab; }
.pce-studio-hands:active { cursor: grabbing; }
.pce-studio-grid { position: absolute; inset: 0; background-image: linear-gradient(to right, #fff3 1px, transparent 1px), linear-gradient(to bottom, #fff3 1px, transparent 1px); mix-blend-mode: difference; }
.pce-studio-two { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } .pce-studio button:disabled { opacity: .45; cursor: default; }
.pce-studio .pce-studio-bar { position: absolute; inset: 0 0 auto; z-index: 2147483000; display: flex; justify-content: space-between; align-items: center; height: 32px; padding: 0 6px; pointer-events: auto; background: #111a2a; border-bottom: 1px solid #35486a; user-select: none; }
.pce-studio .pce-studio-bar ul { display: flex; gap: 0; } .pce-studio .pce-studio-bar li { display: block; position: relative; }
.pce-studio .pce-studio-bar button { min-height: 26px; padding: 0 10px; background: none; border-color: #0000; } .pce-studio .pce-studio-bar button[aria-expanded=true] { background: #22324f; }
.pce-studio .pce-studio-bar output { overflow: hidden; padding: 0 8px; color: #9fb2cd; text-overflow: ellipsis; white-space: nowrap; }
.pce-studio .pce-studio-bar ul[role=menu] { position: absolute; top: 29px; left: 0; display: block; min-width: 270px; max-height: calc(100vh - 44px); overflow-y: auto; padding: 5px; background: #111a2a; border: 1px solid #35486a; border-radius: 0 0 6px 6px; box-shadow: 0 8px 24px #0008; }
.pce-studio .pce-studio-bar li[data-first] { margin-top: 5px; padding-top: 5px; border-top: 1px solid #2a3a58; } .pce-studio .pce-studio-bar h3 { margin: 3px 10px; font-size: 11px; font-weight: 600; color: #ffc857; }
.pce-studio .pce-studio-bar [role=menu] button { display: grid; grid-template-columns: 16px 1fr auto; align-items: center; gap: 6px; width: 100%; padding: 0 8px 0 4px; text-align: left; } .pce-studio .pce-studio-bar [role=menu] button:is(:hover, :focus-visible):not([aria-disabled]) { background: #22324f; }
.pce-studio .pce-studio-bar [aria-disabled] { opacity: .45; cursor: default !important; border-color: #0000 !important; } .pce-studio .pce-studio-bar i { font-style: normal; color: #ffc857; } .pce-studio .pce-studio-bar kbd { font: 11px system-ui, sans-serif; color: #7f93b3; }
.pce-studio-graph { width: 100%; height: 56px; background: #0c1422; border: 1px solid #2a3a58; border-radius: 4px; image-rendering: pixelated; }
.pce-studio-figures { display: grid; grid-template-columns: 1fr auto; gap: 3px 10px; margin: 0; } .pce-studio-figures dt { color: #9fb2cd; } .pce-studio-figures dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
.pce-studio .pce-studio-costs li { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; } .pce-studio-costs b { font-weight: 500; font-variant-numeric: tabular-nums; } .pce-studio-costs i { grid-column: 1 / -1; height: 3px; background: #ffc857; border-radius: 2px; }
.pce-studio-window { position: absolute; box-sizing: border-box; width: 268px; max-width: calc(100vw - 16px); max-height: min(560px, calc(100vh - 16px)); display: flex; flex-direction: column; pointer-events: auto; background: #111a2af2; border: 1px solid #35486a; border-radius: 6px; box-shadow: 0 8px 24px #0008; cursor: default; user-select: none; }
.pce-studio-window > header { display: flex; align-items: center; justify-content: space-between; padding: 2px 4px 2px 10px; background: #1b2942; border-radius: 5px 5px 0 0; cursor: move; touch-action: none; }
.pce-studio-window h2 { margin: 0 auto 0 0; font-size: 13px; font-weight: 600; color: #ffc857; }
.pce-studio-window > div { display: grid; gap: 7px; padding: 10px; overflow-y: auto; }
.pce-studio p { margin: 0; color: #9fb2cd; font-size: 12px; } .pce-studio [role=alert] { color: #ffb4a0; }
.pce-studio button, .pce-studio select { min-height: 28px; font: inherit; color: inherit; background: #22324f; border: 1px solid #3d5379; border-radius: 4px; cursor: pointer; }
.pce-studio button:not(:disabled):hover, .pce-studio button[aria-pressed=true] { border-color: #ffc857; } .pce-studio :is(button, select, input):focus-visible { outline: 2px solid #ffc857; outline-offset: 1px; }
.pce-studio header button { min-width: 28px; background: none; border-color: #0000; }
.pce-studio-main { min-height: 34px !important; background: #ffc857 !important; color: #1b2333 !important; font-weight: 600 !important; }
.pce-studio ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; } .pce-studio li { display: grid; grid-template-columns: 1fr 30px 30px; gap: 4px; } .pce-studio li button:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; padding: 0 8px; }
.pce-studio-range { display: grid; grid-template-columns: 1fr auto; gap: 0 8px; } .pce-studio-range input { grid-column: 1 / -1; grid-row: 2; width: 100%; margin: 0; accent-color: #ffc857; } .pce-studio-range output { color: #9fb2cd; }
.pce-studio-check { display: flex; align-items: center; gap: 7px; min-height: 24px; } .pce-studio-check input { margin: 0; accent-color: #ffc857; }
.pce-studio details input { accent-color: #ffc857 !important; } .pce-studio textarea { box-sizing: border-box; width: 100%; font: 12px/1.35 ui-monospace, monospace; color: inherit; background: #0c1422; border: 1px solid #3d5379; border-radius: 4px; user-select: text; }
.pce-studio-pick { display: grid; grid-template-columns: 92px 1fr; align-items: center; gap: 8px; } .pce-studio-pick select { min-width: 0; }
`;
