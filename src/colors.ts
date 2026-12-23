import type { Project } from './db';

// The ids are stored on projects, so they must not change, even where the colour is now another shade.
// The colours differ in lightness as well as in hue, to be told apart as small dots.
export const PROJECT_COLORS: Record<string, { name: string; color: string }> = {
  'red-500': { name: 'red', color: '#ef4444' },
  'orange-500': { name: 'orange', color: '#fa7706' },
  'amber-500': { name: 'brown', color: '#a17100' },
  'yellow-500': { name: 'yellow', color: '#fdbd20' },
  'lime-500': { name: 'lime', color: '#99e119' },
  'green-500': { name: 'green', color: '#07c669' },
  'emerald-500': { name: 'dark green', color: '#009031' },
  'teal-500': { name: 'mint', color: '#a5fcde' },
  'cyan-500': { name: 'cyan', color: '#01d8ef' },
  'sky-500': { name: 'sky blue', color: '#1fa3fb' },
  'blue-500': { name: 'blue', color: '#096cf3' },
  'indigo-500': { name: 'lavender', color: '#c6c6fe' },
  'violet-500': { name: 'violet', color: '#9542dd' },
  'purple-500': { name: 'mauve', color: '#a276b0' },
  'fuchsia-500': { name: 'orchid', color: '#e772ff' },
  'pink-500': { name: 'magenta', color: '#dd339d' },
  'rose-500': { name: 'pink', color: '#ff96b1' },
};

export const colorOf = (project?: Project) =>
  PROJECT_COLORS[project?.colorId ?? '']?.color ?? '#8aa8a1';

/** Every colour, each as far as possible from those before it. New projects take the first free one. */
export const PICK_ORDER = [
  'orange-500',
  'blue-500',
  'teal-500',
  'emerald-500',
  'fuchsia-500',
  'lime-500',
  'violet-500',
  'indigo-500',
  'amber-500',
  'pink-500',
  'yellow-500',
  'rose-500',
  'cyan-500',
  'purple-500',
  'sky-500',
  'green-500',
  'red-500',
];

export function nextColorId(projects: Project[]): string {
  const used = new Set(projects.map((p) => p.colorId));
  return PICK_ORDER.find((id) => !used.has(id)) ?? PICK_ORDER[projects.length % PICK_ORDER.length];
}
