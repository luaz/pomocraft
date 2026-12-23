import type { Task } from '../db';
import { Dialog } from './Dialog';
import { Notes } from './Notes';

/** The todos and the note of a task, for when the plan is away. */
export function NotesDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  return (
    <Dialog title={task.name} onClose={onClose}>
      <Notes task={task} offerNote />
    </Dialog>
  );
}
