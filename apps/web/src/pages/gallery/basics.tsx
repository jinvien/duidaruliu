import { useState } from 'react';
import { AddIcon, EllipsisIcon } from 'tdesign-icons-react';

import { Alert, Badge, Button, Card, Chip } from '@ddrl/ui';

import { Corner } from './corner';
import { Radius } from './radius';
import { Section, Specimen } from './stage';

export function Basics() {
  const [pressed, setPressed] = useState(false);
  const [picked, setPicked] = useState('翻译');
  const [tags, setTags] = useState(['页面', '选区']);

  return (
    <>
      <Section id="button">
        <Specimen label="种类">
          <div className="flex flex-wrap items-center gap-2">
            <Button>默认</Button>
            <Button variant="prominent">发送</Button>
            <Button variant="destructive">删除</Button>
            <Button variant="outline">描边</Button>
            <Button variant="secondary">次要</Button>
            <Button variant="ghost">幽灵</Button>
            <Button variant="link">链接</Button>
            <Button disabled>不可用</Button>
          </div>
        </Specimen>
        <Specimen label="尺寸">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">小号</Button>
            <Button>默认</Button>
            <Button size="lg">大号</Button>
            <Button size="icon-sm" variant="secondary" aria-label="更多">
              <EllipsisIcon className="size-4" />
            </Button>
            <Button size="icon" variant="secondary" aria-label="新建">
              <AddIcon className="size-5" />
            </Button>
          </div>
        </Specimen>
      </Section>

      <Section id="badge">
        <Specimen>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>默认</Badge>
            <Badge variant="outline">描边</Badge>
            <Badge variant="success">已连接</Badge>
            <Badge variant="warning">待确认</Badge>
            <Badge variant="danger">失败</Badge>
          </div>
        </Specimen>
      </Section>

      <Section id="chip">
        <Specimen label="快捷入口">
          <div className="flex flex-wrap items-center gap-2">
            {['翻译', '总结', '润色'].map((item) => (
              <Chip key={item} selected={picked === item} onClick={() => setPicked(item)}>
                {item}
              </Chip>
            ))}
          </div>
        </Specimen>
        <Specimen label="可切换">
          <Chip aria-pressed={pressed} onClick={() => setPressed((value) => !value)}>
            联网
          </Chip>
        </Specimen>
        <Specimen label="可移除">
          <div className="flex flex-wrap items-center gap-2">
            {tags.map((tag) => (
              <Chip
                key={tag}
                size="sm"
                onRemove={() => setTags(tags.filter((item) => item !== tag))}
              >
                {tag}
              </Chip>
            ))}
            {tags.length === 0 ? (
              <button
                type="button"
                className="text-label text-brand"
                onClick={() => setTags(['页面', '选区'])}
              >
                恢复
              </button>
            ) : null}
          </div>
        </Specimen>
      </Section>

      <Section id="card">
        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="p-3">
            <p className="text-body">填充</p>
            <p className="mt-1 text-label text-muted-foreground">设置分组和过程步骤</p>
          </Card>
          <Card variant="raised" className="p-3">
            <p className="text-body">浮起</p>
            <p className="mt-1 text-label text-muted-foreground">输入区上方的附件</p>
          </Card>
        </div>
      </Section>

      <Section id="alert">
        <div className="space-y-3">
          <Alert>服务地址留空时使用本机默认端口。</Alert>
          <Alert tone="warning">这个模型没有开启工具。</Alert>
          <Alert
            tone="danger"
            action={
              <Button size="sm" variant="ghost" className="text-danger">
                重试
              </Button>
            }
          >
            无法连接
          </Alert>
        </div>
      </Section>

      <Corner />
      <Radius />
    </>
  );
}
