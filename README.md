# Skilltrail

Skilltrail 是一个把学习目标变成**课程与测验**的学习工作台：从一句目标生成学习合同与课程大纲，在学习过程中提供结构化正文、练习任务、课后习题、摘录/批注和常驻知识树，并把进度、学习计划、AI 用量与共享课程串在同一个工作区里。

当前界面以中文/英文双语提供。视觉使用近白无彩画布（`#FAFAF8`，深色模式 `#141514`）、白色单层主卡、作为状态强调色的苔绿，以及衬线课程标题。课程列表使用可切换的纸张叠报：页签始终包含当前页，超出容量时通过「还有 N 门」列表访问更多课程。页脚只保留版本号。

## 产品现状

- **学习格式**：当前生成器只提供 **Course（课程）** 与 **Quiz（测验）** 两种格式。旧版的 Roadmap、Guide 不再生成；如果本地或旧数据中仍存在这两种条目，学习页会提示该格式已移除，图书馆里的其他内容不受影响。
- **账户与同步**：访客可以在本机使用本地引擎生成和学习；登录/注册后，工作区通过 `/api/data` 同步到服务端 SQLite，并带有乐观版本冲突合并。账号、会话、套餐、用量、共享课程都保存在服务端，不再只是浏览器本地演示。
- **生成方式**：默认使用零密钥的本地生成引擎；配置外部 OpenAI 兼容 LLM 后，Dashboard 生成器可以使用外部模型，并受登录状态与套餐额度约束。Explore 的一键生成和演示工作区固定使用本地引擎，不消耗 AI 额度。
- **学习工作区**：课程页包含左侧大纲、中间课时正文、右侧常驻知识树画布；正文支持小结、要点、步骤、术语、提示框、表格、引用、图片、代码与 KaTeX 公式。每节课可完成练习任务、批改课后选择题、标记完成，并摘录正文到知识树。
- **商业化与社区**：内置 Free / Basic / Pro 三档方案、AI Token 与课程生成额度计量、测试支付与 Stripe 模式，以及带版本、反馈、举报和复用计数的共享课程库。
- **本地化与主题**：中文/英文界面切换并记忆偏好；首次默认白天模式，可切换深色模式并持久化。

## 界面截图

以下截图由 `scripts/capture.mjs` 对当前代码生成（桌面 1600×1100、移动端 390px，本地引擎 + 演示账号）。完整截图集位于 `screenshots/current/`，包含访客首页、登录弹窗、测验介绍、个人资料、账单、共享课程库、移动端，以及中文界面与深色模式。

| 仪表盘 · 演示工作区 | 多课程叠报 · 页签与主题标签 |
| --- | --- |
| ![Dashboard demo](screenshots/current/03-dashboard-demo.png) | ![Course stacks and tabs](screenshots/current/04-dashboard-course-stacks.png) |

| 课程工作区 · 大纲 / 正文 / 知识树 | 测验 · 逐题作答 |
| --- | --- |
| ![Course workspace](screenshots/current/05-course-react.png) | ![Quiz question](screenshots/current/07-quiz-question.png) |

| 学习库 | 发现 |
| --- | --- |
| ![Library](screenshots/current/08-library.png) | ![Explore](screenshots/current/09-explore.png) |

| 进度 | 套餐 |
| --- | --- |
| ![Progress](screenshots/current/10-progress.png) | ![Pricing](screenshots/current/12-pricing.png) |

| 中文仪表盘 | 中文 ESP32 课程 |
| --- | --- |
| ![中文仪表盘](screenshots/current/zh-03-dashboard-demo.png) | ![ESP32 课程](screenshots/current/zh-08-esp32-course.png) |

## 快速开始

环境要求：**Node.js 22.13+**（服务端使用 Node 内置 `node:sqlite`，项目在 Node 22 CI 与 Node 24 下验证）。

```powershell
cd skilltrail
npm install
Copy-Item .env.example .env
npm run dev        # http://127.0.0.1:5173，默认本地引擎
```

不配置 `LLM_API_KEY` 也可以使用：Dashboard 生成器、Explore 和演示工作区会走本地引擎。需要外部模型时，在 `.env` 中填写 `LLM_API_KEY`（可选 `LLM_BASE_URL`、`LLM_MODEL`），然后重启 dev/preview/production 进程。

生产构建与启动：

```powershell
npm run build
npm start          # Express 静态站点 + 所有 API，默认 http://127.0.0.1:4173
# 或 npm run preview（Vite preview + API 中间件）
```

`npm start` 需要在 `npm run build` 之后运行。`HOST`、`PORT` 可覆盖监听地址。生产环境建议放在 HTTPS 反向代理后，并设置 `APP_ORIGIN=https://your.domain`、`SESSION_COOKIE_SECURE=true` 与 `TRUST_PROXY=1`（如代理可信）。

### 演示账号

- 邮箱：`demo@skilltrail.app`
- 密码：`demo1234`
- 登录弹窗中的 **体验演示工作区 / Explore the demo workspace** 可一键进入演示账号。
- 演示数据按首次运行时的界面语言生成：一门进行中的 React 课程、一份最佳成绩 60% 的 PostgreSQL 测验和一份已完成的 Python 测验；只有 `DEMO_ACCOUNT_ENABLED` 未设为 `0` 时可用。

### Mock LLM

没有 API Key 时，可以运行仓库自带的 OpenAI 兼容 mock 服务验证链路：

```powershell
# 终端 1
npm run mock:llm   # http://127.0.0.1:4999/v1

# 终端 2
$env:LLM_API_KEY='mock-key'
$env:LLM_BASE_URL='http://127.0.0.1:4999/v1'
$env:LLM_MODEL='mock-tutor'
npm run dev
```

Mock 返回固定的课程/习题/问答样例，用于验证接口与页面，不会按任意目标生成真实内容。AI 接口需要登录，使用 mock 时也需要可用的测试账号。

## 功能说明

### Dashboard 与课程组织

- 顶部问候独立成行；下方是等高的「继续学习」主课程卡与「最近 7 天」周卡。
- 主课程卡保留衬线课程名、分段课时进度、简洁的下一节（只显示短课时名和完整时长）与深苔绿主 CTA，不加箭头或假叠层。
- 周卡只显示标题、七个打卡圆点、星期标签和底部「调整计划 / 查看日历」入口；当天已学分钟数放在「今天」圆点的悬停/无障碍提示中。
- 「学点新的」虚线签展开后是 Goal 生成器：Course / Quiz 两种类型、推荐主题、可选的水平/周投入时间调整与「Adjust for my level (optional)」折叠项。
- 「其他课程」按 **进行中 → 未开始** 顺序纵向全宽展示。每组是一叠纸页：前页白纸展开，后页保留右侧/底部纸边；顶部页签固定包含当前页与最近两个其他页签（当前页签白底抬升并与纸面相连，其余页签浅灰略低），超出部分显示「还有 N 门」纸签，点击打开同宽可在内部滚动的短名列表；15 门以上显示搜索。
- 前页顶部显示最多三个具体主题标签（如前端：`HTML` `CSS` `响应式布局`；ESP32：`嵌入式` `原理图` `PCB`；PostgreSQL：`SQL` `索引` `执行计划`），底部左侧是连续进度条与 11px 辅助数字，右侧是「下一节 + 短课时名 + 独立时间标签 + 实心苔绿 CTA」。未开始课程不显示进度条；只有当前前页显示 CTA。
- 点击任意页签或使用左右方向键 / Home / End 切换；当前页签永远不会被收进「还有 N 门」。选择溢出列表中的课程后，新课程进入当前位，原当前页退到最近的后页签。

### 生成器与学习合同

- **Course**：点击「Generate learning plan」先生成可编辑的**学习合同（Outcome Contract）**：包括学习目标陈述、可交付物、验收标准（每条含「可观察能力」与「证明方式」）、排除范围、前提假设、Capstone 与预计时间。可修改字段、增加/删除验收标准、选择不同草案，然后确认生成。
- **参考材料**：合同审阅页可添加最多 3 份参考材料：粘贴文本、上传 `.txt` / `.md` / 文本型 PDF（无 OCR，最多 50 页 / 10 MB），或添加网页链接（服务端抓取，带 SSRF 防护）。材料保存在浏览器 IndexedDB；生成时只发送摘录片段。材料分析依赖账户、套餐与外部模型能力。
- 配置外部 LLM 时，合同可由模型起草（失败回退本地草案）；生成前客户端会把合同与材料上下文发送给 `/api/llm/outline`，服务端判断学习范围（官方/标准课程、通用主题、定制目标），按范围检索公开资料并生成只含结构的大纲，后续按需加载详情、练习与追问。
- **Quiz**：配置外部 LLM 时先确认受众/目标成果/时间预算（brief），再生成题目；本地模式直接生成。生成失败时外部 LLM 可回退本地引擎。
- 生成结果写入当前工作区，随后跳转到 `/learn/:id`；访客作品登录/注册后会合并到账号并从访客区移除。

### 课程学习页

- **三栏工作区**：左侧可折叠课程大纲（模块与课时，显示完成进度），中间正文阅读列，右侧常驻知识树画布（React Flow + dagre 自动布局）。宽屏可拖动分隔条调整知识树宽度，移动端提供跳转知识树的悬浮入口。
- **正文**：结构化小节（段落、要点、步骤、术语卡、提示框、表格、引用、图片、代码）；支持 KaTeX 数学公式、`\ce{...}` 化学式、行内高亮与下划线语法。显示课件来源、参考材料与公开来源入口。旧条目保留纯段落回退渲染。
- **练习任务（Practice task）**：每节课可提交步骤、代码或解释，保存到学习条目；配置外部 LLM 时可请求 AI 评分（优点与改进建议），否则使用本地检查兜底。
- **课后习题**：一次显示一道选择题，支持上一题/下一题、批改、逐题解析、重做与追加更多题目；本地条目可使用预置题目，外部模型可用时按需生成。
- **摘录与标注**：选中正文可调用工具条：挂到当前知识树节点、挂到课程根节点、问 AI、记号笔。页面支持高亮颜色与批注，带原文上下文定位（`?lesson=...&section=...&kind=...&index=...`），刷新后保留。
- **知识树**：节点可原地编辑、折叠/展开、设置标记、删除子树（确认后）；支持「展开链路编辑」聚焦当前节点与祖先链、撤销编辑、手动新建笔记节点。AI 追问只携带当前分支的祖先链与课时上下文，生成问题/回答节点；未配置模型或未登录时仍可手动编辑与整理知识树。

### 测验

- 测验页一次加载/显示一题，带作答进度条；交卷后即时给出通过状态、得分、最佳成绩与逐题答案解析。
- 支持按需生成题目（LLM 模式）或使用本地生成的题目；最佳成绩写入进度，并出现在 Dashboard 与学习库中。可通过课程/测验头部菜单重置进度或删除条目。

### Explore 与 Library

- **Explore**：11 个精选主题包（frontend、react、python、sql、system-design、esp32、ml、devops、dsa、security、search），支持中英文主题元数据、关键词/标签搜索与一键生成本地课程。
- **Library**：展示全部课程与测验，支持类型筛选、关键词搜索、导出/导入 JSON 备份（按 id 去重合并；导入会校验结构）；条目支持分享、重置进度与删除确认。

### 进度、计划与个人资料

- **Progress**：活跃路径、已完成步骤、连续学习天数、累计时长、最近七天节奏图与最近活动记录。
- **Profile**：登录后可修改昵称与头像，设置每日学习强度与每周学习天数，查看今日计划进度、剩余单元、预计完成时间、需要学习天数与未来 7 天安排；今日计划可跳转到具体课时。
- 仪表盘的周卡、卡片进度与学习记录都来自同一份活动/进度数据；界面语言切换不会翻译已有学习内容。

### 共享课程库（Community）

- `/community` 展示公开共享的课程，可按关键词搜索；每个共享路径带版本、作者、材料数、课时数、复用次数、结构化学习者反馈（难度是否合适、时间估计是否准确、Capstone 结果）与举报信息。
- 课程作者从学习页「Share this path」发布：需要登录、拥有分享权限的套餐，并确认有权公开复用。发布前可填写可选的作者名。
- 只共享学习合同、验收标准、课程大纲/正文与来源引用元数据；个人进度、高亮、知识树和上传文件保持私有。共享路径可以更新版本或取消发布。
- 其他学习者可以在共享详情页「Reuse」为自己的副本，并可提交结构化反馈；每个账号保留自己的副本与进度。

### 套餐、额度与计费

| 方案 | 价格 | AI 课程生成/月 | AI Tokens/月 | 并发 | 参考材料 | 社区发布 |
| --- | --- | --- | --- | --- | --- | --- |
| Free 免费版 | ¥0 | 1 | 300,000 | 1 | 不含 | 不含 |
| Basic 基础版 | ¥29/月 | 10 | 3,000,000 | 2 | 支持 | 支持 |
| Pro 专业版 | ¥59/月 | 30 | 8,000,000 | 3 | 支持 | 支持 |

- 在外部 LLM 请求前按操作估算 Token 预留（`outline` / `generate` 还会预扣课程额度），请求完成后按上游返回的用量结算；JSON 修复与截断重试也计入用量，失败时释放预留。全局并发由 `LLM_MAX_CONCURRENT` 限制。
- `/pricing` 展示方案；`/billing` 展示当前订阅、本月 Token/课程用量、剩余额度、重置时间与（Stripe 模式下）客户门户。
- `BILLING_MODE=disabled` 时结账接口返回不可用；`mock` 是**仅测试**模式，界面明确标注测试支付并模拟激活 30 天订阅；`stripe` 需要配置密钥、两个 Price ID 与 Webhook 密钥，Webhook 事件会验签并幂等写入数据库。

### 账户、邮件与数据保存

- **密码与会话**：密码使用 Node `scrypt`（N=16384, r=8, p=1）加随机盐哈希；会话 Cookie 为 `HttpOnly`、`SameSite=Lax`，默认 30 天；服务端只保存会话 token 的哈希。
- **邮箱验证与找回密码**：配置 Resend（`RESEND_API_KEY` + `MAIL_FROM`）后可发送验证与重置链接。未配置邮件服务时账号自动验证，链接与操作日志写入服务端日志；`REQUIRE_EMAIL_VERIFICATION=1` 且邮件已配置时，注册后需先验证邮箱才能登录。
- **同步机制**：已登录用户的每次工作区修改经防抖后调用 `PUT /api/data`；请求携带版本号，冲突返回 HTTP 409 与当前数据，客户端合并后重试。访客数据保存在浏览器本地，登录/注册时合并进账号。本地还保留访客工作区、语言、主题、大纲/知识树面板状态等偏好。
- **数据库**：默认 `data/skilltrail.sqlite`，使用 SQLite（WAL、外键、5 秒 busy timeout），包含用户、会话、邮箱 Token、用户数据、订阅、订单、支付事件、用量周期/预留、LLM 用量与共享路径等表。详细运维说明见 [ACCOUNT_BILLING.md](ACCOUNT_BILLING.md)。

### 界面与无障碍细节

- 页面外壳与 Dashboard 画布统一为近白无彩 `#FAFAF8`（深色 `#141514`），不再有径向装饰渐变；Dashboard 卡片、内槽与后层纸使用中性灰阶和低透明中性灰阴影。课程阅读区与知识树保留自己的纸面层次与语义色。
- 苔绿只用于主 CTA、已完成进度与当前选中标记；次级按钮、页签文字使用中性墨色/灰色。课程页签支持鼠标与键盘（方向键/Home/End）操作，当前页签具备 `aria-selected`，面板通过 `aria-controls`/`aria-labelledby` 关联。
- 生成器、习题、知识树节点与弹窗都带键盘焦点与 ARIA 状态；动画尊重 `prefers-reduced-motion`。页脚只显示版本号。
- 白天/夜间主题偏好写入 `localStorage`（`skilltrail.v1.theme`）；语言偏好保存在 `skilltrail.v1.language`，首次跟随浏览器语言。

## 架构与技术栈

- **前端**：React 19、React Router 7、TypeScript 7、Vite 8、Tailwind CSS v4
- **后端**：Node.js 22.13+、Express 5、`node:sqlite`；开发/预览模式通过 Vite 中间件挂载同一套 API
- **内容与可视化**：KaTeX（公式/化学式）、`@xyflow/react` + `dagre`（知识树）、`pdfjs-dist`（PDF 材料解析）、lucide-react、Inter / Manrope 可变字体
- **测试**：Vitest 5（单元/服务端）、Playwright 1.66（Chrome E2E）

```text
浏览器 (React SPA)
  ├─ /api/auth/* /api/account/* /api/data ──► SQLite users / sessions / user_data / subscriptions / usage
  ├─ /api/llm/* ──► llm-service：认证 + 套餐额度 + 外部 LLM + 研究检索 + 归一化
  ├─ /api/materials/url ──► 服务端安全抓取网页文本（登录）
  └─ /api/community/* ──► SQLite community_paths（共享、版本、反馈、举报、复用）
可选外部服务：OpenAI 兼容 LLM、维基百科 / OpenAlex / Crossref 公开检索、Resend、Stripe
```

### 目录结构

```text
skilltrail/
├─ server/
│  ├─ index.mjs              # Express 静态站点 + 全部 API 中间件（npm start）
│  ├─ auth.mjs               # scrypt 密码、会话 Cookie、邮箱动作
│  ├─ account-api.mjs        # 注册/登录/资料/同步/账单 API 中间件
│  ├─ db.mjs                 # SQLite 初始化、表结构与迁移
│  ├─ plans.mjs              # Free/Basic/Pro 方案与限额
│  ├─ usage.mjs              # Token/课程额度预留与结算
│  ├─ billing.mjs            # disabled / mock / Stripe 结账、门户、Webhook
│  ├─ email.mjs              # Resend 邮件发送与验证开关
│  ├─ rate-limit.mjs         # 接口速率限制
│  ├─ materials-api.mjs      # /api/materials/url 网页抓取（SSRF 防护）
│  ├─ community-api.mjs      # 共享课程 REST 中间件
│  ├─ community-store.mjs    # 共享课程校验、版本、反馈、举报
│  ├─ llm-api.mjs            # /api/llm/* 路由、鉴权与计量中间件
│  ├─ llm-service.mjs        # 大纲/详情/习题/合同/材料分析/练习批改/问答流程
│  ├─ llm-client.mjs         # 上游请求、重试、JSON 修复、截断重试
│  ├─ llm-prompts.mjs        # 提示词与结构约束
│  ├─ llm-normalize.mjs      # 输出解析与结构归一化
│  ├─ llm-contract.mjs       # 学习合同/材料上下文校验
│  ├─ llm-config.mjs         # 环境变量、模型配置、脱敏状态
│  ├─ llm-usage-context.mjs  # 用量上下文
│  ├─ research.mjs           # 学习范围判断、公开资料检索与缓存
│  └─ *.test.mjs             # 服务端与 API 测试
├─ src/
│  ├─ App.tsx                # 路由、Shell、页脚版本号
│  ├─ context/AppContext.tsx # 会话/工作区/同步/偏好/弹窗/Toast
│  ├─ pages/                 # Dashboard、Explore、Library、Learn、Progress、Profile、Pricing、Billing、Community、Legal
│  │  └─ learn/              # CourseView、QuizView（旧 RoadmapView/GuideView 仅处理旧数据提示）
│  ├─ components/            # GeneratorCard、ContractReview、CourseSwitcher、LessonContent、
│  │                         # PracticeTaskCard、LessonExercises、KnowledgeCanvas、SharePathDialog 等
│  ├─ engine/                # 本地生成（generate、generateZh、local、localContract）与 LLM 客户端
│  ├─ data/                  # packs（11 个主题）、zhMeta、onboarding
│  ├─ lib/                   # storage、account、materials、materialStore、knowledgeTree/布局、contracts、
│  │                         # courseMeta、studyPlan、backup、theme 等
│  ├─ i18n.ts                # 中英翻译与插值
│  ├─ index.css              # Tailwind 主题、全局中性画布、纸张叠报、按钮/卡片样式
│  └─ types.ts               # 学习条目、学习合同、材料、知识树等类型
├─ tests/app.spec.ts         # Playwright E2E（18 条）
├─ scripts/                  # mock-llm、capture、check-i18n、backup-db.sh
├─ .github/workflows/ci.yml  # build / lint / i18n / unit tests
├─ .env.example
├─ ACCOUNT_BILLING.md        # 账户、同步、额度与计费运维说明
└─ screenshots/current/              # 当前界面截图（scripts/capture.mjs 生成）
```

## 配置项

`.env.example` 为起点；`.env` 已加入 `.gitignore`，不会进入浏览器 bundle。修改后重启当前 dev/preview/start 进程。

### 外部模型与公开资料

| 变量 | 默认值 / 说明 |
| --- | --- |
| `LLM_API_KEY` | 空；为空时使用本地引擎，只在服务端读取 |
| `LLM_BASE_URL` | 服务端回退 `https://api.openai.com/v1`；`.env.example` 预设 `https://api.deepseek.com`。服务端自动追加 `/chat/completions` |
| `LLM_MODEL` | 服务端回退 `gpt-4o-mini`；`.env.example` 预设 `deepseek-v4-flash` |
| `LLM_TIMEOUT_MS` | `120000`（5–180 秒） |
| `LLM_TEMPERATURE` | `0.4`（0–2） |
| `LLM_MAX_TOKENS` | `4500`（256–16000），截断重试最高加至 8000 |
| `LLM_JSON_MODE` | `on`；不支持的提供方设为 `off` |
| `LLM_EXTRA_HEADERS` | 空；可选 JSON 对象，例如 OpenRouter 的 `HTTP-Referer` / `X-Title` |
| `RESEARCH_ENABLED` | `on`；设为 `off` 关闭公开资料检索 |
| `RESEARCH_TIMEOUT_MS` | `7000`（1500–20000 毫秒） |
| `RESEARCH_MAX_SOURCES` | `4`（1–6） |

支持任何 `POST {base}/chat/completions` 返回 `choices[0].message.content` 的 OpenAI 兼容服务（OpenAI、DeepSeek、OpenRouter、Ollama 等）。公开资料来源为维基百科、OpenAlex、Crossref 等，不需要密钥；任一来源失败会静默跳过，不影响生成。

### 账户、同步与邮件

| 变量 | 默认值 / 说明 |
| --- | --- |
| `HOST` / `PORT` | `127.0.0.1` / `4173`（仅独立服务器） |
| `SKILLTRAIL_DB` | `data/skilltrail.sqlite` |
| `SESSION_COOKIE_NAME` | `st_session` |
| `SESSION_DAYS` | `30` |
| `SESSION_COOKIE_SECURE` | `auto`（HTTPS 请求自动加 Secure；也可设 `true`） |
| `APP_ORIGIN` | `http://127.0.0.1:4173`；用于邮件链接、Stripe 回跳与 Webhook 校验 |
| `TRUST_PROXY` | `0`；置于可信反向代理后设为 `1` |
| `DEMO_ACCOUNT_ENABLED` | `1`；设为 `0` 关闭演示账号 |
| `LLM_MAX_CONCURRENT` | `12`；全局 LLM 并发上限 |
| `RESEND_API_KEY` / `MAIL_FROM` / `MAIL_REPLY_TO` | 空；配置 Resend 后发送验证与重置邮件，`MAIL_FROM` 必须是已验证域名上的地址 |
| `RESEND_API_URL` | 可选，默认 `https://api.resend.com/emails`（测试/自建网关可覆盖） |
| `REQUIRE_EMAIL_VERIFICATION` | `0`；设为 `1` 且邮件服务已配置时，新账号必须验证邮箱后才能登录 |

### 计费

| 变量 | 默认值 / 说明 |
| --- | --- |
| `BILLING_MODE` | `disabled`；可选 `mock`（仅测试，明确模拟支付）或 `stripe` |
| `PLAN_BASIC_PRICE_CENTS` / `PLAN_PRO_PRICE_CENTS` | `2900` / `5900`（单位：分，人民币） |
| `STRIPE_SECRET_KEY` | 空；Stripe 模式下必填 |
| `STRIPE_WEBHOOK_SECRET` | 空；Stripe 模式下用于 Webhook 验签 |
| `STRIPE_PRICE_BASIC` / `STRIPE_PRICE_PRO` | 空；Stripe 模式下对应两个订阅 Price ID |

Stripe 模式需要将 `POST {APP_ORIGIN}/api/billing/webhook` 指向服务端，并订阅 `checkout.session.completed`、`customer.subscription.*`、`invoice.payment_failed` 等事件。Mock 模式不产生真实扣款，不得用于真实销售。

## API 概览

API 响应为 JSON；错误统一返回 `{ "error": { "code": "...", "message": "..." } }`。

### 认证、账户与工作区

| 方法与路径 | 说明 |
| --- | --- |
| `POST /api/auth/register` | 邮箱、密码、昵称注册；是否返回会话取决于邮箱验证配置 |
| `POST /api/auth/login` / `POST /api/auth/logout` | 登录 / 退出 |
| `POST /api/auth/demo` | 进入演示账号（受 `DEMO_ACCOUNT_ENABLED` 控制） |
| `GET /api/auth/me` | 当前会话用户 |
| `POST /api/auth/verify-email` / `POST /api/auth/resend-verification` | 验证邮箱 / 重发验证邮件 |
| `POST /api/auth/forgot-password` / `POST /api/auth/reset-password` | 找回 / 重置密码 |
| `POST /api/auth/delete-account` | 删除当前账户 |
| `GET /api/account/overview` | 账户、套餐、订阅与当月用量概览 |
| `PATCH /api/account/profile` | 更新昵称与头像 |
| `GET /api/data` / `PUT /api/data` | 读取 / 保存用户工作区；`PUT` 携带 `version`，冲突返回 409 与当前数据 |

### 学习内容 API

| 方法与路径 | 说明 |
| --- | --- |
| `GET /api/llm/status` | 返回是否配置外部模型、模型名与提供方（不泄露密钥） |
| `POST /api/llm/contract` | 生成学习合同草案 |
| `POST /api/llm/material-analysis` | 分析参考材料与合同/验收标准的覆盖情况 |
| `POST /api/llm/outline` | 生成课程或测验大纲；请求可带 `brief`、`goalHints`、`contract`、`materials` 与 `language` |
| `POST /api/llm/detail` | 按需生成课程课时等详细内容（含结构化 `sections`、练习与来源） |
| `POST /api/llm/exercises` | 按课时大纲生成课后题集与建议追问，支持 `count` 与 `previousQuestions` |
| `POST /api/llm/chat` | 知识树 AI 追问，仅携带当前节点祖先链与课时上下文 |
| `POST /api/llm/practice-review` | 批改练习任务提交，返回优点、改进建议与评分 |
| `POST /api/llm/generate` | 一次性生成完整条目的兼容接口 |

除 `GET /api/llm/status` 外，消耗额度的 LLM 接口都需要登录会话并受套餐配额/并发限制。`outline`、`generate` 会占用课程生成额度；所有 AI 操作按上游用量计入月度 Token。具体请求体与归一化规则可在对应服务端模块与测试中找到。

### 材料、社区与账单

| 方法与路径 | 说明 |
| --- | --- |
| `POST /api/materials/url` | 登录后由服务端抓取网页正文（限制 http/https、私有地址与非 HTML/过大响应） |
| `GET /api/community/paths` | 搜索/列出共享课程 |
| `POST /api/community/paths` | 登录且有分享权限的用户发布课程；需提供学习合同与课程内容 |
| `GET/PUT/DELETE /api/community/paths/:id` | 查看详情 / 更新版本 / 取消发布（更新与删除需拥有者凭据与权限） |
| `POST /api/community/paths/:id/reuse` | 复用共享课程并增加复用计数 |
| `POST /api/community/paths/:id/feedback` | 登录用户提交结构化学习者反馈 |
| `POST /api/community/paths/:id/report` | 登录用户举报共享路径 |
| `GET /api/billing/plans` | 获取方案、价格与限额 |
| `POST /api/billing/checkout` | 创建订阅结账（disabled 返回不可用，mock 返回测试订单，stripe 返回托管页 URL） |
| `POST /api/billing/mock/complete` / `POST /api/billing/mock/cancel` | 仅 mock 模式：完成 / 取消测试订阅 |
| `POST /api/billing/portal` | Stripe 客户门户 |
| `POST /api/billing/webhook` | Stripe 签名校验与幂等支付事件处理 |

## 本地生成引擎

- `src/engine/generate.ts` / `generateZh.ts` 按界面语言分发；`generateLocalLearningItem` 分别走英文/中文引擎。
- 英文引擎包含 11 个主题包（frontend、react、python、sql、system-design、esp32、ml、devops、dsa、security、search），命中关键词后使用专题内容；未命中时按语言/创意/商业/通用学习原型生成课程/测验。
- 中文引擎提供完整中文大纲与测验；ESP32 等专题有人工编写的中文内容与来源。
- `src/engine/localContract.ts` 本地生成学习合同草案；学习合同不依赖外部模型。
- Explore 一键生成、演示数据和 mock LLM 都使用本地或固定样例；只有 Dashboard 生成器在配置外部 LLM 并满足登录/额度条件时使用真实模型。模型不可用时按规则回退本地引擎，详情失败只在当前块显示重试，不影响已加载内容。

## 测试与检查

```powershell
npm run verify     # typecheck + oxlint + check:i18n + vitest
npm test           # Vitest 单元/服务端测试
npm run test:e2e   # Playwright E2E（自动启动独立 dev server）
npm run build      # tsc --noEmit && vite build
npm run lint       # oxlint src server scripts
npm run check:i18n # 检查 t('…') 字面量是否都有中文词条
```

当前基线：**19 个测试文件、119 条 Vitest 测试**；**18 条 Playwright E2E**。E2E 使用端口 `4174`、隔离的临时 SQLite 数据库、`BILLING_MODE=mock`、`LLM_API_KEY=''`（避免触发真实模型），使用本机 Chrome（`channel: 'chrome'`）。新增功能时请保持服务端 API、客户端同步、中文词典与 E2E 覆盖一起更新。

CI 在 GitHub Actions Ubuntu + Node 22 上执行 `npm ci` → `npm run build` → `npm run lint` → `npm run check:i18n` → `npm test`。

### 重新生成截图

`scripts/capture.mjs` 会先清空 `screenshots/current/` 下的 PNG，再用已安装的 Chrome 依次截取英文桌面、英文移动端、中文桌面、中文深色模式和中文 ESP32 课程。为避免消耗真实 LLM 额度，请先在一个隔离的 dev server 上运行它：该实例不配置 `LLM_API_KEY`、使用独立的 `SKILLTRAIL_DB`、`BILLING_MODE=mock` 并启用演示账号（例如监听 `127.0.0.1:4176`），然后：

```powershell
$env:CAPTURE_BASE_URL='http://127.0.0.1:4176'
node scripts/capture.mjs
```

脚本会通过界面完成演示登录、添加两门本地示例课程，并截取当前页面；截图中的计费页面显示测试支付提示。

## 数据备份与运维

- SQLite 数据库默认位于 `data/skilltrail.sqlite`。备份示例：

```bash
sqlite3 /opt/skilltrail/data/skilltrail.sqlite \
  ".backup '/opt/skilltrail/backups/skilltrail-$(date +%F).sqlite'"
```

- 不要提交 `.env`、`data/` 或备份文件；生产部署时限制数据库与 `.env` 的读取权限，定期将备份保存到应用磁盘之外。
- 生产环境使用 HTTPS 反向代理；确保 `APP_ORIGIN` 与外部访问域名一致，才能正确生成邮件链接与 Stripe 回跳。
- 检查服务健康时，可访问 `http://127.0.0.1:4173/`（或生产环境配置的端口）与 `/api/llm/status`；具体线上路径、systemd 单元与数据库位置由部署环境决定。

## 已知边界

- 当前只支持 Course 与 Quiz 两种学习格式，Roadmap/Guide 仅保留旧数据兼容提示。
- 本地引擎面向常见学习主题与通用路径；冷门目标若未配置外部模型，内容会较通用。需要更高领域密度时可增加主题包或配置 LLM。
- PDF 材料只解析可提取文本的 PDF，不做 OCR；材料数量、大小与页数受前端与接口上限约束。
- Mock 计费仅用于测试；真实支付必须配置 Stripe。Stripe 订阅与 Webhook 需要公网 HTTPS、正确的 Price ID 与签名密钥。
- 外部 LLM 的生成质量、可用性与计费取决于所配置的提供方；研究检索与邮件属于最佳努力依赖，失败时对应功能降级。
