import type { TopicPack, UiLanguage } from '../../types';

export interface PackZhMeta {
  title: string;
  subtitle: string;
  description: string;
  tags: string[];
}

/** Chinese display metadata for curated topics (Explore, starter cards, local zh titles). */
export const PACK_ZH_META: Record<string, PackZhMeta> = {
  frontend: {
    title: '前端开发',
    subtitle: '构建用户真正接触到的 Web 界面',
    description: '从 HTML、CSS、JavaScript 到性能与部署，动手掌握把页面变成可靠产品的完整技能。',
    tags: ['HTML', 'CSS', 'JavaScript', 'Web'],
  },
  react: {
    title: 'React',
    subtitle: '用一个个小而可预测的组件搭建界面',
    description: '学会用组件思考，理清状态与数据流，并交付一个结构清晰、可持续维护的 React 应用。',
    tags: ['React', '组件', 'Hooks', '前端'],
  },
  python: {
    title: 'Python',
    subtitle: '写出清晰、实用、能真正解决问题的程序',
    description: '从第一个脚本开始，逐步掌握文件、API、测试与项目打包，写出可靠的 Python 程序。',
    tags: ['Python', '脚本', '测试', '数据处理'],
  },
  sql: {
    title: 'PostgreSQL 与 SQL 性能调优',
    subtitle: '先把查询写对，再让它变快',
    description: '打牢关系型数据库基础，学会阅读执行计划，并用证据而不是猜测来调优 PostgreSQL。',
    tags: ['SQL', 'PostgreSQL', '索引', '性能'],
  },
  'system-design': {
    title: '系统设计',
    subtitle: '做出经得起追问的架构取舍',
    description: '掌握一套可复用的系统设计方法：澄清需求、估算规模、选择组件，并清楚说明你的取舍。',
    tags: ['架构', '可扩展性', '可靠性', '面试'],
  },
  esp32: {
    title: 'ESP32 固件开发',
    subtitle: '用 ESP-IDF 写出能落地的嵌入式固件',
    description:
      '从芯片选型、工具链和外设驱动开始，掌握 FreeRTOS 多任务、Wi-Fi 联网、NVS 与 OTA，并补齐日志、功耗和量产所需的工程实践。',
    tags: ['ESP32', 'ESP-IDF', 'FreeRTOS', '嵌入式固件'],
  },
  ml: {
    title: '机器学习与 AI',
    subtitle: '从第一个模型到负责任的 AI 功能',
    description: '掌握可靠机器学习背后的工作流：定义问题、诚实评估、选择模型，并在上线时加上护栏。',
    tags: ['机器学习', 'Python', 'LLM', '评估'],
  },
  devops: {
    title: 'DevOps 与云原生',
    subtitle: '稳定、可重复、从容地交付软件',
    description: '建立 Linux、容器、流水线与可观测性技能，让部署从惊险事件变成日常操作。',
    tags: ['Linux', 'Docker', 'CI/CD', 'Kubernetes', 'SRE'],
  },
  dsa: {
    title: '数据结构与算法',
    subtitle: '把陌生难题转化成熟悉的模式',
    description: '构建核心数据结构、复杂度分析和解题模式，从容应对面试与真实工程问题。',
    tags: ['算法', '数据结构', '复杂度', '面试'],
  },
  security: {
    title: '网络安全',
    subtitle: '像攻击者一样思考，像工程师一样防御',
    description: '围绕身份、Web 应用、网络与事件响应建立实用安全基础，每个阶段都配有动手实验。',
    tags: ['安全', 'OWASP', '网络', '蓝队'],
  },
  search: {
    title: '搜索可见性（SEO、AEO 与 GEO）',
    subtitle: '同时被搜索引擎和答案引擎发现',
    description: '一套现代搜索发现方法论：赢得经典搜索排名，提供直接答案，并成为生成式 AI 愿意引用的来源。',
    tags: ['SEO', 'AEO', 'GEO', '内容'],
  },
};

export const PACK_TITLE_ZH: Record<string, string> = Object.fromEntries(
  Object.entries(PACK_ZH_META).map(([id, meta]) => [id, meta.title]),
);

/** Display metadata for a curated pack in the active UI language. */
export function getPackDisplay(pack: TopicPack, language: UiLanguage) {
  if (language === 'zh') {
    const zh = PACK_ZH_META[pack.id];
    if (zh) return zh;
  }
  return {
    title: pack.title,
    subtitle: pack.subtitle,
    description: pack.description,
    tags: pack.tags,
  };
}
