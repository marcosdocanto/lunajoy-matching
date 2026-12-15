import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Icon } from "./Artwork";

function position(sheet: HTMLDialogElement, anchor: HTMLElement) {
  const box = anchor.getBoundingClientRect();
  sheet.style.removeProperty("top");
  sheet.style.removeProperty("left");
  if (innerWidth < 700) return;
  const x = Math.min(
    Math.max(box.left, 14),
    innerWidth - sheet.offsetWidth - 14,
  );
  const below = box.bottom + 6;
  const above = box.top - sheet.offsetHeight - 6;
  const y =
    below + sheet.offsetHeight + 14 > innerHeight && above >= 14
      ? above
      : Math.min(below, innerHeight - sheet.offsetHeight - 14);
  sheet.style.transformOrigin =
    box.left + box.width / 2 - x + "px " + (box.top > y ? "bottom" : "top");
  sheet.style.left = x + "px";
  sheet.style.top = Math.max(12, y) + "px";
}

function navigate(event: KeyboardEvent<HTMLDialogElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const options = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
      "[data-option], [data-zone]",
    ),
  ];
  if (!options.length) return;
  event.preventDefault();
  const index = options.findIndex((el) => el === document.activeElement);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End" || (index < 0 && event.key === "ArrowUp")
        ? options.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) %
          options.length;
  options[next].focus();
}

export function Sheet({
  title,
  anchor,
  close,
  children,
}: {
  title: string;
  anchor?: HTMLElement;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement;
    el.showModal();
    function resize() {
      if (anchor) position(el, anchor);
    }
    resize();
    const selected = el.querySelector<HTMLButtonElement>(
      "[data-option][aria-pressed=true], [data-zone][aria-pressed=true]",
    );
    selected?.focus({ preventScroll: true });
    selected?.scrollIntoView({ block: "nearest" });
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      el.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, [anchor]);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="modal-title"
      id="sheet"
      className={anchor ? "picker" : ""}
      onKeyDown={navigate}
      onCancel={close}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const b = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < b.left ||
          event.clientX > b.right ||
          event.clientY < b.top ||
          event.clientY > b.bottom
        )
          close();
      }}
    >
      <div className="bar">
        <h2 id="modal-title">{title}</h2>
        <button
          className="close"
          aria-label="Close"
          data-close=""
          onClick={close}
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="detail">{children}</div>
    </dialog>
  );
}
