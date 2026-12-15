import { useRef, useLayoutEffect } from "react";
import { motionAllowed } from "./motion";

// Rotation is a sequence of actual camera angles. No WebGL, runtime 3D
// engine, or external requests. Frame 0 is also the static illustration.
const objects = {
  therapy: "chair",
  medication: "bottle",
  flexible: "calendar",
  immediate: "clock",
};

const views = 12;
const angle = (i: number) => `translate3d(${(-100 * i) / views}%,0,0)`;
type Turn = { from: number; to: number; animation?: Animation };
const running = new WeakMap<HTMLElement, Turn>();

// Move one whole frame per step on the compositor. If a tap interrupts
// the hover preview, resume from the angle currently on screen.
function turn(strip: HTMLElement, selected: boolean, hovered = false) {
  const to = selected ? views - 1 : hovered ? 4 : 0;
  const old = running.get(strip);
  if (old?.to === to) return;
  let from = old?.to ?? 0;
  if (old?.animation?.effect && old.animation.playState !== "idle") {
    const progress = old.animation.effect.getComputedTiming().progress ?? 1;
    from = Math.round(old.from + (old.to - old.from) * progress);
    old.animation.cancel();
  }
  strip.style.transform = angle(to);
  const state: Turn = { from, to };
  running.set(strip, state);
  if (!old || !motionAllowed() || from === to) return;
  const count = Math.abs(to - from);
  state.animation = strip.animate(
    [{ transform: angle(from) }, { transform: angle(to) }],
    { duration: 60 + count * 22, easing: `steps(${count},end)` },
  );
  state.animation.onfinish = () => {
    state.animation = undefined;
  };
}

export function SceneButton({
  name,
  selected,
  title,
  description,
  disabled,
  onSelect,
  children,
}: {
  name: keyof typeof objects;
  selected: boolean;
  title: string;
  description: string;
  disabled: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  const strip = useRef<HTMLSpanElement>(null);
  const hovered = useRef(false);
  useLayoutEffect(() => {
    if (strip.current) turn(strip.current, selected, hovered.current);
  }, [selected]);
  return (
    <button
      disabled={disabled}
      aria-pressed={selected}
      data-value={name}
      onClick={onSelect}
      onPointerEnter={(event) => {
        if (
          event.pointerType === "mouse" &&
          matchMedia("(hover:hover) and (pointer:fine)").matches &&
          strip.current
        ) {
          hovered.current = true;
          turn(strip.current, selected, true);
        }
      }}
      onPointerLeave={() => {
        hovered.current = false;
        if (strip.current) turn(strip.current, selected);
      }}
    >
      <span className="stage-art" aria-hidden="true">
        <span className="prop">
          <span
            className="strip"
            ref={strip}
            style={{ backgroundImage: `url('/objects/${objects[name]}.webp')` }}
          />
        </span>
      </span>
      {children}
      <strong>{title}</strong>
      <small>{description}</small>
    </button>
  );
}
