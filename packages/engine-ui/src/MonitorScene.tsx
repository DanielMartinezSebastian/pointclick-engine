import type { Monitor } from "./monitor";

/**
 * The room with the monitor, behind the game. It goes inside an element with `monitorStyle` that fills the window; the game goes on top, centred,
 * with the size of `--screen-w` and `--screen-h`. The screen is black: the bars fall there if the proportions do not match.
 */
export function MonitorScene({ monitor, picture }: { monitor: Monitor; /** A screenshot on the screen, if there is no game to put on top. */ picture?: string }) {
  return (
    <div className="pce-monitor" aria-hidden="true" data-testid="monitor">
      <img alt="" className="pce-monitor-beyond" src={monitor.image} />
      <img alt="" src={monitor.image} data-pixel={monitor.pixel || undefined} />
      <i style={picture ? { backgroundImage: `url(${picture})` } : undefined} />
    </div>
  );
}
