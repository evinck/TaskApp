#!/usr/bin/env python3
"""Local JSON persistence and launcher. No third-party dependencies."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent
PORT = 48173


def validate(raw):
    data = json.loads(raw)
    if not isinstance(data, dict) or data.get('app') != 'Orbite' or data.get('version') != 1 or not isinstance(data.get('tasks'), list):
        raise ValueError('Invalid Orbite document')
    ids = set()
    for task in data['tasks']:
        if not isinstance(task, dict):
            raise ValueError('Invalid task')
        identity = task.get('id')
        if not isinstance(identity, str) or not identity or identity in ids:
            raise ValueError('Invalid task ID')
        ids.add(identity)
        if task.get('status') not in ('maybe', 'working', 'waiting', 'done') or not isinstance(task.get('title'), str) or not task['title'].strip():
            raise ValueError('Invalid task')
    return data


def revision(raw):
    return '"' + hashlib.sha256(raw).hexdigest() + '"'


def atomic_write(path, raw):
    name = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix='.orbite-', delete=False) as file:
            name = file.name
            file.write(raw)
            file.flush()
            os.fsync(file.fileno())
        os.replace(name, path)
    finally:
        if name and os.path.exists(name):
            os.unlink(name)


def serve(root, port):
    data_file = root / 'Orbite-tasks.json'
    if not data_file.exists():
        # Exclusive creation never overwrites an existing user file.
        with data_file.open('x') as file:
            json.dump({'app': 'Orbite', 'version': 1, 'tasks': []}, file, indent=2)
    class Handler(BaseHTTPRequestHandler):
        def reply(self, status, body=b'', content_type='application/json', etag=None):
            self.send_response(status)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            if etag:
                self.send_header('ETag', etag)
            self.end_headers()
            self.wfile.write(body)

        def allowed(self):
            host = self.headers.get('Host')
            return host == f'127.0.0.1:{self.server.server_port}' and self.headers.get('Origin', f'http://{host}') == f'http://{host}'

        def do_GET(self):
            if not self.allowed():
                return self.reply(403)
            try:
                if self.path == '/api/health':
                    return self.reply(200, json.dumps({'app': 'Orbite', 'root': str(root)}).encode())
                if self.path == '/api/tasks':
                    raw = data_file.read_bytes()
                    validate(raw)
                    return self.reply(200, raw, etag=revision(raw))
                if self.path in ('/', '/Orbite.html'):
                    return self.reply(200, (root / 'Orbite.html').read_bytes(), 'text/html; charset=utf-8')
                self.reply(404)
            except (OSError, ValueError):
                self.reply(500, b'{"error":"Unable to read task file"}')

        def do_PUT(self):
            if not self.allowed() or self.path != '/api/tasks':
                return self.reply(403)
            try:
                size = int(self.headers.get('Content-Length', '0'))
                if not 0 < size <= 10 * 1024 * 1024:
                    return self.reply(413)
                raw = self.rfile.read(size)
                validate(raw)
                old = data_file.read_bytes()
                if self.headers.get('If-Match') != revision(old):
                    return self.reply(409)
                # Keep the preceding version for recovery.
                atomic_write(root / 'Orbite-tasks.json.bak', old)
                atomic_write(data_file, raw)
                self.reply(200, b'{}', etag=revision(raw))
            except ValueError:
                self.reply(400)
            except OSError:
                self.reply(500)

        def log_message(self, *args):
            pass
    HTTPServer(('127.0.0.1', port), Handler).serve_forever()


def launch():
    address = f'http://127.0.0.1:{PORT}'
    def running():
        try:
            with urlopen(address + '/api/health', timeout=1) as response:
                return json.load(response) == {'app': 'Orbite', 'root': str(ROOT)}
        except Exception:
            return False
    if not running():
        process = subprocess.Popen([sys.executable, str(Path(__file__).resolve()), '--serve'],
                                   stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                   stderr=subprocess.DEVNULL, start_new_session=True)
        for _ in range(50):
            if running():
                break
            if process.poll() is not None:
                raise RuntimeError('Impossible de démarrer Orbite. Le port 48173 est peut-être occupé ou le dossier est inaccessible.')
            time.sleep(.1)
        else:
            raise RuntimeError('Le service local Orbite ne répond pas.')
    chrome = Path('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    if not chrome.exists():
        chrome = Path.home() / 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    subprocess.Popen([str(chrome), '--app=' + address], stdin=subprocess.DEVNULL,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--serve', action='store_true')
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--port', type=int, default=PORT)
    args = parser.parse_args()
    if args.serve:
        serve(args.root, args.port)
    else:
        launch()
