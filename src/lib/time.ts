import type { Feed } from './types';

/** 届いた now と端末の時計の差（ミリ秒） */
export function clockOffset(now: string, deviceNow: number): number {
  return Date.parse(now) - deviceNow || 0;
}

/** 画面に出す「今」（サーバーの時計、ミリ秒）。切れている間は、切れた時刻で止める */
export function serverNow(feed: Pick<Feed, 'clockOffset' | 'lostAt'>, deviceNow: number): number {
  return (feed.lostAt ?? deviceNow) + feed.clockOffset;
}

/** from から to までの長さ。時計のずれで負になったら 0 秒とする */
export function formatDuration(from: string, to: number | string): string {
  const total = Math.max(0, Math.floor((new Date(to).getTime() - Date.parse(from)) / 1000));
  if (Number.isNaN(total)) return '不明';
  const [h, m, s] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  if (h) return `${h}時間${m}分`;
  return m ? `${m}分${s}秒` : `${s}秒`;
}

const clock = new Intl.DateTimeFormat('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const dateTime = new Intl.DateTimeFormat('ja-JP', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export const formatClock = (ms: number) => clock.format(ms);

export function formatDateTime(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? iso : dateTime.format(ms);
}
