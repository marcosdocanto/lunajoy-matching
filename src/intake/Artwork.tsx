import { label, type Intake } from "./catalog";

const icons = {
  clock:
    "M21.25 12a9.25 9.25 0 1 1-18.5 0 9.25 9.25 0 1 1 18.5 0ZM12 6.7v5.6l3.7 2.2",
  locate: "M3 10.4 21 3l-7.4 18-2.2-8.9Z",
  restart: "M3.5 4.5v5h5m-5 0a8.6 8.6 0 1 1 .4 6",
  heart:
    "M12 20.5C4 15 2.5 12 2.5 8.5A5 5 0 0 1 12 6.4a5 5 0 0 1 9.5 2.1c0 3.5-1.5 6.5-9.5 12Z",
  person:
    "M16 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4.8 20.5c.2-3.7 3-5.8 7.2-5.8s7 2.1 7.2 5.8Z",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5M12 7.9v.2",
  pencil: "M5 15 16 4q1-1 2.5.5t.5 2.5L8 18l-5 2zM14 6l4 4",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  back: "M20 12H5m6-6-6 6 6 6",
  check: "M4.5 12.5 10 18 20 7",
  calendar:
    "M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM7 3v4m10-4v4M3 10h18",
  plus: "M5 12h14M12 5v14",
  close: "M6 6l12 12M18 6 6 18",
};

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      className={`icon ${name}`}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
// Small marks are drawn on the same 24-unit grid as navigation icons.
const portraits = {
  woman: {
    hair: "M8 15.5H4.1c1.2-1.9 1.2-4.7 1.4-7C5.7 4.3 8.1 2 12 2s6.3 2.3 6.5 6.5c.2 2.3.2 5.1 1.4 7H16L15 13c1-1 1.4-2.5 1.4-4.2A7.5 7.5 0 0 1 12 5.9a7.4 7.4 0 0 1-4.4 2.9c0 1.7.4 3.2 1.4 4.2Z",
    face: "M9 13q3 3.1 6 0",
    coat: "M3.5 21.6c.5-2.5 2.6-4 5.1-4.6q3.4 4 6.8 0c2.5.6 4.6 2.1 5.1 4.6Z",
  },
  man: {
    hair: "M6.7 9.2V7C6.7 3.4 9 2.3 12 2.3h5.4v5.9L14 6.2c-1.5 1.5-4.4 2.1-7.3 1.9Z",
    face: "M6.7 8.3c0 3.2 2.4 6 5.3 6s5.4-2.8 5.4-6",
    coat: "M3 21.6c.4-2.9 2.6-4.4 6-5q3 2.4 6 0c3.4.6 5.6 2.1 6 5Z",
  },
  nonbinary: {
    hair: "M6.8 8.9C4.4 8 5 4.7 7.4 4.4 7.6 2.7 9.4 2 11 2.7c1.1-1.6 4.1-1.2 4.7.6 2.5-.1 3.7 3.6 1.5 5.6l-2-2q-4 1.9-8.4.6Z",
    face: "M6.8 8.8c.2 3.2 2.6 5.6 5.2 5.6s5-2.4 5.2-5.6",
    coat: "M3 21.6c.2-3 2.5-4.6 6-5.4l3 5.4 3-5.4c3.5.8 5.8 2.4 6 5.4Z",
  },
};
const paths = {
  anyGender:
    "M12 12c-1.6-2-3.2-4.5-5.6-4.5a4.5 4.5 0 0 0 0 9c4.5 0 6.6-9 11.2-9a4.5 4.5 0 0 1 0 9c-2.4 0-4-2.5-5.6-4.5Z",
  anxiety: "M2 13c2 0 3-8 5-8s2 14 5 14 3-11 5-11 2 5 5 5",
  depression:
    "M6.6 16a4.5 4.5 0 0 1-.25-9 6 6 0 0 1 11.4 1A4 4 0 0 1 18 16H6.6ZM7 20h10",
  trauma:
    "M12 2.7Q8.4 5.4 4 6v5.6c0 4.4 4.4 8.2 8 9.8 3.6-1.6 8-5.4 8-9.8V6q-4.4-.6-8-3.3ZM9 12l2 2 4-4",
  perinatal:
    "M12 20C7 16 3 13 3 8.5A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 2.5C21 13 17 16 12 20ZM10 11.5a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  couples:
    "M14.8 12a6.1 6.1 0 1 1-12.2 0 6.1 6.1 0 0 1 12.2 0Zm6.6 0a6.1 6.1 0 1 1-12.2 0 6.1 6.1 0 0 1 12.2 0Z",
  morning: "M6 14a6 6 0 0 1 12 0M12 2v2M3 7l1.6 1.4M21 7l-1.6 1.4",
  afternoon:
    "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2M12 20v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5",
  evening: "M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z",
};

export function Motif({ name }: { name: string }) {
  if (Object.hasOwn(portraits, name)) {
    const { hair, face, coat } = portraits[name as keyof typeof portraits];
    return (
      <svg
        className="motif person"
        viewBox="1 1 22 22"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeWidth="1.55"
      >
        <path d={coat} />
        <g className="head">
          <path d={hair} />
          <path d={face} />
        </g>
      </svg>
    );
  }
  if (!Object.hasOwn(paths, name)) return null;
  return (
    <svg
      className="motif"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth="1.65"
    >
      {name === "morning" && <path d="M2 17h20M6 20h12" />}
      <path className="symbol" d={paths[name as keyof typeof paths]} />
    </svg>
  );
}
export function InsurerLogo({ plan }: { plan: Intake["insurance_provider"] }) {
  // These local SVG wordmarks already scale to their container.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="insurer-logo"
      data-insurer={plan}
      src={`/insurers/${plan}.svg`}
      alt={label(plan)}
      draggable={false}
    />
  );
}

// Fictional portraits in two local contact sheets, ordered by clinician ID.
export function Portrait({ id }: { id: string }) {
  const number = Number(id.slice(1));
  const extended = number >= 10;
  const index = number - (extended ? 10 : 1);
  const size = extended ? 4 : 3;
  const x = ((index % size) * 100) / (size - 1);
  const y = (Math.floor(index / size) * 100) / (size - 1);

  return (
    <span
      aria-hidden="true"
      className={extended ? "face extended" : "face"}
      style={{ backgroundPosition: `${x}% ${y}%` }}
    />
  );
}
