import { Shape } from "three";

/**
 * Silueta del bocadillo: rectangulo redondeado y cola en un solo trazo, para que el borde y
 * el relleno casen sin costuras. Coordenadas locales con el centro del rectangulo en el origen.
 */
export interface BubbleShapeParams {
  width: number;
  height: number;
  radius: number;
  /** Lado del rectangulo del que sale la cola (hacia quien habla). */
  tailSide: "left" | "right";
  /** Altura (local) del centro de la base de la cola sobre el lado. */
  tailY: number;
  /** Media anchura de la base de la cola. */
  tailHalfBase: number;
  /** Cuanto sale la cola del lado, y cuanto baja su punta respecto a la base. */
  tailLength: number;
  tailDrop: number;
}

/** La misma silueta agrandada `by` en todas direcciones (borde y sombra). */
export function inflateBubble(p: BubbleShapeParams, by: number): BubbleShapeParams {
  return {
    ...p,
    width: p.width + by * 2,
    height: p.height + by * 2,
    radius: p.radius + by,
    tailHalfBase: p.tailHalfBase + by,
    tailLength: p.tailLength + by * 1.2,
    tailDrop: p.tailDrop + by * 0.6,
  };
}

export function bubbleShape(p: BubbleShapeParams): Shape {
  const w = p.width / 2;
  const h = p.height / 2;
  const r = Math.min(p.radius, w, h);
  // Se construye con la cola a la izquierda y se refleja para la derecha.
  const sx = p.tailSide === "left" ? 1 : -1;
  const baseTop = Math.min(h - r, p.tailY + p.tailHalfBase);
  const baseBottom = Math.max(-h + r, p.tailY - p.tailHalfBase);
  const pts: [number, number][] = [];
  const arc = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = from + (i / 6) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  pts.push([-w + r, -h]);
  pts.push([w - r, -h]);
  arc(w - r, -h + r, -Math.PI / 2);
  pts.push([w, h - r]);
  arc(w - r, h - r, 0);
  pts.push([-w + r, h]);
  arc(-w + r, h - r, Math.PI / 2);
  pts.push([-w, baseTop]);
  pts.push([-w - p.tailLength, p.tailY - p.tailDrop]);
  pts.push([-w, baseBottom]);
  arc(-w + r, -h + r, Math.PI);
  const shape = new Shape();
  pts.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x * sx, y) : shape.lineTo(x * sx, y)));
  shape.closePath();
  return shape;
}
