import type { BotName } from '../src/lib/types.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { SCENARIOS } from './scenarios.ts';

let current = 'flow';
const clients = new Set<ServerResponse>();

/**
 * 見本データの API。本物と同じパスで SSE を返す。
 * /sample/<名前> を開くと場面を切り替え、つながっている画面を全部切ってつなぎ直させる。
 */
export function sampleApi(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');

  const name = /^\/sample\/([\w-]+)$/.exec(pathname)?.[1];
  if (name !== undefined) {
    if (!Object.hasOwn(SCENARIOS, name)) {
      const list = Object.entries(SCENARIOS).map(([key, { about }]) => `/sample/${key}  ${about}`);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end(list.join('\n') + '\n');
      return;
    }
    current = name;
    for (const client of clients) client.destroy();
    res.writeHead(303, { Location: '/' }).end();
    return;
  }

  const [, bot, events] = /^\/api\/(reviewbot|fixbot)\/status(\/events)?$/.exec(pathname) ?? [];
  if (!bot) return next();
  const reply = () => SCENARIOS[current]!.reply(bot as BotName, Date.now());
  const first = reply();
  if (first === 'bad-gateway') {
    res.writeHead(502).end();
    return;
  }
  if (!events) {
    // 何も届かない場面は、1 回だけの取得では時間切れとして返す
    if (first === 'silent') {
      res.writeHead(504).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(first));
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
  res.flushHeaders();
  clients.add(res);
  // busy などの経過時間が進むよう、flow 以外は最初の 1 回だけ送る
  const send = (snapshot = reply()) =>
    typeof snapshot === 'object' && res.write(`data: ${JSON.stringify(snapshot)}\n\n`);
  send(first);
  const timer = setInterval(() => current === 'flow' && send(), 1000);
  res.on('close', () => {
    clearInterval(timer);
    clients.delete(res);
  });
}
