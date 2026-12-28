import type { Monitor } from "./monitors";
import own from "./monitor.module.css";

/**
 * La habitación con el monitor, detrás del juego. Va dentro de un elemento con `monitorStyle`, que ocupe la ventana; el juego se coloca
 * encima, centrado, con el tamaño de `--screen-w` y `--screen-h`. La pantalla es negra: ahí caen las bandas si las proporciones no casan.
 */
export function MonitorScene({ monitor }: { monitor: Monitor }) {
  return (
    <div className={own.scene} aria-hidden="true" data-testid="monitor">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" src={monitor.image} data-pixel={monitor.pixel || undefined} />
      <i />
    </div>
  );
}
