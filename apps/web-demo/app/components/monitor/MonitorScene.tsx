import { monitorStyle, useMonitor, type FrameId, type Monitor } from "./monitors";
import own from "./monitor.module.css";

/**
 * The room with the monitor, behind the game. It goes inside an element with `monitorStyle` that fills the window; the game goes on top, centred,
 * with the size of `--screen-w` and `--screen-h`. The screen is black: the bars fall there if the proportions do not match.
 */
export function MonitorScene({ monitor, picture }: { monitor: Monitor; /** A screenshot on the screen, if there is no game to put on top. */ picture?: string }) {
  return (
    <div className={own.scene} aria-hidden="true" data-testid="monitor">
      {/* eslint-disable @next/next/no-img-element */}
      <img alt="" className={own.beyond} src={monitor.image} />
      <img alt="" src={monitor.image} data-pixel={monitor.pixel || undefined} />
      {/* eslint-enable @next/next/no-img-element */}
      <i style={picture ? { backgroundImage: `url(${picture})` } : undefined} />
    </div>
  );
}

/** The chosen monitor, with a screenshot: to choose it without a game under way. It goes behind the menu and fills the window. */
export function MonitorPreview({ frame, picture, distance }: { frame: FrameId; picture: string; distance?: number }) {
  const monitor = useMonitor(frame);
  return monitor && <div className={own.preview} style={monitorStyle(monitor, { distance })}><MonitorScene monitor={monitor} picture={picture} /></div>;
}
