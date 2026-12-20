import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Skeleton } from '@astryxdesign/core/Skeleton';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';

import { JobTitle, Tokens } from '@/components/JobParts';
import { RunningJob } from '@/components/RunningJob';

import { resultDetail, resultLabel, stageLabel, triggerLabel } from '@/lib/labels';
import { formatClock, formatDateTime, formatDuration, serverNow } from '@/lib/time';
import type { BotName, Feed, Job } from '@/lib/types';

const BOTS = [
  { bot: 'reviewbot', work: 'レビュー' },
  { bot: 'fixbot', work: '修正' },
] as const;

const CONNECTIONS = {
  connecting: { text: '接続しています', variant: 'neutral' },
  open: { text: '接続中', variant: 'success' },
  lost: { text: '切断', variant: 'error' },
} as const;

type Props = { feeds: Record<BotName, Feed>; now: number };

export function Dashboard({ feeds, now }: Props) {
  return (
    <main className="page">
      <Heading level={1}>agentsbot の状態</Heading>
      <div className="summaries">
        {BOTS.map(({ bot, work }) => (
          <Summary key={bot} bot={bot} work={work} feed={feeds[bot]} />
        ))}
      </div>
      <div className="bots">
        {BOTS.map(({ bot, work }) => (
          <BotWork key={bot} bot={bot} work={work} feed={feeds[bot]} now={now} />
        ))}
      </div>
      <Recent feeds={feeds} />
    </main>
  );
}

function Summary({ bot, work, feed }: { bot: BotName; work: string; feed: Feed }) {
  const { snapshot } = feed;
  const connection = CONNECTIONS[feed.connection];
  return (
    <section className="summary" aria-labelledby={`${bot}-summary`}>
      <div className="summary-head">
        <Heading level={2} id={`${bot}-summary`}>
          {work}
        </Heading>
        <span className="connection" role="status">
          <StatusDot variant={connection.variant} label="" aria-hidden />
          <Text size="sm">
            {connection.text}
            {snapshot && feed.lostAt && `（${formatClock(feed.lostAt)} 時点）`}
          </Text>
        </span>
      </div>
      <dl className="counts">
        <div>
          <dt>実行中</dt>
          <dd>
            {snapshot?.running.length ?? '–'}
            <small>/{snapshot?.workers ?? '–'}</small>
          </dd>
        </div>
        <div>
          <dt>待ち</dt>
          <dd>{snapshot?.waiting.length ?? '–'}</dd>
        </div>
      </dl>
    </section>
  );
}

function BotWork({ bot, work, feed, now }: { bot: BotName; work: string; feed: Feed; now: number }) {
  const { snapshot, connection, lostAt } = feed;
  const at = serverNow(feed, now);
  return (
    <section className="bot" aria-labelledby={`${bot}-running`}>
      <Heading level={2} id={`${bot}-running`} className="section-title">
        実行中の{work}
      </Heading>
      {connection === 'lost' && (
        <Banner
          className="banner"
          status="warning"
          title={snapshot ? `${bot} との接続が切れています` : `${bot} につながりません`}
          description={
            snapshot && lostAt
              ? `${formatClock(lostAt)} までの古い内容です。つなぎ直しています。`
              : 'つなぎ直しています。つながると自動で表示します。'
          }
        />
      )}
      {!snapshot && connection === 'connecting' && (
        <div role="status" aria-label={`${work}の状態を読み込んでいます`}>
          <Skeleton height={140} width="100%" radius={3} />
        </div>
      )}
      {snapshot?.running.length === 0 && (
        <Text as="p" color="secondary">
          いま動いている{work}はありません。
        </Text>
      )}
      {!!snapshot?.running.length && (
        <ul role="list" className="running">
          {snapshot.running.map(job => (
            <li key={`${job.repo}#${job.number} ${job.startedAt}`}>
              <Card padding={4}>
                <RunningJob bot={bot} job={job} now={at} />
              </Card>
            </li>
          ))}
        </ul>
      )}
      {!!snapshot?.waiting.length && (
        <>
          <Heading level={3} className="section-title">
            待っている{work}
          </Heading>
          <ol role="list" className="waiting">
            {snapshot.waiting.map((job, i) => (
              <li key={`${job.repo}#${job.number} ${job.queuedAt}`}>
                <span className="order">{i + 1}</span>
                <div className="grow">
                  <JobTitle job={job} />
                  <Text as="div" display="block" color="secondary">
                    {triggerLabel(job.trigger)}
                  </Text>
                </div>
                <Text size="sm" hasTabularNumbers className="nowrap">
                  {formatDuration(job.queuedAt, at)}待ち
                </Text>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function Recent({ feeds }: { feeds: Props['feeds'] }) {
  const jobs = BOTS.flatMap(({ bot, work }) =>
    (feeds[bot].snapshot?.recent ?? []).map(job => ({ bot, work, job })),
  ).sort((a, b) => finishedAt(b.job) - finishedAt(a.job));
  return (
    <section aria-labelledby="recent">
      <Heading level={2} id="recent" className="section-title">
        最近の結果
      </Heading>
      {BOTS.filter(({ bot }) => feeds[bot].connection === 'lost' && !feeds[bot].snapshot).map(({ bot, work }) => (
        <Text key={bot} as="p" display="block" color="secondary" className="note">
          {bot} につながらないため、{work}の結果は出ていません。
        </Text>
      ))}
      {BOTS.some(({ bot }) => feeds[bot].connection === 'connecting') && (
        <Text as="p" display="block" color="secondary" className="note">
          読み込んでいます。
        </Text>
      )}
      {jobs.length === 0 && BOTS.every(({ bot }) => feeds[bot].snapshot) && (
        <Text as="p" display="block" color="secondary">
          まだ結果はありません（bot を再起動すると消えます）。
        </Text>
      )}
      {jobs.length > 0 && (
        <ul role="list" className="recent">
          {jobs.map(({ bot, work, job }) => (
            <RecentJob key={`${bot} ${job.repo}#${job.number} ${job.finishedAt}`} bot={bot} work={work} job={job} />
          ))}
        </ul>
      )}
    </section>
  );
}

const finishedAt = (job: Job) => Date.parse(job.finishedAt ?? '') || 0;

function RecentJob({ bot, work, job }: { bot: BotName; work: string; job: Job }) {
  const result = job.result && resultLabel(job.result);
  const detail = job.result && resultDetail(job.result);
  const stopped = job.stage && ['failed', 'not_pushed', 'canceled'].includes(job.result?.kind ?? '');
  return (
    <li>
      <div className="recent-result">
        {result && <Badge variant={result.tone} label={result.label} />}
        {detail && <Text size="sm">{detail}</Text>}
        {stopped && (
          <Text size="sm" color="secondary">
            段階: {stageLabel(bot, job.stage!)}
          </Text>
        )}
      </div>
      <div className="recent-job">
        <JobTitle job={job} />
        <Text as="div" display="block" color="secondary">
          {work}・{triggerLabel(job.trigger)}
        </Text>
        {job.result?.text && (
          <Text as="p" display="block" className="reason">
            {job.result.text}
          </Text>
        )}
      </div>
      <div className="recent-numbers">
        <Text as="div" display="block" size="sm" hasTabularNumbers>
          {job.startedAt && job.finishedAt && `所要 ${formatDuration(job.startedAt, job.finishedAt)}`}
          {job.finishedAt && (
            <Text size="sm" color="secondary">
              {' '}
              {formatDateTime(job.finishedAt)} 終了
            </Text>
          )}
        </Text>
        {job.usage && <Tokens usage={job.usage} />}
      </div>
    </li>
  );
}
