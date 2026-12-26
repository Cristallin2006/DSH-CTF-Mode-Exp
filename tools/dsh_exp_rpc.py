#!/usr/bin/env python3
"""Local RPC helper for experimental DSH ctf-mod-exp host (default port 3081).
Reads the session token from /tmp/dsh-ctf-exp-3081.log without printing tokens.
"""
from __future__ import annotations

import argparse
import http.cookiejar
import json
import re
import urllib.request
import uuid
from pathlib import Path

DEFAULT_LOG = '/tmp/dsh-ctf-exp-3081.log'
DEFAULT_BASE = 'http://127.0.0.1:3081'


def read_token(log_path: str = DEFAULT_LOG, port: int = 3081) -> str:
    txt = Path(log_path).read_text(encoding='utf-8', errors='ignore')
    matches = re.findall(rf'http://127\.0\.0\.1:{port}/\?token=([A-Za-z0-9_\-]+)', txt)
    if not matches:
        raise SystemExit(f'Token not found in {log_path}')
    return matches[-1]


def make_opener(base: str = DEFAULT_BASE, log_path: str = DEFAULT_LOG, port: int = 3081):
    cj = http.cookiejar.CookieJar()
    handlers = [urllib.request.HTTPCookieProcessor(cj)]
    if '127.0.0.1' in base or 'localhost' in base:
        handlers.append(urllib.request.ProxyHandler({}))
    op = urllib.request.build_opener(*handlers)
    tok = read_token(log_path, port)
    with op.open(f'{base}/?token={tok}') as resp:
        resp.read()
    return op


def rpc(op, endpoint: str, args: dict, *, base: str = DEFAULT_BASE, field: str = 'request'):
    msg = {
        'type': 'client-request',
        'rpcId': str(uuid.uuid4()),
        'method': endpoint,
        'payload': {'args': {field: args}},
    }
    req = urllib.request.Request(
        f'{base}/api/{endpoint}',
        data=json.dumps(msg).encode('utf-8'),
        headers={'content-type': 'application/json'},
        method='POST',
    )
    with op.open(req, timeout=65) as resp:
        data = json.loads(resp.read().decode('utf-8'))
    if data.get('type') != 'server-response':
        raise RuntimeError(f'Unexpected RPC envelope: {data}')
    res = data['result']
    if not res.get('ok'):
        raise RuntimeError(f'RPC error {endpoint}: {json.dumps(res.get("error"), ensure_ascii=False)}')
    return res.get('value')


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--base', default=DEFAULT_BASE)
    ap.add_argument('--log', default=DEFAULT_LOG)
    ap.add_argument('--port', type=int, default=3081)
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('list')
    c = sub.add_parser('create')
    c.add_argument('--cwd', required=True)
    c.add_argument('--preset', default='ctf-exp')
    c.add_argument('--title')
    c.add_argument('--session-id')
    r = sub.add_parser('rename')
    r.add_argument('--session', required=True)
    r.add_argument('--title', required=True)
    p = sub.add_parser('prompt')
    p.add_argument('--session', required=True)
    p.add_argument('--text-file', required=True)
    p.add_argument('--mode', default='queue')
    w = sub.add_parser('wait')
    w.add_argument('--session', required=True)
    w.add_argument('--timeout-ms', type=int, default=30000)
    w.add_argument('--after-seq', type=int)
    e = sub.add_parser('events')
    e.add_argument('--session', required=True)
    e.add_argument('--max-messages', type=int, default=100)
    s = sub.add_parser('state')
    s.add_argument('--session', required=True)
    a = ap.parse_args()
    op = make_opener(a.base, a.log, a.port)

    if a.cmd == 'list':
        v = rpc(op, 'session/list', {}, base=a.base, field='_request')
        for it in v.get('items', []):
            print(it.get('sessionId'), f"running={it.get('running')}", f"agent={it.get('agentAvailable')}", f"blank={it.get('blank')}", f"cwd={it.get('cwd')}")
    elif a.cmd == 'create':
        args = {'cwd': a.cwd, 'agentPreset': a.preset}
        if a.session_id:
            args['sessionId'] = a.session_id
        v = rpc(op, 'session/create', args, base=a.base)
        print(json.dumps(v, ensure_ascii=False))
        if a.title:
            sid = v['sessionId']
            rv = rpc(op, 'session/rename', {'sessionId': sid, 'title': a.title}, base=a.base)
            print(json.dumps(rv, ensure_ascii=False))
    elif a.cmd == 'rename':
        print(json.dumps(rpc(op, 'session/rename', {'sessionId': a.session, 'title': a.title}, base=a.base), ensure_ascii=False))
    elif a.cmd == 'prompt':
        text = Path(a.text_file).read_text(encoding='utf-8')
        v = rpc(op, 'session/prompt', {
            'requestId': 'req-' + str(uuid.uuid4()),
            'sessionId': a.session,
            'mode': a.mode,
            'content': [{'type': 'text', 'text': text}],
            'clientTimeZone': 'Asia/Shanghai',
        }, base=a.base)
        print(json.dumps(v, ensure_ascii=False))
    elif a.cmd == 'wait':
        args = {'sessionId': a.session, 'timeoutMs': a.timeout_ms, 'maxMessages': 30}
        if a.after_seq is not None:
            args['afterSeq'] = a.after_seq
        v = rpc(op, 'session/wait', args, base=a.base)
        print(json.dumps(v, ensure_ascii=False)[:12000])
    elif a.cmd == 'events':
        v = rpc(op, 'session/events', {'address': {'kind': 'session', 'sessionId': a.session}, 'maxMessages': a.max_messages}, base=a.base)
        print(json.dumps(v, ensure_ascii=False)[:20000])
    elif a.cmd == 'state':
        print(json.dumps(rpc(op, 'session/state', {'sessionId': a.session}, base=a.base), ensure_ascii=False)[:12000])
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
