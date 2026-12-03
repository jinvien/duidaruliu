import { useState } from 'react';

import {
  Card,
  Chip,
  Collapsible,
  Field,
  Input,
  InputBox,
  Segmented,
  Select,
  Switch,
  SwitchRow,
  Textarea,
} from '@ddrl/ui';

import { Section, Specimen } from './stage';

export function Forms() {
  const [name, setName] = useState('qwen3:8b');
  const [host, setHost] = useState('');
  const [prompt, setPrompt] = useState('');
  const [touched, setTouched] = useState(false);
  const [tags, setTags] = useState(['翻译']);
  const [draft, setDraft] = useState('');
  const [wifi, setWifi] = useState(true);
  const [tools, setTools] = useState(false);
  const [think, setThink] = useState(true);
  const [size, setSize] = useState('md');
  const [lang, setLang] = useState('zh-CN');

  const hostError = touched && !host.trim() ? '填写服务地址' : undefined;

  return (
    <>
      <Section id="field">
        <Specimen>
          <div className="space-y-4">
            <Field label="模型" hint="显示在选择器里的名字">
              <Input value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="服务地址" error={hostError}>
              <Input
                size="sm"
                placeholder="http://127.0.0.1:11434"
                value={host}
                onChange={(event) => setHost(event.target.value)}
                onBlur={() => setTouched(true)}
              />
            </Field>
            <Field label="提示词">
              <Textarea
                value={prompt}
                placeholder="把选中内容译成中文"
                onChange={(event) => setPrompt(event.target.value)}
              />
            </Field>
            <Field label="语言">
              <Select
                aria-label="语言"
                value={lang}
                onChange={(event) => setLang(event.target.value)}
              >
                <option value="zh-CN">简体中文</option>
                <option value="en">English</option>
                <option value="ja">日本語</option>
              </Select>
            </Field>
            <Field label="标签" hint="标签和输入共用一个框">
              <InputBox>
                <span className="flex flex-wrap items-center gap-1.5">
                  {tags.map((tag) => (
                    <Chip
                      key={tag}
                      size="sm"
                      onRemove={() => setTags(tags.filter((item) => item !== tag))}
                    >
                      {tag}
                    </Chip>
                  ))}
                  <input
                    className="min-w-24 flex-1 bg-transparent outline-none"
                    placeholder="添加"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter') return;
                      event.preventDefault();
                      const next = draft.trim();
                      if (!next || tags.includes(next)) return;
                      setTags([...tags, next]);
                      setDraft('');
                    }}
                  />
                </span>
              </InputBox>
            </Field>
          </div>
        </Specimen>
      </Section>

      <Section id="switch">
        <Specimen label="尺寸">
          <div className="flex items-center gap-6">
            <Switch checked={wifi} onCheckedChange={setWifi} aria-label="默认" />
            <Switch size="sm" checked={tools} onCheckedChange={setTools} aria-label="紧凑" />
          </div>
        </Specimen>
        <Specimen>
          <SwitchRow label="思考" checked={think} onCheckedChange={setThink} aria-label="思考" />
          <SwitchRow
            label="工具"
            hint="当前模型不可用"
            checked={false}
            disabled
            onCheckedChange={() => {}}
            aria-label="工具"
          />
        </Specimen>
      </Section>

      <Section id="segmented">
        <Specimen>
          <Segmented
            value={size}
            onChange={setSize}
            options={[
              { value: 'sm', label: '紧凑' },
              { value: 'md', label: '标准' },
              { value: 'lg', label: '宽松' },
            ]}
          />
        </Specimen>
      </Section>

      <Section id="collapsible">
        <Specimen label="独立">
          <Collapsible title="展开查看更多">
            <p className="pb-2 text-sm text-muted-foreground">
              面板展开时高度会变化，边缘高光仍然贴着圆角。
            </p>
          </Collapsible>
        </Specimen>
        <Card className="px-3">
          <Collapsible variant="inset" title="高级">
            <p className="pb-2 text-sm text-muted-foreground">放进卡片时，标题行铺到卡片边缘。</p>
          </Collapsible>
        </Card>
      </Section>
    </>
  );
}
