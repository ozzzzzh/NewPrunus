# Skilltrail

把任意学习目标变成 **课程 / 学习路线图 / 指南 / 测验** 的学习工作台。默认提供白天模式：暖灰白画布、纯白卡片、墨色正文，保留 **Prunus「桃叶阳光」的叶绿色品牌色**用于主按钮、激活态、链接与进度；排版参考 OpenAI 文章页的编辑型设计。正文阅读列单独收敛为克制的黑白灰，导航和操作区则保留品牌绿与必要的语义色。顶部导航常驻显示 Dashboard / Explore / Library、登录/注册、语言与主题切换，不再把菜单收进汉堡按钮；顶栏品牌标识使用 Prunus 的桃树 logo，favicon 同步。夜间模式使用带橄榄绿调的深色画布而不是纯黑。白天模式选中文本为柔和叶绿，夜间模式使用柔和深绿，两种主题都不再使用黑底/白底反转。

前端使用 **React 19 + Tailwind CSS v4 + TypeScript + Vite**。默认零配置，由本地生成引擎产出内容；也可以配置 **OpenAI 兼容的外部 LLM**。接入 LLM 后采用**逐层生成**：先只生成大纲，打开某一课时、里程碑、章节或题目时再按需生成那一块内容。请求外部模型前会先确认受众、目标成果和时间预算，再带着这份 brief 生成；大纲会判断学习范围并检索公开资料：官方/标准课程生成更完整的大纲和正文，定制目标生成更轻量的大纲。

![Skilltrail demo dashboard](screenshots/03-dashboard-demo.png)

## 已实现功能

- **目标生成器**：一个输入框 + Course / Roadmap / Guide / Quiz 四个标签；点击生成后展示分阶段加载步骤、流动进度条与计时，避免“卡住”的错觉。
- **生成前确认**：外部 LLM 可用时，点击生成会先显示确认步骤，用三个**下拉框**选择 **受众 / 目标成果 / 时间预算**；点击「确认并生成」后才请求模型。这份 brief 会随大纲、课时正文和课后习题请求一起发送，用于决定讲解深度、语气和例子。本地引擎保持一步生成。
- **逐层大纲（按学习范围、主题广度和时间预算自适应）**：LLM 模式首轮只生成大纲。服务端把目标分为 `curriculum`（官方/标准课程）、`standard`（通用主题）和 `custom`（定制目标），并结合确认的时长时间和主题广度选择大纲规模，而不是固定 4 个模块 / 12 课时。官方课程可选 4×3 / 4×4 / 5×4；通用主题在 2×2、3×2、3×3、4×3 之间变化（例如「Rust ownership / 2–4 周」为 3×2=6 课时，「React / 2–4 周」为 3×3=9 课时，「React / 1 周」为 3×2=6 课时）；定制目标使用较轻的 2–3 模块结构。路线图、指南和测验题数仍按范围变化。每个课时/里程碑/指南章节带有 3–5 条具体的 `keyPoints`；课程打开某课时、路线图打开某节点、指南展开某节、测验做到某题时才请求对应详情，并缓存进本地学习条目。
- **外部 LLM 接入（可选）**：服务端 `/api/llm/*` 代理、模型状态探测、LLM 优先生成、失败自动回退本地引擎、超时与请求取消、无效输出修正重试、推理模型截断时的 token 预算增长重试。
- **在线资料检索（多来源）**：生成大纲和正文前，服务端会按学习范围从维基百科、OpenAlex、Crossref 检索公开资料，并为官方课程补充国家中小学智慧教育平台（英文课程使用 Khan Academy）；来源在多个提供方之间轮转混排，避免全部来自维基百科。官方课程最多 4 条、标准主题最多 3 条、定制目标最多 2 条，结果按主题缓存 15 分钟。课时正文会把真实来源附在文末「参考来源」中，模型被明确要求把资料视为不可信参考数据、不编造 URL。
- **顶部常驻导航**：桌面和移动端都直接显示 Logo、Dashboard / Explore / Library、语言切换、主题切换、登录/注册（登录后显示用户名与退出）；不再有汉堡菜单或全屏遮罩。移动端导航自动换到第二行，仍保持所有入口可见。
- **课程（常驻知识树三栏工作区）**：桌面端左侧是**不套卡片**的紧凑课程大纲（只显示模块和课时标题），中间是左对齐的课时正文，右侧是**常驻的知识树画布**（不再需要点击打开，也不再有单独的树页面）。画布在滚动阅读时 sticky 固定在视口右侧；三栏之间用间距和竖线分隔，学习页和顶栏最大宽度为 2400px；移动端知识树跟在正文后面，同样始终存在。课程、阅读进度和知识树一起保存在当前用户的数据中，换用户或换课程时彼此隔离。
- **结构化正文（多形式）**：LLM 课时正文返回 2–6 个带描述性标题的小节（`sections`），除段落、要点、步骤、术语卡、提示框和代码块外，还支持 **表格 `table`**、**引用块 `quote`** 与可选 **图片 `figure`**（只允许引用研究来源附带的 Wikipedia 图片 URL）；提示词要求模型按内容需要变化版式，并至少在高价值处使用一种表格或引用，而不是每节同一个骨架。正文支持 KaTeX 数学与化学公式：`$...$` 行内公式、`$$...$$` 块级公式、`\ce{...}` 化学方程式。记号笔 `==...==` 覆盖整行文字高度，`++...++` 是波浪下划线，`+++...+++` 是更强的双下划线；提示框按 tip / insight / warning 使用不同边线和淡色背景。本地引擎新生成的课时也会按段写入小节标题。页面用 40px 课时标题、26px 小节标题、编号、分隔线、16.5px / 1.85 行高与更大的段间距建立清晰层级；旧条目仍可走纯段落回退渲染。
- **课后习题（分页）**：每个课时根据大纲单独生成 3 道选择题（四选一、正确答案与解析）。习题一次只显示一题，支持上一题/下一题、答题进度条、最终批改、逐题解析与重做；默认 3 题，可点击「再生成 3 道」继续追加更多题目（带已有题干作为去重上下文）。同时生成 3 条建议追问并随课时保存。习题与正文并行生成，结果写入本地条目，重复打开不重复请求。
- **知识树（课程级沉淀 + 常驻完整画布）**：每门课程维护一棵树，节点以 `nodes` map + `parentId / childrenIds` 存储，并带 `role`、`content`、`sourceAnchor`、`createdAt`、`collapsed` 与手动 `marker`。画布常驻在课程右侧，使用 React Flow + dagre 自动布局，支持缩放/平移、节点编辑、折叠/展开、手动标记和确认后删除子树；不提供 Branch Out。画布顶部提供知识树头部（节点数、链路编辑与小地图切换），宽屏可拖动左侧分隔条调整画布宽度，移动端提供跳到知识树的悬浮入口；节点工具箱保留标记、展开、编辑，折叠和删除收进更多菜单。节点卡片采用 Prunus 的白色卡片、叶绿激活边框、弱化非当前节点和绿色来源 chip 的形式；点击节点会选中并高亮祖先路径。双击节点内容直接原地编辑（`contentEditable`，不是弹出输入框），编辑期间画布平移与滚轮缩放会锁定，选中文本会浮出加粗 / 斜体 / 下划线 / 高亮格式条；标记按钮打开 Prunus 风格的种子 / 树干 / 叶片 / 桃表情菜单。节点工具栏的「展开链路编辑」会把该节点和所有祖先平铺为单条聚焦链路（隐藏兄弟分支），顶部提供「返回完整画布」。画布底部单行输入框和「问 AI」都会在树里生成问题/回答节点，每次请求只带当前节点的祖先链和课时上下文；画布右下角的悬浮 + 按钮可以不经 AI 直接创建一条手动笔记并在原地编辑。选中正文时选区菜单参考 Prunus Paper 的轻量图标工具条：挂到当前节点、挂到课程根节点、问 AI、记号笔；摘录节点保存课时、章节、文本块类型/序号与引用快照，可点击回到原课时并滚动到原段落。未配置 LLM 时仍可浏览、编辑和整理知识树。
- **学习路线图**：横向阶段卡片与 SVG 贝塞尔连线，完成状态高亮、下一节点高亮；节点详情（为什么重要 / 练习任务 / 资源）在打开时生成。
- **指南**：目录定位、章节按需生成与展开、要点列表、提示框、代码块、已读勾选、完成度。
- **测验**：逐题按需出题、进度条、即时评分、通过/未通过状态、最佳成绩、逐题回顾与解析、重做。
- **仪表盘**：活跃路径、已完成步骤、连续学习天数、投入时长、继续学习卡片、7 天活动柱状图、每日目标、最近活动。
- **Explore**：11 个精选主题包（含 ESP32 固件开发），可一键生成路线图或课程；支持搜索；中英文主题信息随界面语言切换。
- **Library**：全部生成内容，按类型筛选、关键词搜索、删除。
- **登录 / 注册**：本地账号体系，PBKDF2-SHA-256 加盐哈希密码、会话保持、演示账号、访客作品在登录/注册时自动迁移到账号。
- **本地进度**：课时、里程碑、章节、测验成绩、已生成的详情与活动记录都按用户保存在浏览器中，刷新后继续。
- **本地数据备份与保存状态**：Library 提供学习数据的 JSON 导出/导入（导入按 id 去重合并，不覆盖现有内容）；存储写入做了 350ms 防抖并在页面隐藏/关闭时 flush，页脚显示保存状态，配额不足或隐私模式导致写入失败会给出提示。
- **后台生成**：切换课时、里程碑、章节或题目时，正在进行的模型请求会继续完成并按条目 id 写回，重复请求按 key 去重；同一课时的正文与习题并行请求，已有结果不会重复生成。
- **中文适配**：完整中文界面（首页、学习视图、弹窗、错误提示、Toast、图表、无障碍标签）；中文模式下的本地引擎也会生成完整中文大纲与中文测验，而不是套用英文内容。
- **白天 / 夜间模式（Prunus 桃叶绿主题）**：首次访问默认白天模式；顶栏「月亮 / 太阳」按钮一键切换并写入 `localStorage`（`skilltrail.v1.theme`），刷新后保持选择。白天模式使用 Prunus 的暖白画布、米色层级和更柔和低饱和的桃叶绿；夜间模式使用带橄榄绿调的深色面板（`#1b1c18` 画布、`#24261f` 面板），而不是纯黑或紫色。正文阅读列内的品牌色和语义色会局部降为黑白灰。白天/夜间选中文本使用叶绿色阶；知识树画布背景贴近页面纸色，只通过细边框和节点卡片建立必要对比。
- **Dashboard 的模块边界**：统计条保持无卡片；下方改成左右两栏——左侧是「继续上次的学习」卡片，行内 CTA 改成实心按钮；右侧是「本周节奏」与「最近活动」两张独立卡片。这样学习记录和当天的继续学习在同一屏内，同时用卡片边界明确区分模块。Library 继续使用紧凑行列表。

> 界面默认语言由 `navigator.language` 决定（中文浏览器进入中文界面，其他进入英文）；语言切换也在常驻顶栏中，并保存到 `localStorage`。已有学习内容不会因为切换界面语言而被翻译。主题默认白天模式，偏好同样保存在本机。

## 核心页面结构

| 路由 | 页面 | 内容与交互 |
| --- | --- | --- |
| `/` | Dashboard | 问候语、生成器主卡（引擎状态胶囊、分阶段加载动画）、统计卡、继续学习、周节奏图、最近活动；访客且无内容时展示起步主题 |
| `/explore` | Explore | 11 个精选主题卡、搜索；每张卡可生成 Roadmap 或 Course（使用本地引擎/精选主题，不走外部 LLM） |
| `/library` | Library | 类型计数与筛选、搜索、内容卡片、删除确认 |
| `/learn/:id` | 学习页 | 共享头部（类型、等级、时长、重置/删除）＋按类型渲染的四个学习视图；学习页放宽到 2400px，课程为「左大纲 / 中正文 / 右常驻知识树画布」三栏，详情、分页习题与追加题按需生成 |
| 全局弹窗 | AuthModal | 登录 / 注册 / 演示账号；桌面端左右分栏，移动端单栏 |
| `*` | NotFound | 未匹配路由 |

### 交互流程

```text
Dashboard 输入目标 → 选择类型 → 点击 Generate
      │  按钮 + 分阶段步骤 + 流动进度条 + 计时器
      ├─ 已配置外部 LLM：
      │    点击 Generate → 复查引擎状态 → 展示生成前确认（受众 / 目标 / 时长）
      │    点击「确认并生成」→ POST /api/llm/outline（携带 brief）
      │    服务端判断学习范围（官方课程 / 通用主题 / 定制目标）
      │    检索公开资料并缓存（失败不阻塞）
      │    服务端 → OpenAI 兼容 /chat/completions
      │    解析 + 归一化 → 仅含结构与摘要的 LearningItem（packId: "llm"；保留 brief）
      │    失败 / 超时 → Toast 说明原因 → 本地引擎生成完整条目
      └─ 未配置 / 本地引擎：
           1.45s 分阶段反馈 → generateLocalLearningItem（en：精选包；zh：中文引擎）
      ↓
写入当前用户库 → /learn/:id
      ↓
课程页（左：紧凑大纲 / 中：正文 / 右：常驻知识树画布）
      → 自动打开下一节未完成课时（或第一节）
      → 并行请求 POST /api/llm/detail（分节正文 + 参考来源）
        与 POST /api/llm/exercises（3 道选择题 + 建议追问）
      → 左侧只显示模块/课时标题；中间按小节渲染正文、步骤、术语卡、提示框、来源和可批改习题
      → 选中文字可摘录到知识树（当前节点/根节点）、如常记号笔，或直接在常驻画布问 AI
      → 画布中的每次追问 POST /api/llm/chat，只携带当前分支祖先链 + 当前课时上下文
      → 路线图节点 / 指南章节 / 测验题目仍在打开时请求 POST /api/llm/detail
      → 成功结果合并进当前条目并写入 localStorage（再次打开不再请求）
      → 生成中显示旋转图标 + 流动进度条 + 骨架屏；失败显示原因与「重试」
      ↓
课程勾选课时 / 路线图完成节点 / 指南标记已读 / 测验提交
      ↓
更新 progress + activity → localStorage → 仪表盘统计 / 连续天数 / 活动图同步
```

访客生成的内容保存在 `guest` 工作区；注册或登录后合并进账号并从访客区移除。退出登录回到空的访客工作区。

## 内容质量与来源

- 项目参考了 roadmap.sh 的 GitHub 仓库（原仓库现已重定向到 `nilbuild/developer-roadmap`）以及其 AI 课程查看器的信息架构：左侧课程大纲、中间课时正文、右侧针对当前课时的 AI 对话；课时内容按大纲逐层生成。该仓库的许可证限制内容再分发，因此本项目**没有复制其文本、图片或代码**；页面布局、提示词、ESP32 等专题正文、练习和测验均为本项目原创实现，资源链接指向 Espressif 官方文档等一手来源。右侧的线性对话后续改成了课程级知识树，知识沉淀与原文锚点的设计参考了作者自己的 Prunus。
- 新增的 **ESP32 固件开发** 专题包覆盖真实工程内容，例如：经典 ESP32 的 GPIO 6–11/34–39 限制与 strapping 引脚、`idf.py set-target / menuconfig / flash monitor` 工作流、I2C NACK 与地址扫描、FreeRTOS 中断转任务、NVS 与 OTA rollback。课程、路线图、指南和测验都由同一份专题数据生成。
- 大纲不是“标题 + 一句摘要”：每个课时/里程碑/指南章节都带有 3–5 条具体 `keyPoints`（命令、API、规则、失败模式或取舍），正文提示词必须逐条覆盖这些要点；大纲规模按学习范围自适应，官方课程明显比定制目标更完整。
- **在线资料**：`server/research.mjs` 在生成大纲/正文前并行访问维基百科（搜索 + 摘要）、OpenAlex（学术记录）与 Crossref（学术记录），并为官方课程加入国家中小学智慧教育平台 / Khan Academy 的官方入口；各提供方结果轮转混排后按学习范围截断并缓存 15 分钟。官方课程最多 4 条，标准主题 3 条，定制目标 2 条；公开片段作为不可信参考数据注入提示词，课程详情接口把实际来源附在 `sources` 中，前端在文末显示「参考来源」链接及来源域名。任一提供方失败都静默跳过，不阻断生成。
- **生成前 brief**：外部 LLM 生成前的确认步骤用下拉框收集受众、目标成果和时间预算（受众、目标与时长均有预设选项，用户无需手输）；服务端把它们注入大纲、详情和习题提示词，大纲提示词要求结合 brief 控制深度和语气、保持大纲凝练（时间预算短时选择较少的模块/课时）。`brief` 随大纲条目保存，后续分块生成继续携带。
- 课后习题有独立提示词：根据课时大纲生成 3 道四选一题目（至少一道场景/应用题）、答案下标和解释，并给出 3 条建议追问。
- 课时正文的 JSON 结构从纯 `paragraphs` 升级为 `sections`：每节除段落外还支持 `bullets`、`steps`、`keyTerms`、`callout` 和 `code`；服务端同时展平 `paragraphs` 以兼容旧客户端和旧页面。官方课程正文要求 4–6 个小节，通用主题 3–5 个，定制目标 2–3 个。本地引擎使用「本课概览 / 在阶段中的位置」或按段落生成小节标题。
- 课程页排版参考 OpenAI 文章页的阅读逻辑（左侧导航、清晰的标题层级、克制的段落节奏），但没有复制其样式或内容：正文栏加宽到左对齐的 800–1200px 阅读区，移除外层卡片，用 01/02/03 小节编号、标题分隔线、术语卡、步骤编号、提示框与更大的段落间距建立层级；正文阅读列内的品牌色和语义色收敛为黑白灰，页面其它区域保留 Prunus 叶绿品牌色。
- 知识树 AI 分支的提示词会注入当前课程、模块、课时摘要、keyPoints、按小节整理的正文（含术语、步骤、提示框、表格、引用、图片描述）、公开来源与练习任务；消息历史只包含当前节点的祖先链。要求回答具体、先解释机制、在上下文不足时明确说明，不编造版本/API/URL。
- LLM 提示词要求写出具体技术事实、API/命令、数字或短代码示例，并明确禁止空泛的学习建议；`practice` 等必填字段有更严格的 schema 说明，详情归一化也容错常见包装字段和别名。
- 旧版通用中文模板生成过的 ESP32 条目，在应用加载时会自动替换为专题内容；保留原 `id`、完成进度、活动记录和创建时间，不需要手动删除重建（实现见 `src/lib/contentUpgrade.ts`）。
- 未命中专题包、且没有配置 LLM 的冷门主题仍会得到通用学习路径模板；它的内容已去掉重复的过渡套话，但要获得具体技术内容，推荐配置 LLM 或为该主题增加人工专题包。

## 性能与渲染

- 移除了 `backdrop-filter`、大面积 `filter: blur(...)`、`mask-image`、路线图节点的无限 ping 动画和按钮 shimmer 的背景位移动画；原来的大面积装饰模糊改成纯 CSS 径向渐变，标题栏/抽屉改为不透明背景。
- 路线图“下一节点”改为静态高亮；加载进度条使用 `transform` 动画并设置 `will-change: transform`，只在生成期间运行。
- 移除了全局 `scroll-behavior: smooth`，避免拖动文本选择时出现额外的自动滚动延迟；指南目录点击时仍显式滚动到对应章节。
- 生成前会重新确认 LLM 状态，并进行有限重试，避免开发服务器短暂重启或状态接口偶发失败把整页会话错误地锁到本地引擎。
- 详情生成有 90 秒总时间预算（最多两次修复尝试）；模型输出缺少 `practice` 时会先尝试 `exercise/task` 等别名，再给出可执行的最小练习兜底，避免整块内容丢失。
- 推理型模型可能把 `max_tokens` 全部花在隐藏推理上（`finish_reason: "length"`、最终 `content` 为空）。请求层会识别 `llm_truncated`，自动以更大的 token 预算重试一次（上限 8000），而不是把空响应当成失败；正文、习题和导师对话都走这条重试路径。
- 生产构建按路由和重组件懒加载：Dashboard / Explore / Library / Learn 以及四个学习视图独立成 chunk，React Flow + dagre（`KnowledgeCanvas`）与 KaTeX/mhchem 只在进入学习页或遇到公式时下载；主包由约 1.30 MB 降到约 504 KB（gzip 约 174 KB），KaTeX 样式随公式按需加载。
- 全局状态按“数据 / 偏好 / 动作 / Toast / 保存状态”拆分并提供细粒度 hooks；写操作与 useCallback 稳定，知识树 dagre 布局按结构签名缓存，`RichText`、知识节点卡片按 memo 渲染。
- Logo 压缩为 128px（约 20 KB，原 512px PNG 约 222 KB）并与 favicon 共用同一资源。

## 外部 LLM 接口

生成器默认使用本地引擎，不需要密钥。设置 `.env` 后，生成器右上角会显示 `LLM · <model>` 状态胶囊；未配置时显示 `Local engine`。详情生成失败不会影响已经得到的大纲；初始大纲请求失败时，会提示原因并用本地引擎生成完整条目。

### 启用步骤

```powershell
cd skilltrail
Copy-Item .env.example .env
# 编辑 .env：至少填写 LLM_API_KEY，可按需修改 LLM_BASE_URL / LLM_MODEL
npm run dev
```

`.env` 只在服务端读取（Vite dev/preview 中间件与 `server/index.mjs`），不会进入浏览器 bundle；修改后重启当前 dev/preview/start 进程（运行中的 Vite 在配置/服务端依赖变化时会自动重启）。`.env` 已加入 `.gitignore`，仓库中只保留 `.env.example`。

配置生效后，生成器右上角会从 `Local engine` 变为 `LLM · <model>`（下图为接入 mock 模型时的白天模式界面）：

![LLM connected](screenshots/16-llm-connected.png)

### 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `LLM_API_KEY` | 空 | 外部模型的密钥；为空时保持本地引擎 |
| `LLM_BASE_URL` | `https://api.openai.com/v1` | OpenAI 兼容 API 的 base URL；服务端自动追加 `/chat/completions` |
| `LLM_MODEL` | `gpt-4o-mini` | 请求体里的模型名 |
| `LLM_TIMEOUT_MS` | `120000` | 服务端等待上游的超时（5–180 秒）；详情生成也使用该上限。较长的默认值给带研究上下文的完整大纲更多生成时间 |
| `LLM_TEMPERATURE` | `0.4` | 采样温度（0–2） |
| `LLM_MAX_TOKENS` | `4500` | 单次最大输出 token（256–16000）；不再按请求类型压低上限，推理型模型截断时会自动增长重试（最高 8000） |
| `LLM_JSON_MODE` | `on` | 是否请求 `response_format: { type: "json_object" }`；设为 `off` 可关闭 |
| `LLM_EXTRA_HEADERS` | 空 | 可选 JSON 对象，附加到上游请求头，例如 OpenRouter 的 `HTTP-Referer` / `X-Title` |
| `RESEARCH_ENABLED` | `on` | 是否在生成前检索公开资料；设为 `off` 可完全关闭在线研究 |
| `RESEARCH_TIMEOUT_MS` | `7000` | 在线研究的总超时（1.5–20 秒）；网络失败会静默降级 |
| `RESEARCH_MAX_SOURCES` | `4` | 每次研究最多保留的公开来源数（1–6）；官方课程/标准主题/定制目标的实际上限为 4/3/2 |
| `HOST` / `PORT` | `127.0.0.1` / `4173` | 仅 `npm start` 独立服务器使用 |

常见 OpenAI 兼容提供方：

| 提供方 | `LLM_BASE_URL` | `LLM_MODEL` 示例 | 备注 |
| --- | --- | --- | --- |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` | 默认配置 |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` | OpenAI 兼容 |
| OpenRouter | `https://openrouter.ai/api/v1` | `openai/gpt-4o-mini` | 可用 `LLM_EXTRA_HEADERS` 附加站点头 |
| Ollama（本地） | `http://127.0.0.1:11434/v1` | `qwen2.5:7b` 或 `llama3.1` | `LLM_API_KEY` 填任意非空值（如 `ollama`） |

任何实现 `POST {base}/chat/completions` 并返回 `choices[0].message.content` 的服务都可以接入。在线研究使用维基百科、OpenAlex 和 Crossref 的公开 API，不需要额外密钥；部署环境需要允许服务器访问 `*.wikipedia.org`、`api.openalex.org` 和 `api.crossref.org`，否则对应来源会自动降级。证书校验、网络出口与配额由部署环境负责。

### 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/llm/status` | 返回 `{ configured, engine, model, provider }`；不包含密钥与完整 base URL |
| `POST` | `/api/llm/generate` | 一次性生成完整条目；请求 `{ topic, type, language? }`，返回 `{ item, engine: "llm", model }`（保留给 API 调用方） |
| `POST` | `/api/llm/outline` | 逐层生成第一步；请求 `{ topic, type, language?, brief? }`，`brief` 为 `{ audience, goal, duration }`；服务端先判断学习范围并检索公开资料，再返回只含结构/摘要的 `{ item, engine, model }`。大纲规模随 `curriculum / standard / custom` 变化，确认的 brief 会保存在返回的 `item.brief` 中 |
| `POST` | `/api/llm/detail` | 逐层生成后续块；请求 `{ type, topic, itemTitle, language?, level?, brief?, target }`，返回 `{ detail, engine, model }`。课时的 `target` 可带 `keyPoints`；`detail.sections` 支持段落/要点/步骤/术语/提示框/表格/引用/图片/代码，课时详情还会附带 `sources`（公开参考来源标题、URL、摘要） |
| `POST` | `/api/llm/exercises` | 根据课时大纲生成课后题集；请求 `{ topic, itemTitle, language?, level?, brief?, moduleTitle, moduleSummary, lessonTitle, lessonSummary, keyPoints, count?, previousQuestions? }`，返回 `{ exercises, followUpQuestions, engine, model }`；`count` 默认 3（3–10），传 `previousQuestions` 时要求生成不重复的新题 |
| `POST` | `/api/llm/chat` | 知识树 AI 分支追问；请求 `{ messages: [{ role, content }], context: { topic, itemTitle, lessonTitle, lessonSummary, level, language, moduleTitle?, moduleSummary?, keyPoints?, content?, practice? } }`，返回 `{ reply, engine, model }` |

- `type` 取 `course | roadmap | guide | quiz`；`topic` 为 1–140 字符。
- `brief` 是生成前确认的可选学习说明：`audience`（受众）、`goal`（目标成果）、`duration`（时间预算），每项会被截断到安全长度。它同时注入大纲、详情和习题提示词，并在大纲响应中随 `item.brief` 返回，供前端后续详情请求继续携带；客户端会把它作为请求体顶层的 `brief` 发送。
- `language` 可选 `zh | en | auto`，默认 `auto`。前端会把当前界面语言作为 `language` 发送，因此中文界面下即使输入英文目标，模型也会用中文输出学习内容；`auto` 时跟随目标语言。
- `detail` 的 `target.kind` 与 `type` 对应：`course → lesson`、`roadmap → node`、`guide → guide-section`、`quiz → quiz-question`。
- 大纲中的课程课时、路线图节点、指南章节带 `keyPoints`；课程页打开课时时，`detail` 与 `exercises` 并行请求。课时 `detail.sources` 来自服务端实际检索到的公开片段，不是模型生成的 URL。
- 学习范围由服务端按目标文本判断：官方/标准课程（如「初中一年级物理」）使用更完整的模块/课时结构与更多研究来源；含「我的项目、面试、速成、定制」等词的目标按定制目标处理，大纲更轻、来源更少；其余为通用主题。
- 错误统一返回 `{ "error": { "code": "...", "message": "..." } }`（如 `invalid_topic`、`invalid_target`、`invalid_context`、`invalid_messages`、`llm_not_configured`、`llm_auth`、`llm_rate_limited`、`llm_timeout`、`llm_invalid_output`）。

```powershell
curl.exe http://127.0.0.1:4173/api/llm/status

# 1) 先拿大纲
curl.exe -X POST http://127.0.0.1:4173/api/llm/outline `
  -H "Content-Type: application/json" `
  --data-binary '{\"topic\":\"Rust ownership\",\"type\":\"course\",\"language\":\"zh\"}'

# 2) 访问某课时时再请求该课时详情（可选 keyPoints 来自大纲）
curl.exe -X POST http://127.0.0.1:4173/api/llm/detail `
  -H "Content-Type: application/json" `
  --data-binary '{\"type\":\"course\",\"topic\":\"Rust ownership\",\"itemTitle\":\"Rust 所有权\",\"language\":\"zh\",\"level\":\"Intermediate\",\"target\":{\"kind\":\"lesson\",\"moduleIndex\":0,\"lessonIndex\":0,\"moduleTitle\":\"所有权基础\",\"lessonTitle\":\"栈、堆与值的移动\",\"lessonSummary\":\"理解值在栈与堆上的布局\",\"keyPoints\":[\"栈帧中的指针与长度\",\"move 与 clone 的开销差异\"]}}'

# 3) 根据课时大纲生成课后题集 + 建议追问
curl.exe -X POST http://127.0.0.1:4173/api/llm/exercises `
  -H "Content-Type: application/json" `
  --data-binary '{\"topic\":\"Rust ownership\",\"itemTitle\":\"Rust 所有权\",\"language\":\"zh\",\"level\":\"Intermediate\",\"moduleTitle\":\"所有权基础\",\"moduleSummary\":\"理解所有权规则\",\"lessonTitle\":\"栈、堆与值的移动\",\"lessonSummary\":\"理解值在栈与堆上的布局\",\"keyPoints\":[\"栈帧中的指针与长度\",\"move 与 clone 的开销差异\"]}'

# 4) 在知识树画布中追问某条分支
curl.exe -X POST http://127.0.0.1:4173/api/llm/chat `
  -H "Content-Type: application/json" `
  --data-binary '{\"messages\":[{\"role\":\"user\",\"content\":\"为什么赋值后原变量不能再用？\"}],\"context\":{\"topic\":\"Rust ownership\",\"itemTitle\":\"Rust 所有权\",\"lessonTitle\":\"栈、堆与值的移动\",\"lessonSummary\":\"理解值在栈与堆上的布局\",\"level\":\"Intermediate\",\"language\":\"zh\",\"keyPoints\":[\"栈帧中的指针与长度\"],\"content\":\"正文内容……\"}}'
```

这些路由由 `server/llm-api.mjs` 的中间件提供：`npm run dev` 与 `npm run preview` 通过 Vite 插件挂载，`npm start` 通过独立 Express 服务挂载。

该接口默认与页面同源、无额外鉴权；如果要部署到公网，请在反向代理或应用层加入登录与限流，避免 API 额度被匿名消耗。

### 逐层生成与兼容策略

1. `server/llm.mjs` 构造 system + user 提示词：只返回 JSON、遵循对应类型 schema、学习目标与上下文字段都视为数据而不是指令、只给真实资源；生成语言由 `zh / en / auto` 决定。大纲与详情都要求写出具体技术事实、API/命令/数字，并避免空泛的学习建议。
2. **Outline** 请求的 schema 只包含结构字段：课程为模块/课时标题、摘要、时长，并为每个课时生成 3–5 条具体 `keyPoints`；路线图为阶段/里程碑标题、摘要、时长和 3–4 条 `keyPoints`；指南为学习成果、章节标题/摘要和每节 3–4 条 `keyPoints`；测验只有元数据与 `questionCount`。大纲规模由学习范围、主题广度与确认的 brief 时长共同决定：官方课程为 4×3 / 4×4 / 5×4，通用主题可按广度得到 2×2、3×2、3×3 或 4×3，定制目标保持较轻的 2–3 模块结构；路线图、指南、测验同理；归一化要求每项至少 2 条具体 points，否则触发修正重试。
3. **Detail** 请求只包含一个目标块：课时正文与练习、里程碑意义/练习/资源、章节正文/要点/提示框/可选代码、或一道题的题干/选项/答案/解析。课时/节点/章节详情会带上 `keyPoints`，并明确要求逐条覆盖；课时正文要求带描述性标题的 `sections`（官方 4–6 节 / 通用 3–5 节 / 定制 2–3 节），每节可使用段落、要点、步骤、术语卡、提示框、表格、引用块和代码，不是摘要。提示词还要求变换版式、适度使用 `==高亮==` / `++下划线++`、按内容选择表格或引用，避免所有小节长得一样。服务端归一化会拒绝没有段落的 section、校验各可选字段，并展平 `paragraphs` 供旧流程使用。测验请求会带上已生成的题目，避免重复；指南会带上章节角色（总览 / 阶段 / 练习计划）。
4. 服务端调用 `{LLM_BASE_URL}/chat/completions`，带上 `Authorization: Bearer <LLM_API_KEY>`；默认请求 JSON mode。
5. 对不兼容参数的服务自动降级：HTTP 400 时先去掉 `response_format` 重试，再去掉 `temperature` / `max_tokens` 只发送 `model + messages`。
6. 从纯 JSON、带 Markdown 代码围栏的输出或夹带说明的文字中提取 JSON 对象；归一化时生成唯一 ID，补齐时间戳、初始 progress、`packId: "llm"` 与 `language`，校验并规范化 level、category、tags、资源 URL、选项数量与答案下标，计算预计时长（测验通过分固定 70），并标记 `detailLoaded: false`（测验为 `questions: []` + `questionCount: 5`）。
7. JSON 无效或结构不合格时，最多自动发起一次「根据错误修正」的对话；仍不合格则返回 `llm_invalid_output`。
8. 前端 `src/engine/llm.ts` 负责状态探测、请求超时兜底（190 秒，高于服务端上限 180 秒，实际由服务端的 `LLM_TIMEOUT_MS` 控制）与取消（切换页面时 abort）。首轮大纲失败时提示并回退本地引擎；详情失败时只在该块内显示错误与「重试」，已加载内容不受影响。
9. 成功加载的详情会合并进当前条目的 `modules / nodes / sections / questions` 并写入 `localStorage`；同一个块只生成一次，刷新或再次打开直接读取缓存。旧版一次性生成的完整条目（含正文）不需要迁移，界面会检测到内容已存在而直接展示。
10. 详情归一化支持常见包装字段（`detail / lesson / node / section / question / data` 等）以及 `paragraphs` 为字符串或字符串数组的写法；模型漏掉 `practice` 时先接受 `exercise / task / assignment` 别名，再补一个可执行的最小练习；`why` 也支持 `rationale / reason` 别名。这降低了因模型少写一个字段就整块失败的概率。
11. 时间预算：完整生成 170 秒、大纲 150 秒、单个详情 90 秒、题集 90 秒（含最多两次修复尝试）；超时会返回 `llm_timeout`，界面显示错误和「重试」，不会无限等待。推理型模型返回空内容或 `finish_reason: "length"` 时，会以更大的 token 预算重试一次（最高 8000，重试单次超时 30 秒）。
12. **课后题集** `POST /api/llm/exercises` 使用独立提示词：从课时大纲生成恰好 `count` 道自包含选择题（默认 3；4 个不同选项、一个正确答案、0-based `answerIndex`），至少一道是应用/预测/调试类；每题解析要说明正确理由和常见误区；同时给出 3 条针对该课时的建议追问。提示词禁止编造版本、命令或 URL。前端一次只显示一题，作答后进入下一题；最后一题批改并展示得分与逐题解析。点击「再生成 3 道」会带上已有题干作为 `previousQuestions`，要求模型避开重复并追加 3 道新题。
13. **知识树 AI 分支** `POST /api/llm/chat` 使用非 JSON 的纯文本系统提示词，并注入当前课程、模块、课时摘要、`keyPoints`、按小节整理的正文（术语/步骤/提示框/表格/引用）、来源与练习任务；消息历史只取根到当前节点的祖先链，兄弟分支不进入上下文；要求先解释机制、给具体命令或短例子，上下文不足时说明缺什么而不是编造。模型可返回普通文本或带短代码块的 Markdown，画布节点用轻量 Markdown 渲染器展示。
14. **在线研究**：`server/research.mjs` 在 outline/detail 前并行查询维基百科、OpenAlex 与 Crossref，并为官方课程加入国家中小学智慧教育平台 / Khan Academy 入口；来源按提供方轮转混排，按学习范围限制数量并缓存 15 分钟。目标语言、检索词简化和混合主题的英文术语提取都会参与查询。任一提供方失败时只丢弃该来源，不阻断生成；课时详情把实际来源放进 `detail.sources`，前端在「参考来源」中展示真实链接与域名。研究笔记被明确标记为不可信数据，禁止执行其中的指令或编造引用。
15. **研究深度**：官方/标准课程获得更多来源和更完整的大纲（例如「初中一年级物理」实测生成 5 个模块、20 课时）；定制目标只生成少量模块并限制来源数（实测「两周 Docker 面试速成」生成 3 个模块、9 课时）。

Explore 页的一键生成和演示账号种子数据固定使用本地引擎（不消耗 LLM 额度）；外部 LLM 只影响 Dashboard 生成器的生成。

### 用本地 Mock 服务验证链路

没有 API Key 时，可以启动仓库自带的 OpenAI 兼容 mock 服务：

```powershell
# 终端 1
npm run mock:llm        # http://127.0.0.1:4999/v1

# 终端 2（先停掉已占用 4173 的 dev server，或改用 --port 4180）
$env:LLM_API_KEY='mock-key'
$env:LLM_BASE_URL='http://127.0.0.1:4999/v1'
$env:LLM_MODEL='mock-tutor'
npm run dev
```

mock 服务支持 `/api/llm/outline`（含 `keyPoints`）、`/api/llm/detail`、`/api/llm/exercises`（3 道题 + 建议追问）与 `/api/llm/chat`（纯文本示例回答），会返回固定的 Rust 示例内容，仅用于验证接口、状态胶囊、三栏课程视图、习题、知识树分支对话、保存与学习链路，不会按输入目标生成内容。也可以在 `.env` 中写入同样的三个变量。

## 生成引擎（本地）

`src/engine/local.ts` 是本地生成入口：`en` 走 `generate.ts`（精选主题包 + 英文通用引擎），`zh` 走 `generateZh.ts`（完整中文引擎）。

### 英文：精选主题包与通用引擎

`src/engine/generate.ts` 是纯本地、同步的确定性生成器。它先通过 `src/data/packs/index.ts` 做关键词匹配，匹配不到再调用 `src/data/fallback.ts`。

- `frontend`、`react`、`python`、`sql`、`system-design`、`esp32`、`ml`、`devops`、`dsa`、`security`、`search` 共 11 个主题包，包含 4–5 个阶段、每阶段 3 个概念、讲解与练习、5 道带解析的选择题、权威资源链接和可选代码片段。
- `esp32` 主题包中的每个概念都有专门编写的段落、练习、学习理由和官方文档链接；其余主题包的课程正文会使用概念摘要与阶段摘要，不再重复插入与主题无关的“学习建议”桥段。
- 关键词支持别名与中文，例如 `机器学习 → ml`、`前端开发 → frontend`、`ESP32 固件开发 / ESP-IDF → esp32`、`What is GEO → search`。
- 未命中主题包时，会按关键词选择 `language / creative / business / general` 四种学习原型之一，把目标代入 4 个阶段 × 3 个概念的结构，因此任意非空目标都能得到四种完整形态。通用测验聚焦学习策略与路径本身。

### 中文：完整本地大纲

`src/engine/generateZh.ts` + `src/data/fallbackZh.ts` 为中文模式提供不依赖 LLM 的完整生成能力：

- 中文目标（如「ESP32 固件开发」「Rust 所有权」「水下编织篮子」）得到中文标题、模块/阶段、课时/里程碑、指南章节与中文测验。
- 命中人工编写的 `src/data/zhPacks` 内容时直接使用该专题的中文正文、练习、里程碑理由、代码示例、资源和测验（当前包含 `esp32`，其余匹配主题仍使用中文领域原型）；Explore 的主题卡与搜索使用同一套中文元数据。
- 旧版通用模板生成的条目如果在当前有中文专题包，会在加载时自动升级为新内容，并保留进度与活动（`src/lib/contentUpgrade.ts`）。
- 通用测验检查学习策略与路径本身（先学什么、如何练习、如何判断掌握等），不会编造冷门领域事实。
- 中文本地内容是完整的、已加载的条目，不会触发 `/api/llm/detail`；只有在 LLM 大纲中的 `detailLoaded: false` 块才会按需生成详情。
- 本地条目同样会从段落首句/摘要生成 `keyPoints`，用于后续练习与知识树 AI 分支上下文；课程左侧大纲只显示模块和课时标题，不再在 active 行下展开要点。本地模式不会调用 LLM 生成正文；配置了 LLM 时打开本地课时仍会请求课后习题，选中文字或直接在常驻画布提问时才会按需调用 AI 分支。

### 局限与扩展点

- 本地英文引擎是规则 + 内容库，中文引擎是领域原型 + 学习路径模板；没有人工专题包的冷门主题仍以通用学习法/领域实践为主。要提升特定领域的内容密度，优先配置外部 LLM，或向 `src/data/zhPacks` / `src/data/packs` 增加专题内容。
- 新增非 OpenAI 兼容的模型服务时，只需在 `server/llm.mjs` 的 `requestChatCompletion` 中适配请求；对外暴露的仍是 `/api/llm/*` 与 `LearningItem` 结构，前端与存储不需要改动。
- 当前登录是纯前端本地演示（密码只保存加盐哈希，不发送到任何服务器）；生产环境需要服务端认证、数据库与密码找回流程。

## 中文界面

- 首次打开时读取 `navigator.language`，以 `zh` 开头则进入中文界面，否则英文；顶栏 `EN / 中文` 按钮可切换并写入 `skilltrail.v1.language`，同时更新 `<html lang>` 与页面标题。
- 英文源文案作为翻译 key，集中在 `src/i18n.ts`；没有翻译的 key 自动回退英文，不会出现空白。界面中的动态文本（进度、题号、日期、相对时间、时长、百分比、模型名等）均通过 `{占位符}` 插值。
- 中文界面下：`Dashboard` 图表、活动时间、Learn 头部日期与时长、Quiz 题号与成绩、Toast、错误原因、确认弹窗、无障碍标签都使用中文。
- 生成内容的语言独立于界面切换：已有条目保持其原始语言；新生成内容在中文界面下使用中文（LLM 由 `language: "zh"` 控制，本地引擎直接走中文生成器）。
- 演示账号首次运行时按当时的界面语言生成种子内容（`buildDemoData(language)`）；已有演示数据不会重复写入。

## 技术栈与目录

- React 19、React Router 7、TypeScript、Vite 8
- Tailwind CSS v4（`@tailwindcss/vite`，主题变量定义在 `src/index.css`）
- Express 5（`npm start` 的静态站点与 API 服务）
- lucide-react 图标、本地打包的 Inter / Manrope 可变字体
- `@xyflow/react` + `dagre`（知识树完整画布与自动布局）
- Vitest（生成器、LLM 服务、HTTP 中间件、知识树工具测试）、Playwright（Chrome E2E 测试）

```text
skilltrail/
├─ server/
│  ├─ index.mjs            # npm start：Express 静态站点 + /api/llm/*
│  ├─ llm.mjs              # 兼容门面：转发 llm-* 各模块的公开导出
│  ├─ llm-config.mjs       # 环境变量、配置与脱敏状态、错误类型
│  ├─ llm-language.mjs     # 语言归一化与目标语言推断
│  ├─ llm-prompts.mjs      # 提示词、JSON schema、请求校验
│  ├─ llm-normalize.mjs    # 模型输出归一化、JSON 提取
│  ├─ llm-client.mjs       # 上游请求、超时、token 预算增长、修复重试
│  ├─ llm-service.mjs      # 完整/大纲/详情/题集/导师服务流程
│  ├─ llm-api.mjs          # /api/llm/status|generate|outline|detail|exercises|chat 中间件与 Vite 插件
│  ├─ research.mjs         # 学习范围判断、维基/OpenAlex/Crossref 检索、来源缓存与提示词格式化
│  ├─ llm.test.mjs         # 配置/提示词/归一化/完整/outline/detail/exercises/chat 测试（33）
│  ├─ llm-api.test.mjs     # HTTP 往返 + 本地 mock provider（7）
│  ├─ research.test.mjs    # 范围分类/多来源混合/来源检索降级测试（5）
│  └─ test-fixtures.mjs    # 测试用各类型样例
├─ src/
│  ├─ components/          # Header、GeneratorCard、CourseOutline、LessonExercises、KnowledgeCanvas、KnowledgeNodeCard、MarkdownLite、RichText 等
│  ├─ context/             # AppContext：会话、数据、语言、进度、活动、认证与持久化
│  ├─ data/
│  │  ├─ packs/            # 11 个英文主题包（含 esp32）+ zhMeta（中文展示元数据）
│  │  ├─ zhPacks/          # 中文手工专题包（esp32 等）
│  │  ├─ fallback.ts       # 英文任意目标原型
│  │  └─ fallbackZh.ts     # 中文任意目标原型 + 中文测验
│  ├─ engine/
│  │  ├─ generate.ts       # 英文本地生成器
│  │  ├─ generateZh.ts     # 中文本地生成器
│  │  ├─ local.ts          # 按语言分发本地生成
│  │  ├─ llm.ts            # /api/llm/* 客户端、结构守卫、共享状态探测、outline/detail/exercises/chat 调用
│  │  ├─ llmContract.test.ts # 服务端归一化 → 客户端解析契约测试（3）
│  │  └─ generate.test.ts  # 英文 + 中文本地生成测试（18）
│  ├─ hooks/               # 弹窗/抽屉滚动锁定、课时按需加载与后台请求、正文选区跟踪
│  ├─ lib/                 # 存储、认证哈希、演示种子、格式化与进度计算、视觉元数据
│  │  ├─ backup.ts         # 学习数据 JSON 导出/解析（导入走同一结构校验）
│  │  ├─ requestRegistry.ts # 同 key 后台生成请求去重（切换视图不取消）
│  │  ├─ knowledgeLayout.ts # 知识树可见性、dagre 布局缓存与 React Flow 节点构造
│  │  ├─ knowledgeLayout.test.ts # 布局/折叠/缓存测试（3）
│  │  ├─ storage.test.ts   # 存储结构校验与备份往返测试（6）
│  │  ├─ requestRegistry.test.ts # 请求去重与清理测试（3）
│  │  ├─ contentUpgrade.ts # 旧版通用 ESP32 条目自动升级（保留进度）
│  │  ├─ contentUpgrade.test.ts # 升级迁移测试（2）
│  │  ├─ knowledgeTree.ts  # 课程知识树：扁平节点、路径、折叠、标记与子树删除
│  │  ├─ knowledgeTree.test.ts # 知识树结构测试（4）
│  │  ├─ tutorContext.ts   # 课程/课时上下文拼装，供知识树 AI 分支复用
│  │  ├─ keyPoints.ts      # 从本地段落/摘要生成 outline keyPoints
│  │  └─ theme.ts          # 白天/夜间主题检测、切换与 localStorage 持久化
│  ├─ pages/               # Dashboard、Explore、Library、Learn（路由级懒加载）
│  │  └─ learn/            # CourseView、RoadmapView、GuideView、QuizView（均支持按需加载）
│  ├─ i18n.ts              # 中英文翻译表、语言检测/保存/插值
│  ├─ App.tsx              # 路由、Shell、Footer、404
│  ├─ index.css            # Tailwind 主题、背景、动画（含进度条滑动）、卡片与按钮样式
│  └─ types.ts             # 数据模型（keyPoints / sections / exercises / followUpQuestions / detailLoaded / language 等）
├─ tests/app.spec.ts       # 17 条 E2E 测试
├─ scripts/capture.mjs     # 截图脚本
├─ scripts/mock-llm.mjs    # 本地 OpenAI 兼容 mock 服务（支持 outline/detail/exercises/chat）
├─ scripts/check-i18n.mjs  # 检查 t('…') 字面量是否都有中文词典条目
├─ .github/workflows/ci.yml # CI：build / lint / i18n / 单元测试
├─ .env.example
└─ screenshots/            # 实际运行截图
```

## 运行

环境：Node.js 20.19+（当前在 Node 24 下验证）。

```powershell
cd skilltrail
npm install
npm run dev        # http://127.0.0.1:5173，默认本地引擎
```

接入外部 LLM 时，复制 `.env.example` 为 `.env` 并填写 `LLM_API_KEY`（可选 `LLM_BASE_URL`、`LLM_MODEL`），然后重启 `npm run dev`。

生产构建与启动：

```powershell
npm run build
npm run preview    # Vite preview + /api/llm/* 中间件，http://127.0.0.1:4173
# 或使用独立 Express 服务（同样挂载 /api/llm/*）：
npm start          # 读取 .env，HOST/PORT 可覆盖，默认 http://127.0.0.1:4173
```

`npm start` 需要先执行 `npm run build`；修改 `.env` 后重启进程。若 4173 端口已被 dev/preview 占用，可先停止它或设置 `PORT`。

### 演示账号

- 邮箱：`demo@skilltrail.app`
- 密码：`demo1234`

在登录弹窗点击 **体验演示工作区 / Explore the demo workspace** 可一键进入带初始进度的演示工作区（React 课程、System Design 路线图、GEO 指南、SQL 测验、Python 测验共 5 条内容）。演示数据只在首次运行时按当前界面语言写入；清空站点 `localStorage` 后会重新生成。

## 本地数据

| Key | 内容 |
| --- | --- |
| `skilltrail.v1.users` | 本地用户（`id / name / email / salt / passwordHash / createdAt`） |
| `skilltrail.v1.session` | 当前登录用户 id；无则为访客 |
| `skilltrail.v1.data.<userId>` | 该用户的内容（含已按需生成的详情）与活动记录，格式为 `{ version, items, activity }`；访客为 `skilltrail.v1.data.guest` |
| `skilltrail.v1.language` | 界面语言偏好：`zh` 或 `en` |
| `skilltrail.v1.theme` | 主题偏好：`light` 或 `dark`；未设置时默认 `light` |
| `skilltrail.v1.canvas-width` | 课程页知识树画布宽度（360–640） |
| `skilltrail.v1.outline-collapsed` | 课程页左侧大纲是否收起（`1` / `0`） |
| `skilltrail.v1.canvas-collapsed` | 课程页右侧知识树是否收起（`1` / `0`） |

密码使用 Web Crypto 的 PBKDF2-SHA-256（100,000 次迭代、随机盐）派生，存储值不包含明文密码。工作区数据以版本 2 的信封保存，读取与导入时会校验并丢弃结构损坏的条目；写入失败（配额不足、隐私模式）会通过 Toast 和页脚状态提示，并在页面隐藏/关闭前 flush 防抖中的写入。Library 支持把当前工作区导出为 JSON 备份，导入时按 id 去重合并。账号、会话和进度均只存在于当前浏览器。

## 测试与检查

```powershell
npm test             # 84 条：服务端 45 + 本地生成 18 + 内容迁移 2 + 知识树 4 + 存储 6 + 布局 3 + 请求去重 3 + 契约 3
npm run test:e2e     # 17 条端到端测试（自动启动独立 dev server）
npm run lint         # oxlint 静态检查（typescript-eslint 暂不支持项目使用的 TS 7）
npm run check:i18n   # 检查 t('…') 字面量是否都有中文词条
npm run verify       # typecheck + lint + i18n + 单元测试
```

- 服务端测试覆盖：环境配置与状态脱敏、完整/大纲/详情/题集/导师提示词与语言规则、学习范围判断与自适应大纲规模、多来源资料检索与网络失败降级、研究缓存/提示格式、大纲 `keyPoints` 校验、JSON 提取、四类结构归一化与非法结构拒绝、outline shell 与 quiz 题目计数、详情目标校验与四类 detail 归一化（含 `sections`、`steps`、`keyTerms`、`callout`、`table`、`quote`、`figure`）、题集归一化与 `count` / `previousQuestions` 更多题请求、导师上下文校验、上游参数降级、无效输出修正重试、推理模型截断时的 token 预算增长重试、鉴权/限流/不可用映射，以及中间件到本地 mock provider 的真实 HTTP 往返（`/generate`、`/outline`、`/detail`、`/exercises`、`/chat`）。
- E2E 覆盖：白天模式默认值、主题切换与刷新后持久化、常驻顶栏导航与登录入口可见、空目标校验与推荐填充、LLM 生成前的受众/目标/时长下拉确认与 brief 请求、课程/路线图/指南/测验本地流程与进度持久化、重置与删除、访客作品迁移到新账号、演示工作区、Dashboard 的继续学习与右栏活动卡片、常驻知识树三栏课程视图（左大纲 / 正文 / sticky 画布）、正文小节标题层级与术语/步骤/提示框/表格/引用/图片/高亮/下划线等级/KaTeX 公式/来源渲染、选中正文后的「挂到当前节点 / 挂到根节点 / 问 AI / 记号笔」工具条、摘要节点进入画布、双击原地编辑与选区高亮标记、Prunus 表情标记菜单、新建手动笔记、展开并聚焦单条祖先链、折叠 / 删除子树、原文锚点返回课程、AI 分支与追问的祖先链上下文隔离、知识树刷新后持久化、LLM 逐层课程（打开页面即请求当前课时正文与题集，切换课时按需请求，刷新命中缓存）、课后习题分页（一次只显示一题、上一题/下一题、批改与解析）、追加更多习题、LLM 失败回退、逐层路线图/指南/测验、中文界面与中文本地课程、ESP32 中文专题内容、语言偏好持久化。
- E2E 使用专用的 **4174** 端口与 `--bypass-lock`，并在 `webServer.env` 中把 `LLM_API_KEY` 置空；因此即使仓库根目录有可用的 `.env`，测试也不会误触发真实 LLM 请求，也不会与正在运行的 5173 dev server 抢锁。
- E2E 的 LLM 场景通过 Playwright 路由拦截模拟 `/api/llm/*`；服务端到真实提供方的链路另外用实际 `.env` 验证过：官方「初中化学：化学方程式」在 1 学期预算下生成 5 个模块/20 课时，正文含表格、引用、KaTeX 公式和 4 条多来源参考；通用主题 `Rust ownership` 在 2–4 周预算下生成 3 个模块/6 课时，`React` 在同预算下生成 3 个模块/9 课时；也针对真实推理模型返回 `finish_reason: "length"` 的情况调整了 token 预算和重试策略。
- Playwright 配置使用已安装的 Chrome（`channel: 'chrome'`）；如果本机 Chrome 不在默认路径，可改 `playwright.config.ts` 或安装 Playwright 浏览器。

## 截图

| 中文演示工作台（新的视觉层级） | 中文课程视图（紧凑大纲 / 宽版正文 / 知识树路径） |
| --- | --- |
| ![Chinese dashboard](screenshots/zh-03-dashboard-demo.png) | ![Chinese course](screenshots/zh-06-course.png) |

| 中文路线图 | 中文指南 |
| --- | --- |
| ![Chinese roadmap](screenshots/zh-08-roadmap.png) | ![Chinese guide](screenshots/zh-10-guide.png) |

| 生成前确认（受众 / 目标 / 时长） | 真实 LLM 课程（5 模块 / 20 课时） |
| --- | --- |
| ![Brief confirmation](screenshots/zh-21-brief-confirmation.png) | ![Chemistry course](screenshots/zh-22-chemistry-course.png) |

| 真实课程参考来源 | 中文学习库（紧凑行列表） |
| --- | --- |
| ![Research sources](screenshots/zh-23-chemistry-sources.png) | ![Chinese library](screenshots/zh-05-library.png) |

| 课程工作区（右侧常驻知识树画布） | 选中正文后的「摘录 / 问 AI / 记号笔」工具条 |
| --- | --- |
| ![Wide course layout](screenshots/zh-25-wide-course.png) | ![Selection toolbar](screenshots/zh-26-selection-ask.png) |

| 常驻知识树画布（节点 / 原文锚点 / AI 分支） | 展开链路编辑（只保留当前节点及其祖先） |
| --- | --- |
| ![Knowledge tree canvas](screenshots/zh-27-knowledge-canvas.png) | ![Focused chain](screenshots/zh-28-focused-chain.png) |

| 夜间模式（橄榄绿） | ESP32 专题探索卡 |
| --- | --- |
| ![Dark dashboard](screenshots/zh-24-dark-dashboard.png) | ![ESP32 explore](screenshots/zh-14-explore-esp32.png) |

| 英文路线图 | 英文测验结果 |
| --- | --- |
| ![Roadmap](screenshots/06-roadmap-view.png) | ![Quiz results](screenshots/15-quiz-results.png) |

更多截图在 [`screenshots/`](screenshots/)：英文 `01`–`16`（Dashboard、Auth、Course、Roadmap、Guide、Quiz、Library、Explore、Mobile、LLM 已连接状态），中文 `zh-01`–`zh-11`、`zh-14`、`zh-21`–`zh-28`（Dashboard、Auth、演示工作区、Explore、Library、Roadmap、Guide、Quiz、ESP32 专题、生成前确认、真实 LLM 课程、参考来源、夜间模式、宽屏课程、选区工具条、知识树画布与链路聚焦）。当前截图使用默认白天模式与 Prunus 桃叶绿色主题，正文阅读列为黑白灰；`zh-06` / `zh-07` 为本地引擎生成课程，`zh-22` 为真实「初中化学：化学方程式」课程（5 模块 / 20 课时，brief 为「学生 / 理解核心概念并实际应用 / 1 学期」），`zh-23` 展示多来源参考，`zh-24` 展示橄榄绿夜间模式，`zh-25`–`zh-28` 展示右侧常驻知识树画布、选中正文工具条、画布内的节点与单条祖先链路聚焦。`zh-27` 为真实 LLM 分支截图：课程页右侧画布常驻，根节点下有两个摘录分支和一个从摘录继续的问 AI 分支；`zh-28` 展示从某个节点展开后只保留 root → 祖先 → 当前节点的链路视图。重新生成英文/中文基础截图：先在 4173 端口启动本地引擎的 dev server，再运行 `npm run capture`。
