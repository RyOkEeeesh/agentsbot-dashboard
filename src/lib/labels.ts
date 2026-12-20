import type { BotName, Finding, Job, Result, Trigger } from './types';

const TRIGGERS: Record<string, { withBy: (by: string) => string; plain: string }> = {
  opened: { withBy: by => `${by} が PR を作成`, plain: 'PR の作成' },
  review_requested: { withBy: by => `${by} がレビューを依頼`, plain: 'レビューの依頼' },
  changes_requested: { withBy: by => `${by} の変更要求`, plain: '変更要求' },
  assigned: { withBy: by => `${by} が担当者に追加`, plain: '担当者への追加' },
};

export function triggerLabel({ kind, by, round, maxRounds }: Trigger): string {
  const known = Object.hasOwn(TRIGGERS, kind) ? TRIGGERS[kind] : undefined;
  const base = known ? (by ? known.withBy(by) : known.plain) : by ? `${kind}（${by}）` : kind;
  return round ? `${base}（自動 ${fraction(round, maxRounds)} 回目）` : base;
}

const STAGES: Record<string, string> = {
  prepare: '準備',
  ai: 'AI',
  post: '投稿',
  check: '確認',
  push: 'push',
  reply: '返信',
};

export function stageLabel(bot: BotName, stage: string): string {
  if (stage === 'ai') return bot === 'reviewbot' ? 'AI がレビュー' : 'AI が修正';
  return Object.hasOwn(STAGES, stage) ? STAGES[stage]! : stage;
}

/** その仕事が通る段階を順に返す */
export function stagesOf(bot: BotName, job: Pick<Job, 'hasCheck'>): string[] {
  if (bot === 'reviewbot') return ['prepare', 'ai', 'post'];
  return ['prepare', 'ai', ...(job.hasCheck ? ['check'] : []), 'push', 'reply'];
}

export function retryLabel({ retry, maxRetries }: Pick<Job, 'retry' | 'maxRetries'>): string | undefined {
  return retry ? `やり直し ${fraction(retry, maxRetries)} 回目` : undefined;
}

const VIEWPOINTS: Record<number, string> = {
  1: 'バグ・ロジック・型設計',
  2: 'エラー処理・セキュリティ',
  3: 'テスト',
  4: '簡素化・ドキュメント',
};

export function viewpointLabel(viewpoint: number): string {
  const name = Object.hasOwn(VIEWPOINTS, viewpoint) ? VIEWPOINTS[viewpoint] : undefined;
  return [viewpoint, name].filter(Boolean).join(' ');
}

const AGENTS: Record<string, string> = { claude: 'Claude', agy: 'agy（Claude から切り替え）' };

export function agentLabel(agent: string): string {
  return Object.hasOwn(AGENTS, agent) ? AGENTS[agent]! : agent;
}

export function findingPlace({ path, line }: Finding): string {
  if (!path) return '本文への指摘';
  return line ? `${path}:${line}` : path;
}

type Tone = 'success' | 'warning' | 'error' | 'neutral';

const RESULTS: Record<string, { label: string; tone: Tone }> = {
  approved: { label: '承認', tone: 'success' },
  changes_requested: { label: '変更を要求', tone: 'warning' },
  pushed: { label: 'push した', tone: 'success' },
  not_pushed: { label: 'push しなかった', tone: 'warning' },
  failed: { label: '失敗', tone: 'error' },
  canceled: { label: '中断', tone: 'neutral' },
};

export function resultLabel({ kind }: Result): { label: string; tone: Tone } {
  return Object.hasOwn(RESULTS, kind) ? RESULTS[kind]! : { label: kind, tone: 'neutral' };
}

/** 結果に添える短い情報（指摘の件数・commit） */
export function resultDetail({ comments, commit }: Result): string | undefined {
  return [comments && `指摘 ${comments} 件`, commit?.slice(0, 7)].filter(Boolean).join('・') || undefined;
}

/** リンクにしてよい URL だけを返す（javascript: などを通さない） */
export function safeUrl(url: string): string | undefined {
  return /^https?:\/\//i.test(url) ? url : undefined;
}

function fraction(n: number, max?: number): string {
  return max ? `${n}/${max}` : `${n}`;
}
