import { monitorStyle, useMonitor, type FrameId, type Monitor } from "./monitors";
import own from "./monitor.module.css";

/**
 * La habitación con el monitor, detrás del juego. Va dentro de un elemento con `monitorStyle`, que ocupe la ventana; el juego se coloca
 * encima, centrado, con el tamaño de `--screen-w` y `--screen-h`. La pantalla es negra: ahí caen las bandas si las proporciones no casan.
 */
export function MonitorScene({ monitor, picture }: { monitor: Monitor; /** Una captura en la pantalla, si no hay un juego que poner encima. */ picture?: string }) {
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

/** El monitor elegido, con una captura: para escogerlo sin partida en marcha. Va detrás del menú y llena la ventana. */
export function MonitorPreview({ frame, picture, distance }: { frame: FrameId; picture: string; distance?: number }) {
  const monitor = useMonitor(frame);
  return monitor && <div className={own.preview} style={monitorStyle(monitor, { distance })}><MonitorScene monitor={monitor} picture={picture} /></div>;
}
