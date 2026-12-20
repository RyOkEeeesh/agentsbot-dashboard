// 画面を確かめるための架空のデータ。リポジトリ・PR・指摘はすべて作り物で、本物から写していない。
import type { BotName, Job, Snapshot } from '../src/lib/types.ts';

const at = (now: number, secondsAgo: number) => new Date(now - secondsAgo * 1000).toISOString();

const pr = (repo: string, number: number, title: string) => ({
  repo: `example/${repo}`,
  number,
  title,
  url: `https://git.example.com/example/${repo}/pulls/${number}`,
});

const FINDINGS: Job['findings'] = [
  {
    path: 'src/forecast/rain.ts',
    line: 48,
    author: 'reviewer',
    text: '🔴 Critical: 降水量が空のとき 0 mm と区別できない',
  },
  { path: 'src/forecast/rain.test.ts', author: 'reviewer', text: '🟡 Warning: 日付をまたぐ場合のテストがない' },
  { author: 'mika', text: '単位の表記を mm にそろえてください' },
];

const reviewRunning = (now: number): Job[] => [
  {
    ...pr('weather-board', 128, '週間予報のグラフに降水量を重ねて表示する'),
    trigger: { kind: 'review_requested', by: 'kaji' },
    queuedAt: at(now, 290),
    startedAt: at(now, 260),
    stage: 'ai',
    viewpoint: 2,
    usage: { input: 48210, cacheRead: 310442, output: 5120 },
  },
  {
    ...pr('garden-log', 57, '水やりの記録を CSV で書き出せるようにする'),
    trigger: { kind: 'opened', by: 'mika' },
    queuedAt: at(now, 52),
    startedAt: at(now, 51),
    stage: 'prepare',
    retry: 1,
    maxRetries: 2,
  },
];

const fixRunning = (now: number): Job[] => [
  {
    ...pr('weather-board', 121, '雨雲レーダーの自動更新を止められるようにする'),
    trigger: { kind: 'changes_requested', by: 'reviewer', round: 2, maxRounds: 3 },
    queuedAt: at(now, 700),
    startedAt: at(now, 695),
    stage: 'check',
    retry: 1,
    maxRetries: 2,
    agent: 'claude',
    hasCheck: true,
    findings: FINDINGS,
    usage: { input: 91877, cacheRead: 1204331, output: 18204 },
  },
];

const reviewWaiting = (now: number): Job[] => [
  {
    ...pr('recipe-box', 310, '材料の単位を換算する'),
    trigger: { kind: 'review_requested', by: 'kaji' },
    queuedAt: at(now, 130),
  },
  {
    ...pr('garden-log', 58, '依存の更新'),
    trigger: { kind: 'opened', by: 'renovate' },
    queuedAt: at(now, 24),
  },
];

const fixWaiting = (now: number): Job[] => [
  {
    ...pr('recipe-box', 305, '検索の結果が 0 件のときの表示を直す'),
    trigger: { kind: 'assigned', by: 'kaji' },
    queuedAt: at(now, 410),
  },
];

const reviewRecent = (now: number): Job[] => [
  {
    ...pr('weather-board', 125, '気圧のグラフの目盛りを直す'),
    trigger: { kind: 'review_requested', by: 'kaji' },
    queuedAt: at(now, 900),
    startedAt: at(now, 900),
    finishedAt: at(now, 480),
    stage: 'post',
    usage: { input: 39020, cacheRead: 220118, output: 4408 },
    result: { kind: 'approved' },
  },
  {
    ...pr('weather-board', 121, '雨雲レーダーの自動更新を止められるようにする'),
    trigger: { kind: 'review_requested', by: 'agent' },
    queuedAt: at(now, 1200),
    startedAt: at(now, 1190),
    finishedAt: at(now, 702),
    stage: 'post',
    usage: { input: 61240, cacheRead: 402551, output: 7330 },
    result: { kind: 'changes_requested', comments: 3 },
  },
  {
    ...pr('garden-log', 55, '写真の向きを自動で直す'),
    trigger: { kind: 'opened', by: 'mika' },
    queuedAt: at(now, 5400),
    startedAt: at(now, 5400),
    finishedAt: at(now, 5340),
    stage: 'ai',
    result: { kind: 'canceled' },
  },
];

const fixRecent = (now: number): Job[] => [
  {
    ...pr('recipe-box', 298, 'お気に入りの並べ替え'),
    trigger: { kind: 'changes_requested', by: 'reviewer', round: 1, maxRounds: 3 },
    queuedAt: at(now, 2400),
    startedAt: at(now, 2400),
    finishedAt: at(now, 2010),
    stage: 'reply',
    agent: 'claude',
    usage: { input: 55310, cacheRead: 640200, output: 12110 },
    result: { kind: 'pushed', commit: '4be19c07d2a8f3351c90e6b7ad42f18805c3e9aa' },
  },
  {
    ...pr('garden-log', 49, '通知の時刻を選べるようにする'),
    trigger: { kind: 'assigned', by: 'mika' },
    queuedAt: at(now, 3600),
    startedAt: at(now, 3580),
    finishedAt: at(now, 3010),
    stage: 'push',
    agent: 'agy',
    usage: { input: 80114, cacheRead: 0, output: 9120 },
    result: { kind: 'not_pushed', text: '修正の間に PR の先頭の commit が変わったため、push しませんでした。' },
  },
  {
    ...pr('recipe-box', 290, '画像の読み込みを遅らせる'),
    trigger: { kind: 'changes_requested', by: 'kaji' },
    queuedAt: at(now, 7300),
    startedAt: at(now, 7300),
    finishedAt: at(now, 5500),
    stage: 'check',
    agent: 'claude',
    usage: { input: 120443, cacheRead: 2100870, output: 30215 },
    result: { kind: 'failed', text: '確認コマンドが 2 回直しても通りませんでした: pnpm typecheck (exit status 2)' },
  },
];

const empty = (bot: BotName, now: number): Snapshot => ({
  bot,
  workers: bot === 'reviewbot' ? 2 : 1,
  now: new Date(now).toISOString(),
  running: [],
  waiting: [],
  recent: [],
});

const busy = (bot: BotName, now: number): Snapshot => ({
  ...empty(bot, now),
  running: bot === 'reviewbot' ? reviewRunning(now) : fixRunning(now),
  waiting: bot === 'reviewbot' ? reviewWaiting(now) : fixWaiting(now),
  recent: bot === 'reviewbot' ? reviewRecent(now) : fixRecent(now),
});

/** API にあとから増えた値と、悪意のある・壊れた値 */
const odd = (bot: BotName, now: number): Snapshot => ({
  ...empty(bot, now),
  running: [
    {
      ...pr('weather-board', 999, '<img src=x onerror=alert(1)> <b>HTML に見えるタイトル</b>'),
      url: 'javascript:alert(1)',
      trigger: { kind: 'scheduled', by: 'cron' },
      queuedAt: at(now, 4000),
      startedAt: at(now, 3999),
      stage: 'rebase',
      agent: 'new-agent',
      findings: [
        {
          path: `src/${'とても長いフォルダの名前/'.repeat(6)}file.ts`,
          line: 1,
          author: 'reviewer',
          text: '<script>alert(1)</script> '.repeat(6),
        },
      ],
    },
    {
      ...pr('recipe-box', 1, ''),
      trigger: { kind: 'assigned', by: '' },
      queuedAt: at(now, -30),
      startedAt: at(now, -30),
      stage: 'ai',
      viewpoint: 9,
    },
  ],
  recent: [
    {
      ...pr('garden-log', 2, '知らない結果'),
      trigger: { kind: 'review_requested', by: 'kaji' },
      queuedAt: at(now, 90),
      startedAt: at(now, 80),
      finishedAt: at(now, 20),
      stage: 'rebase',
      result: { kind: 'skipped', text: '対象外のため何もしませんでした' },
    },
  ],
});

/** 段階を 4 秒ごとに 1 つ進める。やり直し・観点の飛び・待ちから実行への移動も通る */
const STEP = 4000;
type Frame = Partial<Job>;
const REVIEW_FRAMES: Frame[] = [
  { stage: 'prepare' },
  { stage: 'ai' },
  { stage: 'ai', viewpoint: 1, usage: { input: 12040, cacheRead: 30112, output: 820 } },
  { stage: 'ai', viewpoint: 2, usage: { input: 20411, cacheRead: 88003, output: 2110 } },
  { stage: 'prepare', retry: 1, maxRetries: 2, usage: { input: 20411, cacheRead: 88003, output: 2110 } },
  { stage: 'ai', retry: 1, maxRetries: 2, viewpoint: 2, usage: { input: 31870, cacheRead: 140224, output: 3390 } },
  { stage: 'ai', retry: 1, maxRetries: 2, viewpoint: 4, usage: { input: 35102, cacheRead: 171090, output: 4275 } },
  {
    stage: 'post',
    retry: 1,
    maxRetries: 2,
    viewpoint: 4,
    usage: { input: 36220, cacheRead: 180551, output: 5012 },
  },
];
const FIX_FRAMES: Frame[] = [
  { stage: 'prepare' },
  { stage: 'ai', agent: 'claude' },
  { stage: 'ai', agent: 'agy', usage: { input: 9021, cacheRead: 0, output: 611 } },
  { stage: 'check', agent: 'agy', usage: { input: 30117, cacheRead: 0, output: 4020 } },
  { stage: 'ai', agent: 'agy', retry: 1, maxRetries: 2, usage: { input: 41002, cacheRead: 0, output: 5233 } },
  { stage: 'check', agent: 'agy', retry: 1, maxRetries: 2, usage: { input: 52870, cacheRead: 0, output: 6120 } },
  { stage: 'push', agent: 'agy', retry: 1, maxRetries: 2, usage: { input: 52870, cacheRead: 0, output: 6120 } },
  { stage: 'reply', agent: 'agy', retry: 1, maxRetries: 2, usage: { input: 52870, cacheRead: 0, output: 6120 } },
];

const flow = (bot: BotName, now: number): Snapshot => {
  const frames = bot === 'reviewbot' ? REVIEW_FRAMES : FIX_FRAMES;
  // 待ち 2 コマ → 実行 → 結果が出たあと 3 コマ休む、を繰り返す
  const length = 2 + frames.length + 3;
  const tick = Math.floor(now / STEP);
  const step = tick % length;
  const begin = (tick - step) * STEP;
  const base: Job = {
    ...(bot === 'reviewbot'
      ? { ...pr('weather-board', 130, '花粉の飛散量を地図に出す'), trigger: { kind: 'review_requested', by: 'kaji' } }
      : {
          ...pr('recipe-box', 312, '分量の計算を人数に合わせる'),
          trigger: { kind: 'changes_requested', by: 'reviewer', round: 1, maxRounds: 3 },
          findings: FINDINGS,
          hasCheck: true,
        }),
    queuedAt: new Date(begin).toISOString(),
  };
  const recent = busy(bot, now).recent;
  if (step < 2) return { ...empty(bot, now), waiting: [base], recent };
  const started = { ...base, startedAt: new Date(begin + 2 * STEP).toISOString() };
  const frame = frames[step - 2];
  if (frame) return { ...empty(bot, now), running: [{ ...started, ...frame }], recent };
  const done: Job = {
    ...started,
    ...frames.at(-1),
    finishedAt: new Date(begin + (2 + frames.length) * STEP).toISOString(),
    result:
      bot === 'reviewbot'
        ? { kind: 'changes_requested', comments: 2 }
        : { kind: 'pushed', commit: 'a07c31f95be2d4480c6617fe02b9d3a581ce7740' },
  };
  return { ...empty(bot, now), recent: [done, ...recent] };
};

type Reply = (bot: BotName, now: number) => Snapshot | 'bad-gateway' | 'silent';

export const SCENARIOS: Record<string, { about: string; reply: Reply }> = {
  flow: { about: '段階が 4 秒ごとに進む（既定）', reply: flow },
  busy: { about: '実行中・待ち・全種類の結果が並ぶ', reply: busy },
  idle: { about: '何も動いていない。結果だけある', reply: (b, n) => ({ ...busy(b, n), running: [], waiting: [] }) },
  empty: { about: '何も動いておらず、結果もない（bot の起動直後）', reply: empty },
  odd: { about: '知らない種類・HTML・危ない URL・長い文字', reply: odd },
  'lost-review': {
    about: 'reviewbot だけ 502。fixbot は動き続ける',
    reply: (b, n) => (b === 'reviewbot' ? 'bad-gateway' : busy(b, n)),
  },
  lost: { about: '両方 502', reply: () => 'bad-gateway' },
  silent: { about: 'つながるが何も届かない（読み込み中 → 10 秒で切断の表示）', reply: () => 'silent' },
};
