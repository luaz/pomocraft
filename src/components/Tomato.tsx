/** One tomato stands for finished focus sessions: that is what "pomodoro" means. */
export function Tomato({ faded }: { faded?: boolean }) {
  return (
    <svg className={faded ? 'tomato faded' : 'tomato'} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#ee5a4a"
        d="M12 6.4c5.8-1.7 9.8 1.5 9.8 6.6 0 5.3-4.3 9-9.8 9s-9.8-3.7-9.8-9c0-5.1 4-8.3 9.8-6.600Z"
      />
      <path
        fill="#6fb75a"
        d="M12 7.800c-1.2 1.6-2.9 2.3-4.7 2 .8-.9 1.1-1.8 1.1-2.7-1.2.2-2.3-.1-3.2-.8 1.8-1.2 3.6-1.5 5.3-.8L11.3 2h1.900l.3 3.500c1.7-.7 3.5-.4 5.3.8-.9.7-2 1-3.2.8 0 .9.3 1.8 1.1 2.7-1.8.3-3.5-.4-4.7-2Z"
      />
      <g fill="#5a1713">
        <circle cx="8.7" cy="14" r="1.2" />
        <circle cx="15.3" cy="14" r="1.2" />
      </g>
      <path
        fill="none"
        stroke="#5a1713"
        strokeWidth="1.3"
        strokeLinecap="round"
        d="M10.3 16.300c.9 1.1 2.5 1.1 3.4 0"
      />
    </svg>
  );
}
