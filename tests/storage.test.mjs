import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTasks, serializeTasks } from '../storage.ts';

const task = {
  id: 'task-1', title: 'Préparer la revue', description: 'Notes\nDeuxième ligne',
  steps: [{ id: 'step-1', label: 'Vérifier', done: true }], importance: 81,
  createdAt: 1795710000000, deadline: 1795800000000, status: 'waiting', color: '#baaddf',
};

test('JSON round trip preserves every task field and all four statuses', () => {
  const tasks = ['maybe', 'working', 'waiting', 'done'].map((status, i) => ({ ...task, id: `task-${i}`, status }));
  assert.deepEqual(parseTasks(serializeTasks(tasks)), tasks);
  assert.deepEqual(parseTasks(serializeTasks([])), []);
  assert.deepEqual(parseTasks('\uFEFF' + serializeTasks([task])), [task]);
});

test('invalid documents and task data are rejected before loading', () => {
  for (const text of ['broken', 'null', '{}', '{"app":"Orbite","version":2,"tasks":[]}',
    serializeTasks([task, task]),
    ...[{ id: '__proto__' }, { status: 'unknown' }, { importance: 101 }, { importance: 1.5 }, { deadline: 'tomorrow' },
      { createdAt: 9e15 }, { title: '' }, { color: 'url(evil)' }, { steps: [{ id: 's', label: 'x', done: 'yes' }] },
      { steps: [task.steps[0], task.steps[0]] }].map(patch => serializeTasks([{ ...task, ...patch }]))]) {
    assert.throws(() => parseTasks(text));
  }
});
