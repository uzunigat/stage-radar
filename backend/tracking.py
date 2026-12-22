"""Keep favorites, notes and application status apart from the disposable listing cache.

A refresh holds a write transaction on radar.db for minutes, so this needs its own file.
"""
from contextlib import closing
from pathlib import Path
import json, sqlite3

DATABASE = Path(__file__).resolve().parents[1] / 'tracking.db'


def connect(path):
    db = sqlite3.connect(path)
    db.execute('create table if not exists tracked(url text primary key, record text not null, updated text not null)')
    return db


def load(path=None):
    with closing(connect(path or DATABASE)) as db:
        return {url:json.loads(record) for url,record in db.execute('select url,record from tracked')}


def save(records, keep_existing=False, path=None):
    """Store records by offer URL. Browser imports must not replace newer saved records."""
    conflict = 'nothing' if keep_existing else 'update set record=excluded.record,updated=excluded.updated'
    with closing(connect(path or DATABASE)) as db, db:
        db.executemany(f"insert into tracked values(?,?,datetime('now')) on conflict(url) do {conflict}",
                       [(url,json.dumps(record)) for url,record in records.items()])
