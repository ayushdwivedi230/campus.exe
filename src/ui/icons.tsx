export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    sound: "M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14",
    mute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",
    settings: "M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6",
    pause: "M8 5v14m8-14v14",
    expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
    pin: "M12 21s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z M12 7v4",
    flag: "M5 21V4m1 1c5-4 8 4 14 0v10c-6 4-9-4-14 0",
    keys: "M2 6h20v13H2z M5 10h2m2 0h2m2 0h2m2 0h2m-13 5h12",
    arrow: "m9 5 7 7-7 7",
    bolt: "m14 2-9 12h6l-1 8 9-13h-6z",
    heart: "M2 6h3V3h5v3h4V3h5v3h3v8h-3v3h-3v3h-3v2h-2v-2H8v-3H5v-3H2z",
    slip: "M5 3h14v18H5z M8 7h8m-8 4h8m-8 4h4",
    close: "m5 5 14 14M19 5 5 19",
    game: "M3 7h18l2 11h-5l-3-3H9l-3 3H1z M5 10v5m-2-2h5m7-3h2m1 3h2",
  };
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "heart" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "pause" ? 3 : 1.7}
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Mark() {
  return (
    <svg width="38" height="38" viewBox="0 0 32 32" aria-hidden="true">
      <path
        fill="#b8a1ff"
        d="M8 3h17v4h4v16h-4v5h-4v-4h-5v5h-5v-5H7v3H3V10h5z"
      />
      <path fill="#20192e" d="M9 11h5v6H9zm10 0h5v6h-5z" />
      <path fill="#fff" d="M10 11h2v2h-2zm10 0h2v2h-2z" />
    </svg>
  );
}
