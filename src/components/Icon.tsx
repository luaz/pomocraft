const PATHS = {
  pause: 'M8 5v14M16 5v14',
  play: 'm8 5 11 7-11 7Z',
  stop: 'M6 6h12v12H6Z',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  water: 'M2 8c3-4 5 4 8 0s5 4 8 0 4 0 4 0M2 15c3-4 5 4 8 0s5 4 8 0 4 0 4 0',
  fish: 'M3 12c4-6 11-6 15 0-4 6-11 6-15 0ZM18 12l4-4v8ZM7.5 11h.01',
  frog: 'M5.5 10a3 3 0 1 1 5.2-2.3h2.6a3 3 0 1 1 5.2 2.3c1.6 1.2 2.5 2.7 2.5 4.3 0 3.2-4 5.2-9 5.2s-9-2-9-5.2c0-1.6.9-3.1 2.5-4.3ZM7.5 14c2.5 2 6.5 2 9 0M8 7.5h.01M16 7.5h.01',
  fairy:
    'M14 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM12 7v13M12 11.500C9.500 7 3.500 5 2.500 7.500S6 13.500 12 13M12 11.500C14.500 7 20.500 5 21.500 7.500S18 13.500 12 13M12 13.500c-3.500.5-6.500 2.500-5.500 4.500s4 .5 5.500-3M12 13.500c3.500.5 6.500 2.500 5.500 4.500s-4 .5-5.500-3',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  down: 'm6 9 6 6 6-6',
  todo: 'm4 12 5 5L20 6',
  note: 'M6 3h8l5 5v13H6ZM14 3v5h5M9.5 13h6M9.5 17h4',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
