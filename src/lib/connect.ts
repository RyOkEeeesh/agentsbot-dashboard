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

  const open = () => {
    clearTimeout(timer);
    source?.close();
    const current = new EventSource(url);
    source = current;
    timer = setTimeout(onLost, FIRST_MESSAGE_TIMEOUT);

    current.addEventListener('message', event => {
      const snapshot = parse(event.data);
      if (!snapshot) return;
      clearTimeout(timer);
      delay = FIRST_DELAY;
      onSnapshot(snapshot);
    });
    current.addEventListener('error', () => {
      clearTimeout(timer);
      onLost();
      // 通信が切れただけならブラウザがつなぎ直す。502 などが返ると閉じたままになるので、自分でつなぎ直す
      if (current.readyState !== EventSource.CLOSED) return;
      timer = setTimeout(open, delay);
      delay = Math.min(delay * 2, MAX_DELAY);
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
  };
}

function parse(data: string): Snapshot | undefined {
  try {
    const { running = [], waiting = [], recent = [], ...rest } = JSON.parse(data);
    return { ...rest, running, waiting, recent };
  } catch (error) {
    console.error('届いた状態を読めませんでした', error);
  }
}
