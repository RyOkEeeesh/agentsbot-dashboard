import type { Snapshot } from './types';

const FIRST_DELAY = 2_000;
const MAX_DELAY = 30_000;
/** bot はつないだ直後に必ず 1 回送るので、これだけ待って届かなければつながっていない */
const FIRST_MESSAGE_TIMEOUT = 10_000;

type Handlers = { onSnapshot: (snapshot: Snapshot) => void; onLost: () => void };

/** SSE につなぎ、切れたらつなぎ直し続ける。返した関数で止める */
export function connect(url: string, { onSnapshot, onLost }: Handlers): () => void {
  let source: EventSource | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let delay = FIRST_DELAY;

  const scheduleRetry = () => {
    timer = setTimeout(open, delay);
    delay = Math.min(delay * 2, MAX_DELAY);
  };

  const open = () => {
    clearTimeout(timer);
    source?.close();
    const current = new EventSource(url);
    source = current;
    timer = setTimeout(() => {
      onLost();
      current.close();
      source = undefined;
      scheduleRetry();
    }, FIRST_MESSAGE_TIMEOUT);

    current.addEventListener('message', event => {
      // 閉じた接続から遅れて届いたイベントで、次の接続のタイマーや状態を上書きしない
      if (current !== source) return;
      const snapshot = parse(event.data);
      if (!snapshot) return;
      clearTimeout(timer);
      delay = FIRST_DELAY;
      onSnapshot(snapshot);
    });
    current.addEventListener('error', () => {
      if (current !== source) return;
      clearTimeout(timer);
      onLost();
      // 通信が切れただけならブラウザがつなぎ直す。502 などが返ると閉じたままになるので、自分でつなぎ直す
      if (current.readyState !== EventSource.CLOSED) return;
      scheduleRetry();
    });
  };

  // スリープ明けなどは、切れているのに error が来ないことがある。画面に戻ったらつなぎ直して今の内容をもらう
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') open();
  };

  open();
  document.addEventListener('visibilitychange', onVisibilityChange);
  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    clearTimeout(timer);
    source?.close();
    source = undefined;
  };
}

function parse(data: string): Snapshot | undefined {
  try {
    const value: unknown = JSON.parse(data);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new TypeError('状態がオブジェクトではありません');
    }
    const raw = value as Record<string, unknown>;
    return {
      ...(raw as Omit<Snapshot, 'running' | 'waiting' | 'recent'>),
      running: toJobs(raw.running),
      waiting: toJobs(raw.waiting),
      recent: toJobs(raw.recent),
    };
  } catch (error) {
    console.error('届いた状態を読めませんでした', error);
  }
}

/** 省かれた一覧は空にする。null など配列でないものは、画面が壊れるので受け付けない */
function toJobs(value: unknown): Snapshot['running'] {
  if (value === undefined) return [];
  if (Array.isArray(value)) return value;
  throw new TypeError('一覧が配列ではありません');
}
