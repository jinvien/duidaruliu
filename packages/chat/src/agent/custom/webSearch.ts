/** 混元 Responses 内置联网搜索的一次动作。搜索在服务端完成，不进入本地工具循环。 */
export type WebSearchHit = {
  title: string;
  url: string;
  siteName?: string;
};

export type WebSearchStep = {
  id: string;
  status: 'running' | 'done';
  /** 没有 action 时只知道「正在搜」，查询词可能在后续事件里才到。 */
  action?: 'search' | 'visit';
  query?: string;
  urls?: string[];
  goal?: string;
  results?: WebSearchHit[];
};
