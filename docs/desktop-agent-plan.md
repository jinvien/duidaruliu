# 桌面端 Personal Agent 规划

## 背景与定位

项目目前只有 Chrome 扩展和 Web 预览两种形态，界面与对话逻辑集中在 `packages/chat`，通过 `ChatHost` 接口与宿主解耦。

引入桌面端后，两端分工如下：

|                | Chrome 扩展                        | 桌面端                                            |
| -------------- | ---------------------------------- | ------------------------------------------------- |
| 定位           | 轻量入口                           | Personal Agent 入口                               |
| 主打           | 与 Web 生态交互                    | 调用电脑能力，承载更复杂的 Agent 能力             |
| 现有或计划能力 | 页面问答、网页剪藏沉淀为本地知识库 | 对话、MCP、Skills、命令执行、文件读写、本地知识库 |

两端之间建立一条通道，让 Chrome 扩展可以借助桌面端完成自身做不到的事情。

### 明确不做

- 桌面端全局划词翻译、截图等小工具类能力。
- 触发器、Routine 等定时或事件驱动机制。

## 架构

```mermaid
flowchart LR
    subgraph CHROME["Chrome 扩展：轻量 Web 入口（TS，现有代码）"]
        QA["页面问答"]
        CLIP["网页剪藏<br/>提取正文为 Markdown"]
    end

    CH["Chrome 通道<br/>Native Messaging"]

    subgraph DESK["桌面端：Personal Agent"]
        UI["对话界面<br/>复用 React"]
        subgraph DAEMON["本地常驻进程（Rust）"]
            RT["Agent 运行时适配层<br/>统一接口"]
        end
        subgraph RTS["可替换的 agent loop"]
            PI["现阶段：pi<br/>Node sidecar"]
        end
        subgraph LOCAL["电脑能力"]
            SHELL["命令执行<br/>含本地 CLI"]
            FS["文件读写"]
            KB["本地知识库文件夹<br/>落盘 + 全文检索"]
        end
    end

    subgraph EXT["外部能力"]
        MCP["MCP<br/>远程 HTTP / 本地命令"]
        SKILL["Skills"]
    end

    MODEL["模型<br/>Ollama / 云端"]

    QA --> MODEL
    CLIP --> CH
    CH <--> DAEMON
    CH -->|剪藏写入| KB
    UI <--> RT
    RT --> PI
    PI --> MODEL
    PI --> LOCAL
    PI --> EXT

```

### 能力分类

- **电脑能力**：命令执行（含本地 CLI）、文件读写、本地知识库文件夹。这些是本机本身提供的能力。
- **外部能力**：MCP（远程 HTTP 与本地命令启动两种）、Skills。这些是接入外部服务和知识的扩展机制。
- 接入外部平台时，MCP 与 "CLI + Skills" 两种方式并存。例如 Agent Mail 提供的是 `agently-cli` 加 SKILL.md，桌面端既要能跑 CLI，也要支持 MCP。

## 各部分职责

### Chrome 扩展

- 页面问答：保持现状，直连模型，不依赖桌面端。
- 网页剪藏：复用 `packages/chat/src/page/extract.ts` 提取正文并转为 Markdown，经通道交给桌面端写入知识库。
- 通过通道使用桌面端能力。

### 桌面端

- 对话界面：复用 `packages/chat` 的 React 代码，新增一个桌面宿主实现。
- agent loop：用 pi。
- MCP、Skills、命令执行、文件读写、本地知识库。

### Rust 部分

1. **本地常驻进程**：拉起并监管 pi sidecar，以及 MCP 本地命令的子进程和 CLI 进程，处理超时、取消和异常退出。
2. **运行时适配层**：对界面提供统一接口，后面接 pi。界面和通道只依赖这一层，迁移时只替换其后的实现。
3. **电脑能力**：命令执行（含 pty，以支持 `agently-cli auth login` 这类交互式命令）、文件读写、知识库（Markdown 落盘、监听文件夹变化、全文检索）。
4. **Chrome 通道**：Native Messaging Host，负责扩展与桌面端之间的双向转发。

### 保持 TS 的部分

界面、pi 运行时、MCP 与 Skills 的协议和加载逻辑（先由 pi 处理）。

## Chrome 通道

采用 Chrome Native Messaging，由浏览器负责校验扩展身份，比 localhost 服务更安全。

- 消息格式为 4 字节长度前缀加 JSON，走 stdin/stdout。
- manifest 增加 `nativeMessaging` 权限。
- 开发阶段在 manifest 里配置固定的 `key`，使扩展 ID 稳定，`allowed_origins` 才能对应。
- 不同浏览器（Chrome、Edge、Brave、Arc）以及 macOS、Windows 的 host manifest 注册位置不同，由桌面端安装流程负责注册。
- 连接建立后先交换协议版本和能力列表，避免两端版本不一致时出现难以排查的错误。
