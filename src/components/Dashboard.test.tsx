import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';

import { Dashboard } from '@/components/Dashboard';

import type { BotName, Feed } from '@/lib/types';

import { SCENARIOS } from '../../sample/scenarios';

const now = Date.parse('2026-12-20T03:00:00Z');

function render(scenario: string, change: Partial<Feed> = {}): string {
  const feed = (bot: BotName): Feed => {
    const snapshot = SCENARIOS[scenario]!.reply(bot, now);
    if (typeof snapshot === 'string') throw new Error(`${scenario} は内容を返さない`);
    return { connection: 'open', clockOffset: 0, snapshot, ...change };
  };
  return renderToStaticMarkup(<Dashboard feeds={{ reviewbot: feed('reviewbot'), fixbot: feed('fixbot') }} now={now} />);
}

const text = (html: string) => html.replace(/<[^>]+>/g, '');

test('知らない種類はそのまま出し、HTML や危ない URL を通さない', () => {
  const html = render('odd');
  for (const word of ['scheduled（cron）', '段階: rebase', 'new-agent', 'skipped']) expect(text(html)).toContain(word);
  expect(html).not.toMatch(/<script|<img|<b>|javascript:/);
  expect(html).toContain('&lt;script&gt;');
});

test('両方の bot の結果を、終わったのが新しい順に混ぜる', () => {
  const html = render('busy');
  const titles = [...html.slice(html.indexOf('id="recent"')).matchAll(/#(\d+)/g)].map(m => m[1]);
  expect(titles).toEqual(['125', '121', '298', '49', '55', '290']);
});

test('観点は AI の段階のときだけ出す', () => {
  const running = (stage: string) => {
    const job = { ...(SCENARIOS.busy!.reply('reviewbot', now) as Feed['snapshot'])!.running[0]!, stage };
    return text(
      render('empty', {
        snapshot: { bot: 'reviewbot', workers: 2, now: '', running: [job], waiting: [], recent: [] },
      }),
    );
  };
  expect(running('ai')).toContain('いまの観点: 2');
  expect(running('post')).not.toContain('いまの観点');
});

test('切れている間は最後の内容を残し、古いと分かるようにして時間を止める', () => {
  const html = text(render('busy', { connection: 'lost', lostAt: now - 60_000 }));
  expect(html).toContain('reviewbot との接続が切れています');
  expect(html).toContain('3分20秒');
  expect(html).toContain('週間予報のグラフに降水量を重ねて表示する');
});

test('読み込み中は「結果がない」と言わない', () => {
  const html = text(render('empty', { connection: 'connecting', snapshot: undefined }));
  expect(html).toContain('読み込んでいます');
  expect(html).not.toContain('まだ結果はありません');
  expect(html).not.toContain('いま動いている');
});
