/** Means a break, wherever it shows: a steaming cup of tea on a lily pad. */
export function Teacup() {
  return (
    <svg className="teacup" viewBox="0 0 200 170" aria-hidden="true">
      <g className="steam">
        <path d="M78 62c-12-12 10-20 0-36" />
        <path d="M100 56c-13-13 11-24 0-44" />
        <path d="M122 62c-12-12 10-20 0-36" />
      </g>
      <path
        d="M100 124c52 0 88 9 88 21s-36 21-88 21-88-9-88-21c0-5 7-10 19-13l40 11-20-16c14-2 31-3 49-3Z"
        fill="#8cc474"
      />
      <path
        d="M100 145l66 9M100 145l20 19M100 145l-44 15M100 145l72-9"
        stroke="#5f9f5c"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <ellipse cx="100" cy="143" rx="48" ry="8" fill="#2f5b3f" opacity=".45" />
      <path
        d="M144 88c24-7 31 27-6 30"
        fill="none"
        stroke="#f6e3cf"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path d="M48 76h104c0 36-15 66-36 66H84c-21 0-36-30-36-66Z" fill="#fff6ea" />
      <path d="M128 76h24c0 36-15 66-36 66h-10c14-10 22-36 22-66Z" fill="#f0d9c0" />
      <ellipse cx="100" cy="76" rx="52" ry="12" fill="#fffaf2" />
      <ellipse cx="100" cy="77" rx="45" ry="8.500" fill="#d98a3a" />
      <path
        d="M68 76c8-4 22-5 34-5"
        stroke="#ffd27a"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <g transform="translate(88 122)" fill="#f3b3c8">
        <path d="M0 0C-14-3-18-11-16-18-8-17-2-10 0 0Z" fill="#e88dab" />
        <path d="M0 0C14-3 18-11 16-18 8-17 2-10 0 0Z" fill="#e88dab" />
        <path d="M0 0C-9-8-8-19 0-26 8-19 9-8 0 0Z" />
      </g>
    </svg>
  );
}
