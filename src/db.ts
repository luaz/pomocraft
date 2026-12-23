import Dexie, { type EntityTable, type Table } from 'dexie';

// People's history lives in this browser database and nowhere else. The name, the version numbers and
// the meaning of existing fields must stay readable: to change the shape, add a new db.version(n).
// A new optional field that is not an index needs no new version.

/** One finished focus session. `timestamp` is an ISO string for the moment it ended. */
export interface Pomo {
  id?: number;
  timestamp: string;
  taskId: number;
  projectId: number;
  pomoCount: number;
  secondCount: number;
}

export interface Todo {
  /** Unique within its task. */
  id: number;
  text: string;
  done: boolean;
}

export interface Task {
  id: number;
  name: string;
  /** 0 means no project. */
  projectId?: number;
  /** 0 means deleted. */
  active: number;
  /** May hold 'completed' or 'keep'. Missing on the oldest rows, which used `completed: 1`. */
  tags?: string[];
  completed?: number;
  sortOrder?: number;
  pomoCount?: number;
  secondCount?: number;
  /** ISO string. Missing on tasks from before version 2.1. */
  createdAt?: string;
  /** Missing on tasks from before version 2.3, as are `todos`. */
  note?: string;
  todos?: Todo[];
}

export interface Project {
  id: number;
  name: string;
  /** 0 means deleted. */
  active: number;
  colorId?: string;
  pomoCount?: number;
  secondCount?: number;
}

export const db = new Dexie('pomocraft-main') as Dexie & {
  pomo: Table<Pomo, number>;
  task: EntityTable<Task, 'id'>;
  project: EntityTable<Project, 'id'>;
};

db.version(1).stores({
  pomo: 'id++, timestamp, taskId, projectId',
  task: 'id++, projectId, active',
  project: 'id++, active',
});
db.version(2).stores({
  pomo: 'id++, timestamp, taskId, projectId',
  task: 'id++, projectId, active, sortOrder',
  project: 'id++, active',
});
