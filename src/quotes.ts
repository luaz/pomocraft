import { stored } from './stored';

export interface Quote {
  text: string;
  author?: string;
}

/** Shown in this order, one for each focus. Those without an author are from the pictures. */
export const QUOTES: Quote[] = [
  { text: 'Procrastination is the thief of time.', author: 'Edward Young' },
  { text: 'Focus is a skill. Train it like a muscle.' },
  { text: 'The only way to do great work is to love what you do.', author: 'Steve Jobs' },
  { text: '拖延是温柔的自毁' },
  {
    text: 'Success is the sum of small efforts repeated day in and day out.',
    author: 'Robert Collier',
  },
  { text: 'Scrolling won’t build the life you want.' },
  {
    text: 'The successful warrior is the average man, with laser-like focus.',
    author: 'Bruce Lee',
  },
  { text: 'Your brain wants dopamine. Give it progress instead.' },
  {
    text: 'You will never find time for anything. If you want time you must make it.',
    author: 'Charles Buxton',
  },
  { text: '一分心，就离目标远了一步' },
  { text: 'The best way to predict the future is to create it.', author: 'Peter Drucker' },
  { text: 'This moment is sacred. Honor it with focus.' },
  { text: 'Your future is created by what you do today, not tomorrow.', author: 'Robert Kiyosaki' },
  { text: 'Distraction: the saboteur disguised as harmless amusement.' },
  { text: 'Don’t wait. The time will never be just right.', author: 'Napoleon Hill' },
  { text: '道無常形，心無畏則行無礙' },
  {
    text: 'The key is not to prioritize what’s on your schedule, but to schedule your priorities.',
    author: 'Stephen Covey',
  },
  { text: 'Protect your focus like it’s your future, because it is.' },
  { text: 'The future depends on what you do today.', author: 'Mahatma Gandhi' },
  { text: 'Keep the progress flowing.' },
];

/** Goes up by one with each focus and picks its quote, or its picture. None returns before all were shown. */
export const focusTurn = stored<number>('pomocraft.turn', (saved) =>
  Number.isSafeInteger(saved) && (saved as number) >= 0 ? (saved as number) : 0,
);

export const nextTurn = () => focusTurn.set(focusTurn.get() + 1);
