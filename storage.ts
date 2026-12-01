import type { Task } from './model';

export function serializeTasks(tasks: Task[]): string {
  return JSON.stringify({ app: 'Orbite', version: 1, tasks }, null, 2) + '\n';
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function timestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 8.64e15;
}

// Validate the whole document before changing the current board.
export function parseTasks(text: string): Task[] {
  let document: unknown;
  try { document = JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new Error('This file is not valid JSON.'); }
  if (!record(document) || document.app !== 'Orbite' || document.version !== 1 || !Array.isArray(document.tasks)) {
    throw new Error('Choose an Orbite JSON file (version 1).');
  }
  const ids = new Set<string>();
  return document.tasks.map((task, index) => {
    const invalid = () => new Error(`Task ${index + 1} contains invalid or missing data.`);
    if (!record(task) || typeof task.id !== 'string' || !task.id.trim() || ids.has(task.id) ||
        ['__proto__', 'constructor', 'prototype'].includes(task.id) ||
        typeof task.title !== 'string' || !task.title.trim() || typeof task.description !== 'string' ||
        typeof task.importance !== 'number' || !Number.isInteger(task.importance) || task.importance < 0 || task.importance > 100 ||
        !timestamp(task.createdAt) || !(task.deadline === null || timestamp(task.deadline)) ||
        !['maybe', 'working', 'waiting', 'done'].includes(task.status as string) ||
        typeof task.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(task.color) || !Array.isArray(task.steps)) throw invalid();
    ids.add(task.id);
    const stepIds = new Set<string>();
    const steps = task.steps.map(step => {
      if (!record(step) || typeof step.id !== 'string' || !step.id.trim() || stepIds.has(step.id) ||
          typeof step.label !== 'string' || typeof step.done !== 'boolean') throw invalid();
      stepIds.add(step.id);
      return { id: step.id, label: step.label, done: step.done };
    });
    return { id: task.id, title: task.title, description: task.description, importance: task.importance,
      createdAt: task.createdAt, deadline: task.deadline, status: task.status as Task['status'], color: task.color, steps };
  });
}
