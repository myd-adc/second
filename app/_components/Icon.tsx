const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4 4",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  locate: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm0-3v3m0 12v3m9-9h-3M6 12H3",
  back: "m14 6-6 6 6 6",
  edit: "M5 19l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L9 18l-4 1Z",
  route: "M20 4 4 11l7 2 2 7 7-16Z",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  map: "m9 5-5 2v12l5-2 6 2 5-2V5l-5 2-6-2Zm0 0v12m6-10v12",
  check: "m5 12.5 4.5 4.5L19 7.5",
  alert: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4.5v4m0 3v.01",
  close: "M6 6l12 12M18 6 6 18",
  chevron: "m7 10 5 5 5-5",
  offline: "M4 4l16 16M8.5 15.5a5 5 0 0 1 6-.8M5.5 12a9 9 0 0 1 4-2.300M18.500 12a9 9 0 0 0-5-2.500M12 19h.01",
} as const;

export type IconName = keyof typeof PATHS;

/** Decorative by design: the control around it carries the accessible name. */
export default function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
