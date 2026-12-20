import { Badge } from '@astryxdesign/core/Badge';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Step, Stepper } from '@astryxdesign/core/Stepper';
import { Text } from '@astryxdesign/core/Text';

import { JobTitle, Tokens } from '@/components/JobParts';

import { agentLabel, findingPlace, retryLabel, stageLabel, stagesOf, triggerLabel, viewpointLabel } from '@/lib/labels';
import { formatDuration } from '@/lib/time';
import type { BotName, Job } from '@/lib/types';

export function RunningJob({ bot, job, now }: { bot: BotName; job: Job; now: number }) {
  const stages = stagesOf(bot, job);
  const active = stages.indexOf(job.stage ?? '');
  const retry = retryLabel(job);
  // 観点は AI が終わっても届いた値に残るので、AI の段階のときだけ出す
  const viewpoint = job.stage === 'ai' ? job.viewpoint : undefined;
  return (
    <article className="job">
      <div className="job-head">
        <div className="grow">
          <JobTitle job={job} />
          <Text as="div" display="block" color="secondary">
            {triggerLabel(job.trigger)}
          </Text>
        </div>
        <div className="elapsed">
          <Text as="div" display="block" size="sm" color="secondary">
            経過
          </Text>
          <Text as="div" display="block" size="lg" weight="semibold" hasTabularNumbers>
            {formatDuration(job.startedAt ?? job.queuedAt, now)}
          </Text>
        </div>
      </div>

      {active >= 0 ? (
        <Stepper
          activeStep={active}
          label="段階"
          density="compact"
          // いちばん長い「AI がレビュー」「AI が修正」が切れない幅。足りなければ今の段階名だけになる
          horizontalOptions={{ minimumStepWidth: bot === 'reviewbot' ? 136 : 108, collapsedVariant: 'withLabel' }}
        >
          {stages.map((stage, i) => (
            <Step key={stage} step={i} label={stageLabel(bot, stage)} />
          ))}
        </Stepper>
      ) : (
        job.stage && <Text>段階: {stageLabel(bot, job.stage)}</Text>
      )}

      {(retry || !!viewpoint || job.agent) && (
        <div className="facts">
          {retry && <Badge variant="warning" label={retry} />}
          {!!viewpoint && <Text>いまの観点: {viewpointLabel(viewpoint)}</Text>}
          {job.agent && <Text>AI: {agentLabel(job.agent)}</Text>}
        </div>
      )}

      {!!job.findings?.length && (
        <Collapsible trigger={<Text weight="semibold">直している指摘 {job.findings.length} 件</Text>} defaultIsOpen>
          <ul role="list" className="findings">
            {job.findings.map((finding, i) => (
              <li key={i}>
                <Text as="div" display="block" size="sm" color="secondary" wordBreak="break-word">
                  <span className="place">{findingPlace(finding)}</span>・{finding.author}
                </Text>
                <Text as="div" display="block">
                  {finding.text}
                </Text>
              </li>
            ))}
          </ul>
        </Collapsible>
      )}

      {job.usage && <Tokens usage={job.usage} isPartial />}
    </article>
  );
}
