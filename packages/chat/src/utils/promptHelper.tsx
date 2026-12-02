import { MessageCircle } from 'lucide-react';

// 侧边栏消息渲染，带系统提示词的消息，添加对应的 icon
export const contentWithPromptTag = (systemPrompt: string, userContent: string) => {
  void systemPrompt;
  return (
    <span className="inline-flex items-center gap-1">
      <MessageCircle className="size-3.5 shrink-0" /> {userContent}
    </span>
  );
};
