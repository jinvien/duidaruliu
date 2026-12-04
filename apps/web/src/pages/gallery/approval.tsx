import WorkGroup from '../../../../../packages/chat/src/pages/chat/components/WorkGroup';

import type { WorkStep } from '../../../../../packages/chat/src/utils/chatView';

import { Section, Specimen } from './stage';

const STEPS: WorkStep[] = [
  { type: 'thinking', text: '先确认一个和今天同日的历史锚点，再从香料库里取原料。' },
  {
    type: 'search',
    searches: [{ id: 'ambergris', status: 'done', query: 'ambergris' }],
  },
  {
    type: 'tool',
    name: 'Explain a fragrance note',
    content: '{"note":"ambergris"}',
    serverName: 'perfume',
    confirm: true,
  },
];

/** 对话里等确认的那一步。按钮只展示，不提交决定。 */
export function Approval() {
  return (
    <Section id="approval">
      <Specimen plain label="展开，标题是等待确认">
        <WorkGroup steps={STEPS} live preview />
      </Specimen>
      <Specimen plain label="折叠后仍提示等待确认">
        <WorkGroup steps={STEPS} live preview defaultOpen={false} />
      </Specimen>
    </Section>
  );
}
