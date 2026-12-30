"use client";

import { Text } from "@react-three/drei";
import { useContext, useMemo, useRef, useState } from "react";
import { ShapeGeometry, type Group, type Mesh } from "three";

import { getSpeechState, getGameRuntime, useSceneStore } from "@pointclick-engine/engine-core";
import { systemClock } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "./game";

import { bubbleShape, inflateBubble, type BubbleShapeParams } from "./speech/bubbleShape";
import { layoutSpeechText } from "./speech/speechLayout";
import { speechFont, useSpeechMeasure } from "./speech/speechMeasure";
import { SpeechVoiceContext } from "./speech/spokenLine";
import { scaledSpeechLayout, useTextScale } from "./speech/textScale";
import { registerSpeechSkip } from "./speechSkip";
import { sceneSpriteScale } from "./sprite/depthScale";

/**
 * Contract of the bubble. A host can bring its own (`speechBubble` of `GameViewportView`): it is mounted inside the group of whoever speaks, has to
 * call `onTypingDone(trigger)` when it shows the whole line and `onDismiss` when it closes it (unless `persistent`), and register its skip with
 * `registerSpeechSkip`. All of that, with the voice, is what `useSpokenLine` does if yours shows the whole phrase at once.
 */
export type SpeechBubbleProps = {
  text: string;
  visible: boolean;
  trigger: number;
  /** Infinity shows the whole line and closes it once drawn, for the host's tests. */
  charsPerSecond?: number;
  onDismiss?: () => void;
  onLetterRevealed?: () => void;
  /**
   * Position of whoever speaks, for the side and the scale of the bubble. Without it, that of the player. The bubble sits at the origin of its
   * parent: the caller mounts it inside the group of the speaker.
   */
  anchorPosition?: readonly [number, number, number];
  /** With `true` the bubble does not go away by itself after being read (a node with choices, for example). */
  persistent?: boolean;
  /** Called (with `trigger`) when the line has been typed whole, by itself or skipped with a click. */
  onTypingDone?: (trigger: number) => void;
};

// ── Style (world units) ─────────────────────────────────────────────────────
const FONT_SIZE = 0.27;
const LINE_HEIGHT = 1.28;
const PAD_X = 0.26;
const PAD_Y = 0.19;
const MIN_WIDTH = 0.72;
const RADIUS = 0.2;
const BORDER = 0.045;
const SHADOW_OFFSET: [number, number] = [0.07, -0.08];
const TAIL = { halfBase: 0.11, length: 0.26, drop: 0.15, fromTop: 0.36 };
const COLORS = { paper: "#fff8e7", ink: "#2b2233", shadow: "#000000" };
const SHADOW_OPACITY = 0.3;
const POP_SECONDS = 0.16;

// ── Placing it next to whoever speaks ───────────────────────────────────────
const SPRITE_HALF_WIDTH_WORLD = 0.62;
const BUBBLE_GAP_WORLD = 0.26;
const SPRITE_HALF_WIDTH_FACTOR = 0.36;
const SPRITE_CENTER_Y_OFFSET = -0.95;
const BUBBLE_HEADROOM = -1;

// ── Lectura ──────────────────────────────────────────────────────────────────
const MS_PER_WORD_READ = 286;
const MIN_READ_MS = 2080;
const MAX_READ_MS = 10400;
/** If the voice ends before the text, how long the finished phrase holds. */
const AFTER_VOICE_MS = 500;

const BUBBLE_RENDER_ORDER = 20000;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

/** A gentle bounce on appearing (easeOutBack). */
function popScale(t: number) {
  const k = 1.7;
  const x = clamp(t, 0, 1) - 1;
  return 0.82 + 0.18 * (1 + (k + 1) * x * x * x + k * x * x);
}

export default function SpeechBubble({
  text,
  visible,
  trigger,
  charsPerSecond = 30,
  onDismiss,
  onLetterRevealed,
  anchorPosition,
  persistent = false,
  onTypingDone,
}: SpeechBubbleProps) {
  const storePlayerPosition = useSceneStore((state) => state.playerPosition);
  const playerPosition = anchorPosition ?? storePlayerPosition;
  const ground = useSceneStore((state) => state.scene.ground);
  const normalizedText = useMemo(() => text.trim(), [text]);
  const [displayedText, setDisplayedText] = useState("");
  const [typed, setTyped] = useState(false);
  const voices = useContext(SpeechVoiceContext), voicesRef = useRef(voices);
  voicesRef.current = voices;
  /** Cancels the pending close. */
  const dismissTimerRef = useRef<(() => void) | null>(null);
  const skipTypingRef = useRef<(() => void) | null>(null);
  /** The skip of a click: it completes the line if it is being typed; if not, it closes it. */
  const skipRef = useRef<(() => void) | null>(null);
  const fastSyncedRef = useRef<(() => void) | null>(null);
  const instant = charsPerSecond === Number.POSITIVE_INFINITY;
  const persistentRef = useRef(persistent);
  persistentRef.current = persistent;
  const onTypingDoneRef = useRef(onTypingDone);
  onTypingDoneRef.current = onTypingDone;

  // ── Layout: once per line, with the real font. The size is the final one from the first letter, and the text comes already broken (Troika does not
  // break it again). ──
  const measure = useSpeechMeasure(speechFont()), textScale = useTextScale(), fontSize = FONT_SIZE * textScale;
  const { wrappedText, bubbleWidth, bubbleHeight } = useMemo(() => {
    if (!measure || normalizedText.length === 0) return { wrappedText: "", bubbleWidth: 0, bubbleHeight: 0 };
    const layout = layoutSpeechText(normalizedText, measure, scaledSpeechLayout(textScale));
    return {
      wrappedText: layout.lines.join("\n"),
      bubbleWidth: Math.max(MIN_WIDTH, layout.widthEm * fontSize + PAD_X * 2),
      bubbleHeight: layout.lines.length * fontSize * LINE_HEIGHT + PAD_Y * 2,
    };
  }, [fontSize, measure, normalizedText, textScale]);

  // ── Typing ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!visible || wrappedText.length === 0) return;

    if (instant) {
      let frame: number | null = null;
      let finished = false;
      // Troika finishes preparing the glyphs before closing. Two frames are enough to draw the whole line even with software rendering, without a
      // pause for reading.
      fastSyncedRef.current = () => {
        if (finished) return;
        finished = true;
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            onLetterRevealed?.();
            onTypingDoneRef.current?.(trigger);
            if (onDismiss && !persistentRef.current) onDismiss();
          });
        });
      };
      return () => {
        fastSyncedRef.current = null;
        if (frame !== null) cancelAnimationFrame(frame);
      };
    }

    let index = 0;
    let charsSinceLastSound = 0;
    const msPerChar = Math.max(14, Math.floor(1000 / Math.max(1, charsPerSecond)));
    const charsPerSound = Math.max(1, Math.round(charsPerSecond / 8));
    // The clock of the game: while paused, nothing is typed or closed.
    const clock = getGameRuntime()?.getClock() ?? systemClock;
    /** Cancels the next letter. */
    const timerHolder: { current: (() => void) | null } = { current: null };
    setTyped(false);

    // A single close: by reading time or by a click, never both.
    let closed = false;
    const close = () => {
      if (closed || !onDismiss || persistentRef.current) return;
      closed = true;
      silence?.();
      dismissTimerRef.current?.();
      dismissTimerRef.current = null;
      onDismiss();
    };

    // With a voice, the phrase lasts as long as the recording; the text is typed at the same time.
    const { voice: voiceId, ms } = getSpeechState(), recording = voiceId === undefined ? null : voicesRef.current?.find(voiceId) ?? null;
    let speaking = recording !== null, heard = false, written = false;
    const silence = recording === null ? null : voicesRef.current!.player.say(recording, {
      onEnd: () => { speaking = false; heard = true; if (written) waitToRead(); },
      onFail: () => { speaking = false; if (written) waitToRead(); },
    });
    const startDismissTimer = () => {
      setTyped(true);
      written = true;
      onTypingDoneRef.current?.(trigger);
      if (!speaking) waitToRead();
    };
    const waitToRead = () => {
      if (onDismiss && !persistentRef.current) {
        const wordCount = normalizedText.trim().split(/\s+/).filter(Boolean).length;
        const readMs = heard ? AFTER_VOICE_MS : ms ?? clamp(wordCount * MS_PER_WORD_READ, MIN_READ_MS, MAX_READ_MS);
        dismissTimerRef.current = clock.setTimeout(close, readMs);
      }
    };

    skipTypingRef.current = () => {
      timerHolder.current?.();
      timerHolder.current = null;
      setDisplayedText(wrappedText);
      skipTypingRef.current = null;
      startDismissTimer();
    };

    const skip = () => {
      if (skipTypingRef.current) skipTypingRef.current();
      else close();
    };
    skipRef.current = skip;
    const offSkip = registerSpeechSkip(skip);

    const reveal = () => {
      index += 1;
      const newChar = wrappedText[index - 1];
      setDisplayedText(wrappedText.slice(0, index));

      if (onLetterRevealed && newChar && newChar !== " " && newChar !== "\n") {
        charsSinceLastSound += 1;
        if (charsSinceLastSound >= charsPerSound) {
          charsSinceLastSound = 0;
          onLetterRevealed();
        }
      }

      if (index >= wrappedText.length) {
        timerHolder.current = null;
        skipTypingRef.current = null;
        startDismissTimer();
      } else timerHolder.current = clock.setTimeout(reveal, msPerChar);
    };
    timerHolder.current = clock.setTimeout(reveal, msPerChar);

    return () => {
      closed = true;
      silence?.();
      offSkip();
      skipRef.current = null;
      timerHolder.current?.();
      timerHolder.current = null;
      skipTypingRef.current = null;
      dismissTimerRef.current?.();
      dismissTimerRef.current = null;
    };
  }, [charsPerSecond, instant, wrappedText, normalizedText, onDismiss, onLetterRevealed, trigger, visible]);

  const renderedText = instant ? wrappedText : displayedText;

  const shouldShowLeft = useMemo(() => {
    const worldEdgePadding = 0.9;
    const spaceLeft = playerPosition[0] - ground.minX - worldEdgePadding;
    const spaceRight = ground.maxX - playerPosition[0] - worldEdgePadding;
    return spaceLeft > spaceRight;
  }, [ground.maxX, ground.minX, playerPosition]);

  const depthScale = useSceneStore((state) => state.scene.depthScale);
  const spriteScale = useMemo(() => {
    return sceneSpriteScale(depthScale, playerPosition[2], undefined, playerPosition[0]);
  }, [depthScale, playerPosition]);

  // ── Silhouette: fill, outline and shadow with the same path ────────────────
  const geometries = useMemo(() => {
    if (bubbleWidth === 0) return null;
    const halfH = bubbleHeight / 2;
    const params: BubbleShapeParams = {
      width: bubbleWidth,
      height: bubbleHeight,
      radius: RADIUS,
      // The tail comes out on the side of whoever speaks (the bubble goes on the other).
      tailSide: shouldShowLeft ? "right" : "left",
      tailY: Math.max(-halfH + RADIUS + TAIL.halfBase, halfH - TAIL.fromTop),
      tailHalfBase: TAIL.halfBase,
      tailLength: TAIL.length,
      tailDrop: TAIL.drop,
    };
    return {
      fill: new ShapeGeometry(bubbleShape(params), 6),
      border: new ShapeGeometry(bubbleShape(inflateBubble(params, BORDER)), 6),
    };
  }, [bubbleHeight, bubbleWidth, shouldShowLeft]);
  useEffect(
    () => () => {
      geometries?.fill.dispose();
      geometries?.border.dispose();
    },
    [geometries],
  );

  // ── Bounce on appearing, and the "click to go on" mark ─────────────────────
  const popRef = useRef<Group | null>(null);
  const cueRef = useRef<Mesh | null>(null);
  const ageRef = useRef(0);
  useFrame((_, delta) => {
    const now = (ageRef.current += delta);
    const t = now / POP_SECONDS;
    if (popRef.current) popRef.current.scale.setScalar(instant ? 1 : popScale(t));
    if (cueRef.current) cueRef.current.position.y = -bubbleHeight / 2 + PAD_Y * 0.55 + Math.sin(now * 6) * 0.025;
  });

  // The bubble can always be read, even if a painted wall covers it: all its meshes go last and without a depth test (drei does not always pass those
  // flags on through JSX).
  const bubbleGroupRef = useRef<Group | null>(null);
  useEffect(() => {
    if (!visible) return;
    const root = bubbleGroupRef.current;
    if (!root) return;
    root.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      mesh.renderOrder = Math.max(mesh.renderOrder, BUBBLE_RENDER_ORDER);
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!m) continue;
        m.depthTest = false;
        m.depthWrite = false;
        m.transparent = true;
        m.needsUpdate = true;
      }
    });
  }, [visible, displayedText, geometries]);

  if (!visible || normalizedText.length === 0 || !geometries) {
    return null;
  }

  const spriteHalfWidthWorld = Math.max(SPRITE_HALF_WIDTH_WORLD, spriteScale * SPRITE_HALF_WIDTH_FACTOR);
  const sideOffset = spriteHalfWidthWorld + BUBBLE_GAP_WORLD;
  const offsetY = (2 * spriteScale) + SPRITE_CENTER_Y_OFFSET + BUBBLE_HEADROOM;
  const bubbleCenterX = shouldShowLeft ? -sideOffset - bubbleWidth / 2 : sideOffset + bubbleWidth / 2;
  const showCue = typed && !instant && !persistent && Boolean(onDismiss);

  return (
    <group
      ref={bubbleGroupRef}
      position={[0, offsetY, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        skipRef.current?.();
      }}
    >
      {/* It grows from whoever speaks. */}
      <group ref={popRef}>
        <group position={[bubbleCenterX, -bubbleHeight / 2, 0.03]}>
          <mesh geometry={geometries.border} position={[SHADOW_OFFSET[0], SHADOW_OFFSET[1], -0.004]} renderOrder={BUBBLE_RENDER_ORDER}>
            <meshBasicMaterial color={COLORS.shadow} transparent opacity={SHADOW_OPACITY} toneMapped={false} depthTest={false} />
          </mesh>
          <mesh geometry={geometries.border} position={[0, 0, -0.002]} renderOrder={BUBBLE_RENDER_ORDER + 1}>
            <meshBasicMaterial color={COLORS.ink} toneMapped={false} depthTest={false} />
          </mesh>
          <mesh geometry={geometries.fill} renderOrder={BUBBLE_RENDER_ORDER + 2}>
            <meshBasicMaterial color={COLORS.paper} toneMapped={false} depthTest={false} />
          </mesh>
          <Text
            key={instant ? trigger : "typewriter"}
            onSync={instant ? () => fastSyncedRef.current?.() : undefined}
            font={speechFont()}
            position={[-bubbleWidth / 2 + PAD_X, bubbleHeight / 2 - PAD_Y, 0.012]}
            color={COLORS.ink}
            anchorX="left"
            anchorY="top"
            whiteSpace="nowrap"
            lineHeight={LINE_HEIGHT}
            fontSize={fontSize}
            textAlign="left"
            renderOrder={BUBBLE_RENDER_ORDER + 3}
            material-depthTest={false}
          >
            {renderedText}
          </Text>
          {showCue && (
            // A triangle pointing down at the corner: the line waits for a click (or closes by itself).
            <mesh
              ref={cueRef}
              position={[bubbleWidth / 2 - PAD_X * 0.75, -bubbleHeight / 2 + PAD_Y * 0.55, 0.014]}
              rotation={[0, 0, -Math.PI / 2]}
              renderOrder={BUBBLE_RENDER_ORDER + 4}
            >
              <circleGeometry args={[0.075, 3]} />
              <meshBasicMaterial color={COLORS.ink} toneMapped={false} depthTest={false} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
}
