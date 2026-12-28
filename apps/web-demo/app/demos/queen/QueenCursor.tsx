"use client";
// El puntero original, en toda la página. La hoja de estilos oculta el del sistema.
import { GameCursor } from "@pointclick-engine/engine-ui";
import own from "./queen.module.css";

export const QueenCursor = () => <GameCursor className={own.cursor} data-testid="queen-cursor" />;
