import { useEffect, useRef, useState } from 'react';
import type { Task } from './model';
import { parseTasks, serializeTasks } from './storage';

export function useTaskFile(tasks: Task[], onLoad: (tasks: Task[]) => void) {
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useRef(onLoad); load.current = onLoad;
  const current = useRef(serializeTasks(tasks)); current.current = serializeTasks(tasks);
  const revision = useRef('');
  const saving = useRef(false);
  const conflict = useRef(false);
  const dirty = ready && current.current !== saved;

  useEffect(() => {
    let cancelled = false;
    async function start() {
      try {
        if (location.protocol === 'file:') throw new Error('Open Orbite using Lancer Orbite.command to enable automatic saving.');
        const response = await fetch('/api/tasks', { cache: 'no-store' });
        if (!response.ok) throw new Error('Unable to load Orbite-tasks.json. Check the file and restart Orbite.');
        const loaded = parseTasks(await response.text());
        if (cancelled) return;
        revision.current = response.headers.get('ETag') || '';
        const text = serializeTasks(loaded);
        current.current = text; setSaved(text); load.current(loaded); setReady(true);
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to load tasks.'); }
    }
    void start();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let lastSaved = saved;
    let active = true;
    async function flush() {
      if (saving.current || conflict.current || current.current === lastSaved) return;
      saving.current = true; setBusy(true);
      const snapshot = current.current;
      try {
        const response = await fetch('/api/tasks', {
          method: 'PUT', headers: { 'Content-Type': 'application/json', 'If-Match': revision.current }, body: snapshot,
        });
        if (response.status === 409) {
          conflict.current = true;
          throw new Error('The JSON file was changed elsewhere. Your changes are still on this board. Reload to use the file on disk.');
        }
        if (!response.ok) throw new Error('Automatic saving failed. Your changes remain on this board; retrying automatically.');
        revision.current = response.headers.get('ETag') || '';
        lastSaved = snapshot;
        if (active) { setSaved(snapshot); setError(''); }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : 'Automatic saving failed; retrying.'); }
      finally { saving.current = false; if (active) setBusy(false); }
    }
    const timer = window.setInterval(() => void flush(), 500);
    return () => { active = false; clearInterval(timer); };
    // One serialized writer for the lifetime of the loaded document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  return { ready, error, dirty, status: !ready ? 'Loading tasks…' : busy ? 'Saving…' : dirty ? 'Unsaved changes' : 'All changes saved' };
}
