import { expect, test } from 'vitest';

import { clockOffset, formatDuration, serverNow } from './time';

const device = Date.parse('2026-12-20T03:05:00Z');

test('端末の時計がずれていても、サーバーの時刻で経過時間を数える', () => {
  // 端末が 5 分進んでいる
  const feed = { connection: 'open', clockOffset: clockOffset('2026-12-20T03:00:00.123456789Z', device) } as const;
  expect(formatDuration('2026-12-20T02:59:00Z', serverNow(feed, device))).toBe('1分0秒');
  expect(formatDuration('2026-12-20T02:59:00Z', serverNow(feed, device + 3000))).toBe('1分3秒');
});

test('切れている間は、切れた時刻で止まる', () => {
  const feed = { connection: 'lost', clockOffset: 0, lostAt: device } as const;
  expect(serverNow(feed, device + 60_000)).toBe(device);
});

test('now が読めなければ補正しない', () => {
  expect(clockOffset('', device)).toBe(0);
});

test.each([
  ['2026-12-20T03:00:00Z', '2026-12-20T03:00:45Z', '45秒'],
  ['2026-12-20T03:00:00Z', '2026-12-20T03:11:35Z', '11分35秒'],
  ['2026-12-20T03:00:00Z', '2026-12-20T05:04:59Z', '2時間4分'],
  ['2026-12-20T12:00:00.5+09:00', '2026-12-20T03:00:10.5Z', '10秒'],
  ['2026-12-20T03:00:10Z', '2026-12-20T03:00:00Z', '0秒'],
  ['読めない', '2026-12-20T03:00:00Z', '不明'],
])('%s から %s までは %s', (from, to, expected) => {
  expect(formatDuration(from, to)).toBe(expected);
});
