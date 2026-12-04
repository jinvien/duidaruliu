import {
  answerModelName,
  groupChatBlocks,
  lastAnswerModel,
  readableToolName,
  splitThinkTags,
  withPendingTool,
} from '../src/utils/chatView';

import type { Message } from '../src/store/chatSlice';

let failed = 0;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    failed += 1;
    console.error(`FAIL ${message}`);
  }
}

function message(partial: Partial<Message> & Pick<Message, 'role' | 'content'>): Message {
  return { createdAt: 1, ...partial };
}

function main() {
  const blocks = groupChatBlocks(
    [
      message({ role: 'user', content: '有哪些工具' }),
      message({
        role: 'assistant',
        content: '我先列出来',
        model: 'qwen3.5',
        thinking: '先看列表',
      }),
      message({
        role: 'tool',
        content: '{"raw":true}',
        toolName: 'mcp__exa_search__web_search_exa',
        toolDisplayName: 'Web Search',
      }),
      message({ role: 'assistant', content: '搜索结果是这样', model: 'unknown' }),
      message({ role: 'user', content: '再问一次' }),
      message({ role: 'assistant', content: '第二次回答', model: 'qwen3.5' }),
    ],
    'qwen3.5'
  );
  assert(blocks.length === 4, 'two user questions stay separate from one assistant turn');
  const turn = blocks[1];
  assert(turn?.kind === 'assistant', 'tool follow-up stays in the assistant turn');
  if (turn?.kind === 'assistant') {
    assert(turn.model === 'qwen3.5', 'unknown follow-up model does not replace the header');
    assert(
      turn.parts.map((part) => part.type).join(',') === 'work,text,work,text',
      'thinking, answer, tool, and follow-up keep their order'
    );
    assert(turn.copyText === '我先列出来\n\n搜索结果是这样', 'copy keeps answers only');
    assert(!turn.copyText.includes('先看列表'), 'copy omits thinking');
    assert(!turn.copyText.includes('raw'), 'copy omits tool output');
    assert(
      turn.parts[2]?.type === 'work' &&
        turn.parts[2].steps[0]?.type === 'tool' &&
        turn.parts[2].steps[0].name === 'Web Search',
      'display name wins'
    );
  }
  const second = blocks[3];
  assert(
    second?.kind === 'assistant' && second.copyText === '第二次回答',
    'the next question is its own turn'
  );

  assert(
    readableToolName(undefined, 'mcp__exa_search__web_search_exa') === 'Web Search Exa',
    'raw mcp name falls back to the tool segment'
  );
  assert(readableToolName('unknown', 'unknown') === '', 'unknown is never a visible tool name');
  assert(
    readableToolName('web_search_exa', 'mcp__exa_search__web_search_exa') === 'Web Search Exa',
    'snake-case titles are readable'
  );

  const history = groupChatBlocks([
    message({ role: 'user', content: '旧问题' }),
    message({ role: 'assistant', content: '旧回答', model: 'qwen3.5' }),
    message({ role: 'tool', content: '结果', toolName: 'mcp__deepwiki__ask_wiki_question' }),
  ]);
  const replay = history[1];
  assert(
    replay?.kind === 'assistant' &&
      replay.parts[1]?.type === 'work' &&
      replay.parts[1].steps[0]?.type === 'tool' &&
      replay.parts[1].steps[0].name === 'Ask Wiki Question',
    'history without a display name still reads as one turn'
  );

  const placeholder = groupChatBlocks([
    message({ role: 'user', content: '问' }),
    message({
      role: 'assistant',
      content: '',
      model: 'qwen3.5',
      toolCalls: [{ id: '1', name: 'web_search_exa', arguments: {} }],
    }),
    message({
      role: 'tool',
      content: '结果',
      toolName: 'web_search_exa',
      toolDisplayName: 'Web Search',
    }),
    message({ role: 'assistant', content: '完成', model: 'unknown' }),
  ]);
  const held = placeholder[1];
  assert(
    held?.kind === 'assistant' &&
      held.parts.length === 2 &&
      held.parts[0]?.type === 'work' &&
      held.parts[0].steps[0]?.type === 'tool' &&
      held.copyText === '完成',
    'an empty tool-call placeholder stays inside the same answer'
  );

  const historyMessages = [
    message({ role: 'user', content: '旧问题' }),
    message({ role: 'assistant', content: '旧回答', model: 'qwen2.5' }),
    message({ role: 'assistant', content: '跟进', model: 'unknown' }),
  ];
  const searching = groupChatBlocks([
    message({ role: 'user', content: '问' }),
    message({
      role: 'assistant',
      content: '',
      searches: [{ id: 'ws_1', status: 'running', action: 'search', query: '新闻' }],
    }),
  ]);
  const searchTurn = searching[1];
  assert(
    searchTurn?.kind === 'assistant' &&
      searchTurn.parts[0]?.type === 'work' &&
      searchTurn.parts[0].steps[0]?.type === 'search' &&
      searchTurn.parts[0].steps[0].searches[0]?.query === '新闻' &&
      searchTurn.copyText === '',
    'search progress shows before the answer and is not copied'
  );

  const working = groupChatBlocks([
    message({ role: 'user', content: '查一下' }),
    message({ role: 'assistant', content: '', thinking: '先想' }),
    message({ role: 'tool', content: '甲', toolName: 'a' }),
    message({ role: 'assistant', content: '', thinking: '再想' }),
    message({ role: 'tool', content: '乙', toolName: 'b' }),
    message({ role: 'assistant', content: '答案' }),
  ])[1];
  assert(
    working?.kind === 'assistant' &&
      working.parts.length === 2 &&
      working.parts[0]?.type === 'work' &&
      working.parts[0].steps.length === 4,
    'consecutive thinking and tool steps share one work group'
  );
  if (working?.kind === 'assistant') {
    const pending = withPendingTool(working.parts.slice(0, 1), { name: 'C', content: '{}' });
    assert(
      pending.length === 1 &&
        pending[0]?.type === 'work' &&
        pending[0].steps.at(-1)?.type === 'tool' &&
        pending.at(-1)?.type === 'work',
      'a running tool joins the trailing work group'
    );
    const afterText = withPendingTool(working.parts, { name: 'C', content: '{}' });
    assert(afterText.length === 3, 'a running tool after an answer starts a new group');
    const waiting = withPendingTool(working.parts.slice(0, 1), {
      name: 'Explain a fragrance note',
      content: '{}',
      serverName: 'perfume',
      confirm: true,
    });
    const waitingStep = waiting[0]?.type === 'work' ? waiting[0].steps.at(-1) : undefined;
    assert(
      waiting.length === 1 &&
        waitingStep?.type === 'tool' &&
        waitingStep.confirm === true &&
        waitingStep.pending !== true &&
        waitingStep.serverName === 'perfume',
      'a tool waiting for confirmation joins the work group without looking in progress'
    );
  }

  const inline = splitThinkTags('<think>想 a < b</think>\n\n正文');
  assert(inline.thinking === '想 a < b' && inline.text === '正文', 'think tags leave the answer');
  assert(splitThinkTags('<think>还在想').text === '', 'an open think tag hides the rest');
  assert(
    splitThinkTags('想过了</think>答').thinking === '想过了',
    'a lone closing tag still splits'
  );
  assert(splitThinkTags('普通回答').thinking === '', 'plain text has no thinking');
  const tagged = groupChatBlocks([
    message({ role: 'user', content: '问' }),
    message({ role: 'assistant', content: '<think>推理</think>结论' }),
  ])[1];
  assert(
    tagged?.kind === 'assistant' && tagged.copyText === '结论',
    'copy leaves out inline thinking'
  );

  assert(lastAnswerModel(historyMessages, 'unknown') === 'qwen2.5', 'tag skips a trailing unknown');
  assert(
    lastAnswerModel(
      [message({ role: 'assistant', content: '只有未知', model: 'unknown' })],
      'unknown'
    ) === '',
    'an unknown-only history has no tag'
  );
  assert(
    lastAnswerModel(
      [message({ role: 'assistant', content: '实名', model: 'llama3.1' })],
      'llama3.1'
    ) === 'llama3.1',
    'a stored real model stays on the tag'
  );
  assert(answerModelName('unknown') === '', 'unknown is not restored onto the selector');
  assert(answerModelName('  unknown  ') === '', 'padded unknown is not a model');
  assert(answerModelName(' qwen2.5 ') === 'qwen2.5', 'a real lastModel is restored as stored');
  assert(answerModelName('') === '', 'an empty lastModel does not change the selector');

  if (failed) throw new Error(`${failed} assertion(s) failed`);
  console.log('chat view fixtures passed');
}

main();
