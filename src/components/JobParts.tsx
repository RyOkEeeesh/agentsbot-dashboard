import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';

import { safeUrl } from '@/lib/labels';
import type { Job, Usage } from '@/lib/types';

export function JobTitle({ job }: { job: Job }) {
  const href = safeUrl(job.url);
  const title = job.title || `PR #${job.number}`;
  return (
    <div className="job-title">
      <Text size="sm" color="secondary">
        {job.repo} #{job.number}
      </Text>
      {href ? (
        <Link href={href} weight="semibold">
          {title}
        </Link>
      ) : (
        <Text weight="semibold">{title}</Text>
      )}
    </div>
  );
}

const count = new Intl.NumberFormat('ja-JP');

export function Tokens({ usage, isPartial }: { usage: Usage; isPartial?: boolean }) {
  return (
    <Text as="div" display="block" size="sm" color="secondary" hasTabularNumbers>
      <span className="tokens">
        <span>{isPartial ? 'トークン（途中の数）' : 'トークン'}</span>
        <span>入力 {count.format(usage.input)}</span>
        <span>キャッシュ {count.format(usage.cacheRead)}</span>
        <span>出力 {count.format(usage.output)}</span>
      </span>
    </Text>
  );
}
