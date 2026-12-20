import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { connect } from './connect';

class FakeEventSource extends EventTarget {
  static readonly CLOSED = 2;
  static all: FakeEventSource[] = [];
  static get last() {
    return FakeEventSource.all.at(-1)!;
  }
  readyState = 0;
  constructor(readonly url: string) {
    super();
    FakeEventSource.all.push(this);
  }
  close() {
    this.readyState = 2;
  }
  send(data: unknown) {
    this.readyState = 1;
    this.dispatchEvent(new MessageEvent('message', { data: typeof data === 'string' ? data : JSON.stringify(data) }));
  }
  /** 通信が切れた。ブラウザが自分でつなぎ直す */
  drop() {
    this.readyState = 0;
    this.dispatchEvent(new Event('error'));
  }
  /** 502 などが返った。ブラウザは諦める */
  reject() {
    this.readyState = 2;
    this.dispatchEvent(new Event('error'));
  }
}

const snapshot = { bot: 'reviewbot', workers: 2, now: '2026-12-20T03:00:00Z', running: [], waiting: [], recent: [] };
const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
const onSnapshot = vi.fn<(snapshot: unknown) => void>();
const onLost = vi.fn<() => void>();
let stop: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('EventSource', FakeEventSource);
  vi.stubGlobal('document', page);
  FakeEventSource.all = [];
  stop = connect('/api/reviewbot/status/events', { onSnapshot, onLost });
});

afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

test('届いた内容を渡す', () => {
  FakeEventSource.last.send(snapshot);
  expect(onSnapshot).toHaveBeenCalledWith(snapshot);
  expect(onLost).not.toHaveBeenCalled();
});

test('省かれた一覧は空として渡す', () => {
  FakeEventSource.last.send({ bot: 'fixbot', workers: 1, now: snapshot.now });
  expect(onSnapshot).toHaveBeenCalledWith(expect.objectContaining({ running: [], waiting: [], recent: [] }));
});

test('通信が切れただけなら、ブラウザに任せて自分ではつなぎ直さない', () => {
  FakeEventSource.last.drop();
  vi.advanceTimersByTime(120_000);
  expect(onLost).toHaveBeenCalledOnce();
  expect(FakeEventSource.all).toHaveLength(1);
  FakeEventSource.last.send(snapshot);
  expect(onSnapshot).toHaveBeenCalledOnce();
});

test('閉じたままになったら、間をあけてつなぎ直す', () => {
  FakeEventSource.last.reject();
  expect(onLost).toHaveBeenCalledOnce();
  expect(FakeEventSource.all).toHaveLength(1);
  vi.advanceTimersByTime(1999);
  expect(FakeEventSource.all).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(FakeEventSource.all).toHaveLength(2);
  FakeEventSource.last.send(snapshot);
  expect(onSnapshot).toHaveBeenCalledOnce();
});

test('失敗が続くと間を 30 秒まで延ばし、届いたら元に戻す', () => {
  const waits = [2, 4, 8, 16, 30, 30];
  for (const seconds of waits) {
    const before = FakeEventSource.all.length;
    FakeEventSource.last.reject();
    vi.advanceTimersByTime(seconds * 1000 - 1);
    expect(FakeEventSource.all).toHaveLength(before);
    vi.advanceTimersByTime(1);
    expect(FakeEventSource.all).toHaveLength(before + 1);
  }
  FakeEventSource.last.send(snapshot);
  const before = FakeEventSource.all.length;
  FakeEventSource.last.reject();
  vi.advanceTimersByTime(2000);
  expect(FakeEventSource.all).toHaveLength(before + 1);
});

test('画面に戻ってきたら、待たずにつなぎ直し、古い接続は閉じる', () => {
  const old = FakeEventSource.last;
  old.send(snapshot);
  page.dispatchEvent(new Event('visibilitychange'));
  expect(old.readyState).toBe(2);
  expect(FakeEventSource.all).toHaveLength(2);
  expect(onLost).not.toHaveBeenCalled();
});

test('待っている間に画面へ戻っても、二重につながない', () => {
  FakeEventSource.last.reject();
  page.dispatchEvent(new Event('visibilitychange'));
  // 届かないままだと初回のタイムアウトでつなぎ直すので、届かせてから待つ
  FakeEventSource.last.send(snapshot);
  vi.advanceTimersByTime(60_000);
  expect(FakeEventSource.all).toHaveLength(2);
});

test('壊れた内容は捨てて、つながりは保つ', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  FakeEventSource.last.send('{こわれた');
  FakeEventSource.last.send('null');
  expect(onSnapshot).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledTimes(2);
  FakeEventSource.last.send(snapshot);
  expect(onSnapshot).toHaveBeenCalledOnce();
});

test.each([
  '123',
  'true',
  '"str"',
  '[]',
  JSON.stringify({ ...snapshot, running: null }),
  JSON.stringify({ ...snapshot, waiting: {} }),
  JSON.stringify({ ...snapshot, recent: 'x' }),
])('形の違う内容 %s は捨てる', data => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  FakeEventSource.last.send(data);
  expect(onSnapshot).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledOnce();
});

test('画面が隠れたときは、つなぎ直さない', () => {
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  page.visibilityState = 'visible';
  expect(FakeEventSource.all).toHaveLength(1);
});

test('差し替えた古い接続のイベントは無視する', () => {
  const old = FakeEventSource.last;
  page.dispatchEvent(new Event('visibilitychange'));
  old.send(snapshot);
  old.reject();
  expect(onSnapshot).not.toHaveBeenCalled();
  expect(onLost).not.toHaveBeenCalled();
});

test('止めたら、閉じてつなぎ直さない', () => {
  FakeEventSource.last.reject();
  stop();
  vi.advanceTimersByTime(60_000);
  page.dispatchEvent(new Event('visibilitychange'));
  expect(FakeEventSource.all).toHaveLength(1);
});

test('つながったまま何も届かなければ、切れたものとして知らせ、閉じてつなぎ直す', () => {
  const old = FakeEventSource.last;
  vi.advanceTimersByTime(9_999);
  expect(onLost).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onLost).toHaveBeenCalledOnce();
  expect(old.readyState).toBe(2);
  old.send(snapshot);
  expect(onSnapshot).not.toHaveBeenCalled();
  vi.advanceTimersByTime(2_000);
  expect(FakeEventSource.all).toHaveLength(2);
  FakeEventSource.last.send(snapshot);
  expect(onSnapshot).toHaveBeenCalledOnce();
});
