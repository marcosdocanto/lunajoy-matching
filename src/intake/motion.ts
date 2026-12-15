import { useEffect } from "react";

export function motionAllowed() {
  return (
    !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !document.documentElement.hasAttribute("data-keyboard")
  );
}

export function useMotionPreferences() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    function stopMotion() {
      for (const a of document.getAnimations()) a.cancel();
    }
    function keyboard(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      root.setAttribute("data-keyboard", "");
      stopMotion();
    }
    function pointer() {
      root.removeAttribute("data-keyboard");
    }
    function change() {
      if (reduced.matches) stopMotion();
    }
    document.addEventListener("keydown", keyboard);
    document.addEventListener("pointerdown", pointer);
    reduced.addEventListener("change", change);
    return () => {
      document.removeEventListener("keydown", keyboard);
      document.removeEventListener("pointerdown", pointer);
      reduced.removeEventListener("change", change);
      pointer();
    };
  }, []);
}
const $ = (selector: string) => document.querySelector(selector);
const snap = "cubic-bezier(.23,1,.32,1)";
const effects = new WeakMap<Element, Animation>();
export function play(
  el: Element | null,
  frames: Keyframe[],
  duration = 240,
  delay = 0,
) {
  if (!el || !motionAllowed()) return;
  effects.get(el)?.cancel();
  effects.set(
    el,
    el.animate(frames, { duration, delay, easing: snap, fill: "backwards" }),
  );
}
export function enter(el: Element | null, delay = 0, distance = 9) {
  play(
    el,
    [
      { opacity: 0, transform: "translateY(" + distance + "px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    270,
    delay,
  );
}
export function intro(initial: boolean) {
  if (!motionAllowed()) return;
  if (initial)
    play(
      $("#home circle"),
      [
        { transform: "translateX(-8px)", opacity: 0.25 },
        { transform: "translateX(0)", opacity: 1 },
      ],
      480,
    );
  enter($("#title"), 0, 6);
  enter($("#hint"), 22, 6);
  const items = [...document.querySelectorAll("#choices > :not([hidden])")];
  items.forEach((el, i) => enter(el, i * 38 + 40));
  document.querySelectorAll(".stage-art").forEach((el, i) =>
    play(
      el,
      [
        { opacity: 0, transform: "translateY(6px) scale(.97)" },
        { opacity: 1, transform: "translateY(0) scale(1)" },
      ],
      290,
      70 + i * 45,
    ),
  );
  if ($("#navigation:not([hidden])")) enter($("#navigation"), 110, 5);
}
export function selectMotion(el: Element, wasLocked: boolean) {
  if (!motionAllowed()) return;
  if (!el.closest(".pair, .periods"))
    play(
      el,
      [
        { transform: "scale(.956)" },
        { transform: "scale(1.035)", offset: 0.42 },
        { transform: "scale(1)" },
      ],
      255,
    );
  if (wasLocked && $("#next:enabled")) {
    play(
      $("#next"),
      [
        { transform: "scale(.985)" },
        { transform: "scale(1.012)", offset: 0.48 },
        { transform: "scale(1)" },
      ],
      270,
    );
    play(
      $("#next .arrow"),
      [
        { opacity: 0, transform: "translateX(-3px)" },
        { opacity: 1, transform: "translateX(0)" },
      ],
      260,
      45,
    );
  }
}
export function showMatches() {
  enter($(".overview"));
  document.querySelectorAll("#people article").forEach((row, i) => {
    const stagger = Math.min(i, 2) * 56;
    enter(row, 45 + stagger, 14);
    play(
      row.querySelector(".face"),
      [
        { opacity: 0.1, transform: "rotate(-7deg) scale(.9)" },
        { opacity: 1, transform: "rotate(0deg) scale(1)" },
      ],
      360,
      70 + stagger,
    );
  });
  enter($("#notice"), 170, 4);
}
