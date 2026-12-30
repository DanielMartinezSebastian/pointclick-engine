import { MonitorScene } from "@pointclick-engine/engine-ui";
import { monitorStyle, useMonitor, type FrameId } from "./monitors";

export { MonitorScene };

/** The chosen monitor, with a screenshot: to choose it without a game under way. It goes behind the menu and fills the window. */
export function MonitorPreview({ frame, picture, distance }: { frame: FrameId; picture: string; distance?: number }) {
  const monitor = useMonitor(frame);
  return monitor && <div style={{ position: "fixed", inset: 0, zIndex: 10, ...monitorStyle(monitor, { distance }) }}><MonitorScene monitor={monitor} picture={picture} /></div>;
}
