// 仕様の正本は agentsbot の README「状態の API」。空や 0 の項目は省かれる。
// kind・stage などは bot 側に増えることがあるので、知らない値も来る前提で string にしている。

export type BotName = 'reviewbot' | 'fixbot';

export type Snapshot = {
  bot: string;
  workers: number;
  now: string;
  running: Job[];
  waiting: Job[];
  recent: Job[];
};

export type Job = {
  repo: string;
  number: number;
  title: string;
  url: string;
  trigger: Trigger;
  queuedAt: string;
  startedAt?: string;
  finishedAt?: string;
  stage?: string;
  retry?: number;
  maxRetries?: number;
  viewpoint?: number;
  agent?: string;
  hasCheck?: boolean;
  findings?: Finding[];
  usage?: Usage;
  result?: Result;
};

export type Trigger = { kind: string; by: string; round?: number; maxRounds?: number };
export type Finding = { path?: string; line?: number; author: string; text: string };
export type Usage = { input: number; cacheRead: number; output: number };
export type Result = { kind: string; comments?: number; commit?: string; text?: string };

/** bot 1 つとのつながりと、最後に届いた内容 */
export type Feed = {
  connection: 'connecting' | 'open' | 'lost';
  snapshot?: Snapshot;
  /** サーバーの時計 − 端末の時計（ミリ秒） */
  clockOffset: number;
  /** 切れた時刻（端末の時計）。つながっている間はない */
  lostAt?: number;
};
