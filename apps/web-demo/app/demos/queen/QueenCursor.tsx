"use client";
// The original pointer, all over the page. The style sheet hides the system's.
import { GameCursor } from "@pointclick-engine/engine-ui";
import own from "./queen.module.css";

export const QueenCursor = () => <GameCursor className={own.cursor} data-testid="queen-cursor" />;
