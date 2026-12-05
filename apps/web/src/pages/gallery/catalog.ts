/** 侧栏和正文共用这一份目录，避免锚点和标题各写一遍。 */
export const GROUPS = [
  {
    label: '基础',
    items: [
      { id: 'button', label: '按钮', note: '发送、顶栏图标，以及设置里的文字操作' },
      { id: 'badge', label: '徽章', note: '版本号和状态' },
      { id: 'chip', label: '药丸', note: '快捷入口、当前模型，以及可以移除的标签' },
      { id: 'card', label: '卡片', note: '设置分组、过程步骤和附件' },
      { id: 'alert', label: '提示', note: '连接失败，以及需要留意的说明' },
      {
        id: 'radius',
        label: '圆角规范',
        note: '按胶囊、固定、同心三种形状取圆角，以及每类元素用哪一档',
      },
    ],
  },
  {
    label: '表单',
    items: [
      { id: 'field', label: '输入', note: '服务地址、提示词，以及装着标签的输入框' },
      { id: 'switch', label: '开关', note: '设置项和模型能力' },
      { id: 'segmented', label: '分段', note: '主题、语言和一组互斥选项' },
      { id: 'collapsible', label: '折叠', note: '设置里的高级项，以及过程里的每一步' },
    ],
  },
  {
    label: '浮层',
    items: [
      { id: 'menu', label: '菜单', note: '顶栏里的更多操作，单选项带勾' },
      { id: 'popover', label: '气泡', note: '模型信息和用量' },
      { id: 'tooltip', label: '工具提示', note: '悬停在图标按钮上' },
      { id: 'sheet', label: '弹层', note: '从底部、左侧或整屏盖住当前页' },
      { id: 'confirm', label: '确认', note: '删除或覆盖一组内容之前' },
      { id: 'images', label: '图片', note: '点开一组图片，左右按钮和方向键切换' },
      { id: 'notify', label: '通知', note: '复制、导入、导出这类在界面上看不出来的结果' },
    ],
  },
  {
    label: '玻璃',
    items: [
      { id: 'surface', label: '表面', note: '菜单、气泡、输入区和底部弹层' },
      { id: 'scroll-edge', label: '滚动边缘', note: '内容滚到顶栏下面时渐渐变柔和' },
    ],
  },
  {
    label: '界面',
    items: [
      { id: 'settings', label: '设置列表', note: '设置页的说明、分组、行和行内操作' },
      {
        id: 'bar',
        label: '顶栏',
        note: '对话页向下滚动收起标题与顶边渐隐，只留两端按钮；二级页面返回和标题常驻',
      },
      { id: 'work', label: '过程', note: '思考、联网和工具收在同一张卡片里' },
      {
        id: 'approval',
        label: '工具确认',
        note: '等确认时外层标题是等待态。展开只写状态，折叠后带上待确认的调用',
      },
      { id: 'thumb', label: '缩略图', note: '待发图片右上角的移除' },
      { id: 'edit', label: '编辑弹层', note: '新增和编辑单条内容，删除单条不再确认' },
      {
        id: 'quote',
        label: '引用',
        note: '文章和图片都用线框。图片点开看大图，多张一行最多四张，多的换行',
      },
    ],
  },
] as const;

export type SectionId = (typeof GROUPS)[number]['items'][number]['id'];

export const SECTION_IDS: SectionId[] = GROUPS.flatMap((group) =>
  group.items.map((item) => item.id)
);

export function sectionOf(id: string) {
  for (const group of GROUPS) {
    const item = group.items.find((entry) => entry.id === id);
    if (item) return item;
  }
  return undefined;
}
