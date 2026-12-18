import type { PackQuizQuestion, PackSnippet, Resource } from '../types';
import { pickArchetype } from './fallback';

export type ZhArchetype = 'tech' | 'language' | 'creative' | 'business';

export interface ZhPackConcept {
  title: string;
  summary: string;
  practice: string;
  /** Optional concrete points used for a deeper outline. */
  keyPoints?: string[];
  /** Authored teaching paragraphs for curated Chinese packs. */
  paragraphs?: string[];
  /** Authored milestone rationale for curated Chinese packs. */
  why?: string;
  resources?: Resource[];
}

export interface ZhPackStage {
  title: string;
  summary: string;
  concepts: ZhPackConcept[];
  code?: PackSnippet;
}

const TECH_PACKS = new Set([
  'frontend',
  'react',
  'python',
  'sql',
  'system-design',
  'ml',
  'devops',
  'dsa',
  'security',
  'esp32',
]);

export function pickZhArchetype(topic: string, packId?: string): ZhArchetype {
  if (packId && TECH_PACKS.has(packId)) return 'tech';
  if (packId === 'search') return 'business';
  const base = pickArchetype(topic);
  return base === 'general' ? 'tech' : base;
}

export function chineseTagsFor(archetype: ZhArchetype): string[] {
  switch (archetype) {
    case 'language':
      return ['听说', '词汇', '真实对话', '持续练习'];
    case 'creative':
      return ['基础练习', '临摹', '作品', '反馈'];
    case 'business':
      return ['用户', '指标', '小实验', '复盘'];
    default:
      return ['学习路径', '刻意练习', '项目实践', '主动回忆'];
  }
}

/** Chinese local pack used when no external LLM is configured. */
export function buildChinesePack(topic: string, archetype: ZhArchetype): ZhPackStage[] {
  const t = topic;

  if (archetype === 'language') {
    return [
      {
        title: '发音、文字与第一批表达',
        summary: `先让耳朵和嘴巴熟悉「${t}」的声音与节奏，同时积累马上能用的高频表达。`,
        concepts: [
          {
            title: '听出节奏',
            summary: `先感受「${t}」的语音、重音和语调，再逐步纠正单个音。`,
            practice: '每天跟读一段慢速原声 10 分钟，连续 3 天，先模仿节奏，再抠单个发音。',
          },
          {
            title: '高频短语优先',
            summary: '先掌握问候、求助、点单、澄清等真实场景中马上能用到的整块表达。',
            practice: '挑 20 个这周就会用到的短语，不看稿录音一遍，再对照原文修正。',
          },
          {
            title: '建立每日输入习惯',
            summary: '每天短时间、多次接触真实语言输入，比偶尔长时间突击更有效。',
            practice: '选一个 5 分钟的播客或视频，在 3 天里各听一遍，并记下听懂的关键词。',
          },
        ],
      },
      {
        title: '核心句型与词汇',
        summary: '用高频句型带动词汇增长，并尽早开口，让错误成为学习线索。',
        concepts: [
          {
            title: '先掌握句型框架',
            summary: '熟练掌握少量可替换词汇的句型，就能迅速表达大量日常意思。',
            practice: '用 3 个句型各写 3 个关于自己生活的句子，然后不看稿口头说一遍。',
          },
          {
            title: '在语境中记词汇',
            summary: '把新词放进例句、画面或个人经历中，而不是只背孤立的翻译。',
            practice: '做 15 张卡片，正面写单词，背面写完整例句和一个与自己有关的场景。',
          },
          {
            title: '尽早开口表达',
            summary: '在还不完美时就开始说，真实表达会暴露最需要补上的地方。',
            practice: '录一段 1 分钟语音描述你的一周，回听后记下两个要改的点，再录一遍。',
          },
        ],
      },
      {
        title: '在真实场景中使用',
        summary: '把练习迁移到真实对话、真实材料和真实需求中，建立使用语言的信心。',
        concepts: [
          {
            title: '跟读与影子练习',
            summary: '模仿母语者的语调和停顿，把听到的表达变成自己说得出的话。',
            practice: '选一段 30 秒的音频跟读 5 遍，最后录音并与原声对比语调和停顿。',
          },
          {
            title: '读你感兴趣的内容',
            summary: '选择略高于当前水平、内容有趣的材料，为了理解大意而读，而不是逐词查字典。',
            practice: '读一篇短文或一章内容，只查影响理解主旨的生词，再用三句话写出大意。',
          },
          {
            title: '进行真实对话',
            summary: '规律、低压力地和他人交流，比单纯刷题更快形成流畅度。',
            practice: '本周安排两次 20 分钟对话，可以找语伴、老师或朋友，并提前准备 3 个话题。',
          },
        ],
      },
      {
        title: '保持流利与长期进步',
        summary: '用反馈、沉浸和可持续的节奏，让语言能力在初级阶段之后继续增长。',
        concepts: [
          {
            title: '获得针对性反馈',
            summary: '请老师或语伴重点指出反复出现的错误模式，而不是打断每一次小失误。',
            practice: '选一个你最常犯的错误，写 5 个正确例句，并在下一次对话中有意识地使用。',
          },
          {
            title: '尝试用目标语言思考',
            summary: '给日常动作贴标签、在心里做简短叙述，减少来回翻译的过程。',
            practice: '用目标语言在心里描述今天早上的流程 1 分钟，再记下 3 个不会说的词。',
          },
          {
            title: '制定长期节奏',
            summary: '把输入、输出、词汇复习和真实使用混合进每周安排，按月而不是按天衡量进步。',
            practice: '写一个四周计划：每天 15 分钟基础练习，每周 1 次真实对话，每周 1 次复盘。',
          },
        ],
      },
    ];
  }

  if (archetype === 'creative') {
    return [
      {
        title: '像创作者一样观察',
        summary: `从「${t}」的基本元素和优秀作品入手，建立稳定的动手习惯。`,
        concepts: [
          {
            title: '打牢基本功',
            summary: '先掌握构图、节奏、结构或技法等基本元素，再追求个人风格。',
            practice: '找一个入门资源，完成它的第一个基础练习，不跳过看似简单的内容。',
          },
          {
            title: '拆解你喜欢的作品',
            summary: '分析优秀作品里具体的选择，而不只是感叹「好看」或「厉害」。',
            practice: '选一个你欣赏的作品，写下创作者做出的 5 个具体决定。',
          },
          {
            title: '建立每日小练习',
            summary: '短时间、高频率的创作比等待整块空闲时间更能积累手感。',
            practice: '本周安排 5 次、每次 20 分钟的练习，每次都要留下一个看得见的成果。',
          },
        ],
      },
      {
        title: '先模仿，再变化',
        summary: '通过有针对性的临摹和小练习掌握技法，然后开始做出自己的选择。',
        concepts: [
          {
            title: '完成一个小临摹',
            summary: '临摹一个小作品能暴露只看成品时注意不到的技法细节。',
            practice: '逐步复现一个小作品，并记录其中最难决定的 3 个地方。',
          },
          {
            title: '一次只练一个技法',
            summary: '每次练习只专注一项能力，让反馈更具体、进步更明显。',
            practice: '选择一项技法做 3 轮 15 分钟专项练习，每轮只改变一个变量。',
          },
          {
            title: '主动寻求具体反馈',
            summary: '带着明确问题展示进行中的作品，比泛泛地问「怎么样」更容易得到有用建议。',
            practice: '发布一个练习并提问「这里的重点够清楚吗？」，然后采纳一条建议修改。',
          },
        ],
      },
      {
        title: '完成第一个真实作品',
        summary: '用一个范围明确的小项目走完从想法到成品的流程，在差距中学习。',
        concepts: [
          {
            title: '缩小创作范围',
            summary: '明确受众、目的和一个限制条件，能显著降低完成难度并让作品更统一。',
            practice: `用一句话写出「${t}」作品的创作简报：给谁看、想达到什么效果、一个限制条件。`,
          },
          {
            title: '先完成，再打磨',
            summary: '先做完整粗糙版，再打磨完整作品，比反复修饰局部片段更有效。',
            practice: '给自己计时，一次完成粗糙版，再列出最值得改进的三点。',
          },
          {
            title: '展示作品并收集反馈',
            summary: '给别人看能发现哪些表达只在自己脑子里成立，哪些已经开始传达清楚。',
            practice: '把作品给两个人看，只问一个具体问题，并记录反馈中的共同模式。',
          },
        ],
      },
      {
        title: '形成自己的表达',
        summary: '持续积累作品，深入研究技艺，并主动选择能带来成长的新挑战。',
        concepts: [
          {
            title: '建立作品集',
            summary: '把完成的代表作集中呈现，既能看到自己的变化，也方便获得反馈和机会。',
            practice: '整理 5 个最好的作品，每个附一句「它让我学会了什么」。',
          },
          {
            title: '深入研究这门手艺',
            summary: '从入门教程走向历史、理论和成熟创作者的经验，理解技法背后的原因。',
            practice: '读一篇从业者的长访谈或文章，并在下一次创作中试验其中一个想法。',
          },
          {
            title: '规划下一个挑战',
            summary: '选择略高于当前能力的项目，并在开始前定义什么叫「完成」。',
            practice: '为一个让你有点紧张的新作品写简报，写明截止日期和目标受众。',
          },
        ],
      },
    ];
  }

  if (archetype === 'business') {
    return [
      {
        title: '看清市场与问题',
        summary: `从用户、价值交换和关键数字出发，确认「${t}」真正要解决的问题。`,
        concepts: [
          {
            title: '理解用户与场景',
            summary: '具体描述你服务的人是谁、他们想完成什么，以及现在用什么替代方案。',
            practice: '写一页用户画像：3 个痛点、3 个想要的结果，以及他们目前的做法。',
          },
          {
            title: '掌握核心指标',
            summary: '弄清最能说明业务是否在变好的少数几个数字，以及你的工作如何影响它们。',
            practice: '为一个真实或假想项目定义 1 个核心指标和 2 个护栏指标。',
          },
          {
            title: '找到真实需求',
            summary: '从人们已经付出的时间、金钱或变通做法中寻找需求证据，而不是只听取意见。',
            practice: '访谈 3 位目标用户，记录他们目前已经在为什么花时间或花钱。',
          },
        ],
      },
      {
        title: '掌握核心方法与工具',
        summary: '学习实践中常用的框架和工具，并立刻用在真实案例上。',
        concepts: [
          {
            title: '学会一个成熟框架',
            summary: '先精通一个常用分析或规划框架，帮助自己更有条理地思考，而不是重新发明方法。',
            practice: '选一个框架应用到真实或假想场景，把输出整理成一页纸。',
          },
          {
            title: '拆解一个真实案例',
            summary: '研究同领域的公司、活动或产品，追踪其中的决策、约束和结果。',
            practice: '写一页案例拆解：目标、关键选择、证据，以及你会测试什么。',
          },
          {
            title: '用小案例练习决策',
            summary: '通过短案例把名词变成判断，并为自己的选择说明理由。',
            practice: '给自己 45 分钟解决一个小案例，并列出你做过的关键假设。',
          },
        ],
      },
      {
        title: '运行一个小实验',
        summary: '把想法变成可验证的假设，用尽可能小的成本获取能改变决策的证据。',
        concepts: [
          {
            title: '写一个可验证的假设',
            summary: '明确你相信什么、针对谁、改变什么，以及什么结果会证明你错了。',
            practice: '用一句话写出假设：我们相信对哪类人做什么会带来什么结果，并用什么指标衡量。',
          },
          {
            title: '启动最小可行测试',
            summary: '选择一个能在限定时间内跑完、又能产出决策证据的最小实验。',
            practice: '设计一个一周内可完成的小测试：目标人群、一个指标和明确的判断标准。',
          },
          {
            title: '用数据决定下一步',
            summary: '在实验开始前就写好继续、调整或停止的标准，避免事后为数据找理由。',
            practice: '做一页实验记分卡：基线、目标值，以及达到不同结果时的下一步。',
          },
        ],
      },
      {
        title: '放大有效做法',
        summary: '把被验证的做法变成可重复的流程，并持续用证据改进。',
        concepts: [
          {
            title: '沉淀可复用流程',
            summary: '把关键步骤、检查清单和判断规则写下来，让别人也能复现结果。',
            practice: '为一套有效做法写一页检查清单，确保别人照着也能完成。',
          },
          {
            title: '建立反馈循环',
            summary: '以固定节奏收集用户和团队反馈，并把它们转化为少量明确的改进。',
            practice: '安排每周 20 分钟复盘，只回答三个问题：什么变化了、什么出乎意料、下周改什么。',
          },
          {
            title: '设定下一阶段目标',
            summary: '找出当前最大的约束，并定义一个能衡量进展的指标。',
            practice: '写出未来 30 天的一个目标，包含基线、目标值和一个领先指标。',
          },
        ],
      },
    ];
  }

  return [
    {
      title: '看清全景',
      summary: `先明确「${t}」覆盖什么、能解决什么问题，并设定一个两周内可完成的小目标。`,
      concepts: [
        {
          title: '画出领域地图',
          summary: `梳理「${t}」的主要分支、常见应用场景和所需前置知识，知道先学什么、后学什么。`,
          practice: `用一页纸画出「${t}」的知识地图：3 个分支、3 个真实用途，以及你两周内想达成的 1 个成果。`,
        },
        {
          title: '掌握核心术语',
          summary: '建立自己的术语表，遇到反复出现的概念就用自己的话解释一遍，避免被名词卡住。',
          practice: '收集 15 个高频术语，各写一句通俗解释，并挑 5 个不看笔记讲出来。',
        },
        {
          title: '搭好练习环境',
          summary: '准备好工具、示例项目和一个固定练习时间，让学习从第一天起就能动手。',
          practice: '完成环境搭建，跑通最小示例，并安排本周两次 45 分钟的练习时间。',
        },
      ],
    },
    {
      title: '核心概念与基本操作',
      summary: '围绕最常用的概念做小步练习，把「看懂」变成「能独立做出来」。',
      concepts: [
        {
          title: '一次只练一个知识点',
          summary: '把内容拆成 25 分钟能学完的小单元，每个单元只解决一个具体问题。',
          practice: '从主资源中选一个小节，学 25 分钟后用 5 条要点复述，并完成课后小练习。',
        },
        {
          title: '从示例中学习套路',
          summary: '研究完整示例的每一步为什么这样设计，再合上答案独立复现。',
          practice: '选一个示例，先预测每一步的做法，再独立实现并对比差异。',
        },
        {
          title: '主动回忆与刻意练习',
          summary: '合上资料回忆关键步骤，针对最容易出错的地方反复练习并获得反馈。',
          practice: '做 3 轮小练习，每轮结束后写下最难的一点和下一次要改的地方。',
        },
      ],
    },
    {
      title: '做出第一个小项目',
      summary: '用一个小而完整的项目把零散知识串起来，经历从需求到交付的全过程。',
      concepts: [
        {
          title: '缩小项目范围',
          summary: '选择一个你能在 2–3 次练习内完成、但又必须用到核心知识的小项目。',
          practice: '写出一句话项目目标、3 个必须实现的功能，以及 1 个明确不做的东西。',
        },
        {
          title: '先完成再完善',
          summary: '先做出能运行的粗糙版本，再根据实际问题逐步改进，而不是一开始追求完美。',
          practice: '限时两次练习完成可运行版本，并记录仍然缺少的部分。',
        },
        {
          title: '获取反馈并迭代',
          summary: '把作品展示给目标用户或同伴，问一个具体问题，并据此做一次改进。',
          practice: '向两个人各问一个具体问题，根据回答修改项目中的一个地方。',
        },
      ],
    },
    {
      title: '深入学习与持续进步',
      summary: '从入门资料走向官方文档、社区和更难的挑战，形成可持续的学习节奏。',
      concepts: [
        {
          title: '阅读一手资料',
          summary: '逐步转向官方文档、规范或经典文章，练习带着问题查资料。',
          practice: '找两份权威资料，各读一节，记录它们对同一问题的不同解释。',
        },
        {
          title: '参与学习社区',
          summary: '在社区里提问、分享作品和解释思路，用输出检验理解。',
          practice: '在相关社区分享一个作品或一条学习笔记，并向他人请教一个具体问题。',
        },
        {
          title: '设计下一阶段目标',
          summary: '根据当前最薄弱的环节，选择一个稍微超出舒适区的下一目标。',
          practice: '写出下一个两周里程碑，并标出最想提升的那项能力。',
        },
      ],
    },
  ];
}

export function buildChineseQuiz(topicTitle: string, stages: ZhPackStage[]): PackQuizQuestion[] {
  return [
    {
      question: `刚开始学习「${topicTitle}」时，下面哪种做法最有助于看清全局？`,
      options: [
        '先背完所有高级术语再开始',
        '先梳理领域地图，并设定一个两周内可完成的小目标',
        '一上来就挑战最复杂的项目',
        '先把能找到的教程全部收藏起来',
      ],
      answer: 1,
      explanation:
        '先建立地图并设定具体的小目标，能让你知道该学什么、为什么学，也更容易判断自己是否在进步。',
    },
    {
      question: `在「${topicTitle}」的学习路径中，下面哪个阶段最适合放在最前面？`,
      options: [stages[2].title, stages[0].title, stages[3].title, stages[1].title],
      answer: 1,
      explanation: `先完成「${stages[0].title}」：它提供必要的范围、术语和第一个里程碑，后面的练习才有落点。`,
    },
    {
      question: `下面哪种练习方式最能让「${topicTitle}」真正变成自己的能力？`,
      options: [
        '反复观看同一段视频，直到记住每个画面',
        '只收藏教程，暂时不动手',
        '用自己的话解释核心概念，并马上做一个小练习',
        '只阅读别人的总结，从不自我测试',
      ],
      answer: 2,
      explanation:
        '用自己的话解释并立即应用，属于主动学习和提取练习，比被动观看或收藏更容易形成长期记忆和迁移能力。',
    },
    {
      question: '完成一次小练习并得到反馈后，下一步最合适的做法是？',
      options: [
        '马上换一个完全不同的主题',
        '只改变一个地方，再试一次并比较结果',
        '忽略反馈，继续往下看',
        '等到完全准备好再行动',
      ],
      answer: 1,
      explanation:
        '反馈最有价值的时候，是马上把它变成一个小实验。一次只改一个变量，才能看出调整是否真的有效。',
    },
    {
      question: `下面哪个信号最能说明你可以进入「${topicTitle}」的下一阶段？`,
      options: [
        '看完了列表里的所有视频',
        '收藏的教程比别人多',
        '能独立完成一个小任务，并解释自己的选择',
        '能完整背出一个定义',
      ],
      answer: 2,
      explanation:
        '能独立完成并解释理由，说明你已经理解并能运用所学。看完视频或收藏教程只是输入，不代表掌握。',
    },
  ];
}
