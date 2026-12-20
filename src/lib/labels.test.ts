import { expect, test } from 'vitest';

import {
  agentLabel,
  findingPlace,
  resultDetail,
  resultLabel,
  retryLabel,
  safeUrl,
  stageLabel,
  stagesOf,
  triggerLabel,
  viewpointLabel,
} from './labels';

test.each([
  [{ kind: 'opened', by: 'mika' }, 'mika が PR を作成'],
  [{ kind: 'review_requested', by: 'kaji' }, 'kaji がレビューを依頼'],
  [{ kind: 'changes_requested', by: 'reviewer', round: 2, maxRounds: 3 }, 'reviewer の変更要求（自動 2/3 回目）'],
  [{ kind: 'changes_requested', by: 'kaji' }, 'kaji の変更要求'],
  [{ kind: 'assigned', by: 'kaji' }, 'kaji が担当者に追加'],
  [{ kind: 'assigned', by: '' }, '担当者への追加'],
  [{ kind: 'scheduled', by: 'cron' }, 'scheduled（cron）'],
  [{ kind: 'toString', by: '' }, 'toString'],
])('きっかけ %j は「%s」', (trigger, expected) => {
  expect(triggerLabel(trigger)).toBe(expected);
});

test('段階の並び', () => {
  expect(stagesOf('reviewbot', {})).toEqual(['prepare', 'ai', 'post']);
  expect(stagesOf('fixbot', { hasCheck: true })).toEqual(['prepare', 'ai', 'check', 'push', 'reply']);
  expect(stagesOf('fixbot', {})).toEqual(['prepare', 'ai', 'push', 'reply']);
});

test('段階の名前は bot で変わり、知らないものはそのまま出す', () => {
  expect(stageLabel('reviewbot', 'ai')).toBe('AI がレビュー');
  expect(stageLabel('fixbot', 'ai')).toBe('AI が修正');
  expect(stageLabel('fixbot', 'check')).toBe('確認');
  expect(stageLabel('fixbot', 'rebase')).toBe('rebase');
  expect(stageLabel('fixbot', 'constructor')).toBe('constructor');
});

test('やり直しは回数があるときだけ', () => {
  expect(retryLabel({})).toBeUndefined();
  expect(retryLabel({ retry: 1, maxRetries: 2 })).toBe('やり直し 1/2 回目');
  expect(retryLabel({ retry: 1 })).toBe('やり直し 1 回目');
});

test('観点・AI', () => {
  expect(viewpointLabel(1)).toBe('1 バグ・ロジック・型設計');
  expect(viewpointLabel(9)).toBe('9');
  expect(agentLabel('claude')).toBe('Claude');
  expect(agentLabel('other')).toBe('other');
});

test('指摘の場所', () => {
  expect(findingPlace({ path: 'a.ts', line: 3, author: 'x', text: '' })).toBe('a.ts:3');
  expect(findingPlace({ path: 'a.ts', author: 'x', text: '' })).toBe('a.ts');
  expect(findingPlace({ author: 'x', text: '' })).toBe('本文への指摘');
});

test('結果', () => {
  expect(resultLabel({ kind: 'not_pushed' })).toEqual({ label: 'push しなかった', tone: 'warning' });
  expect(resultLabel({ kind: 'skipped' })).toEqual({ label: 'skipped', tone: 'neutral' });
  expect(resultDetail({ kind: 'changes_requested', comments: 3 })).toBe('指摘 3 件');
  expect(resultDetail({ kind: 'pushed', commit: '4be19c07d2a8f3351c90' })).toBe('4be19c0');
  expect(resultDetail({ kind: 'approved' })).toBeUndefined();
});

test('リンクは http(s) だけ', () => {
  expect(safeUrl('https://git.example.com/a/b/pulls/1')).toBe('https://git.example.com/a/b/pulls/1');
  expect(safeUrl('HTTP://git.example.com/')).toBe('HTTP://git.example.com/');
  for (const url of ['javascript:alert(1)', ' javascript:alert(1)', 'data:text/html,x', '//evil.example', ''])
    expect(safeUrl(url)).toBeUndefined();
});
