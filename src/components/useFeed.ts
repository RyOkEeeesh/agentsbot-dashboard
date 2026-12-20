import { useEffect, useState } from 'react';

import { connect } from '@/lib/connect';
import { clockOffset } from '@/lib/time';
import type { BotName, Feed } from '@/lib/types';

/** bot 1 つにつなぎ、最後に届いた内容を返す */
export function useFeed(bot: BotName): Feed {
  const [feed, setFeed] = useState<Feed>({ connection: 'connecting', clockOffset: 0 });
  useEffect(
    () =>
      connect(`/api/${bot}/status/events`, {
        onSnapshot: snapshot =>
          setFeed({ connection: 'open', snapshot, clockOffset: clockOffset(snapshot.now, Date.now()) }),
        // つなぎ直しに失敗するたびに呼ばれるので、最初に切れた時刻を残す
        onLost: () => setFeed(prev => ({ ...prev, connection: 'lost', lostAt: prev.lostAt ?? Date.now() })),
      }),
    [bot],
  );
  return feed;
}

/** 1 秒ごとに進む端末の時刻 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
