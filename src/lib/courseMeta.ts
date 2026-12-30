import type { LearningItem, UiLanguage } from '../types';

/**
 * Deliberately designed short names for the paper-stack tabs. These are
 * complete noun phrases (never CSS ellipsis); the full title stays on the
 * expanded front sheet.
 */
export function getShortCourseName(item: LearningItem, language: UiLanguage): string {
  const title = item.title.trim();
  const zh = language === 'zh';

  if (/postgres|sql|数据库/i.test(title)) {
    return zh ? 'PostgreSQL 调优' : 'PostgreSQL tuning';
  }
  if (/esp32|嵌入式|arduino|iot/i.test(title)) {
    return zh ? 'ESP32 入门' : 'ESP32 basics';
  }
  if (/react/i.test(title)) return zh ? 'React 实践' : 'React';
  if (/python/i.test(title)) return 'Python';
  if (/frontend|前端|html|css|响应式/i.test(title)) {
    return zh ? '前端 UI 基础' : 'Frontend UI';
  }
  if (/rust/i.test(title)) return zh ? 'Rust 所有权' : 'Rust ownership';
  if (/javascript|typescript/i.test(title)) {
    return zh ? 'JavaScript 基础' : 'JavaScript';
  }
  if (/system design|系统设计/i.test(title)) {
    return zh ? '系统设计' : 'System design';
  }
  if (/search|seo|geo|aeo|搜索/i.test(title)) {
    return zh ? '搜索可见性' : 'Search visibility';
  }
  if (/skilltrail|onboarding|tour/i.test(title)) {
    return zh ? 'Skilltrail 入门' : 'Skilltrail tour';
  }

  const head = title.split(/[：:｜|—–]|\s[-–]\s|[（(]/)[0].trim() || title;
  const chars = Array.from(head);
  if (chars.length <= 14 && head.split(/\s+/).length <= 3) return head;
  if (/\s/.test(head)) {
    const words = head.split(/\s+/).filter(Boolean);
    let short = '';
    for (const word of words) {
      const candidate = short ? `${short} ${word}` : word;
      if (short && Array.from(candidate).length > 18) break;
      short = candidate;
    }
    return short || words[0];
  }
  return chars.slice(0, 12).join('');
}

/**
 * Short lesson label for the compact "next lesson" row. The descriptive part
 * after a subtitle colon stays in the full lesson title (used as hover text).
 */
export function getShortLessonTitle(title: string): string {
  const head = title.split(/[：:｜|]/)[0].trim();
  return head || title.trim();
}

/** Up to three concrete study-topic tags for the front paper sheet. */
export function getTopicTags(item: LearningItem, language: UiLanguage): string[] {
  const text = `${item.title} ${item.topic} ${(item.tags ?? []).join(' ')}`;
  const zh = language === 'zh';

  if (/skilltrail|onboarding|tour/i.test(text)) {
    return zh ? ['目标设定', '阅读标注', '练习反馈'] : ['Goal setting', 'Annotation', 'Practice feedback'];
  }
  if (/postgres|sql|数据库|索引/i.test(text)) {
    return zh ? ['SQL', '索引', '执行计划'] : ['SQL', 'Indexes', 'Query plans'];
  }
  if (/esp32|嵌入式|arduino|iot|pcb/i.test(text)) {
    return zh ? ['嵌入式', '原理图', 'PCB'] : ['Embedded', 'Schematics', 'PCB'];
  }
  if (/react|frontend|前端|html|css|响应式/i.test(text)) {
    return zh ? ['HTML', 'CSS', '响应式布局'] : ['HTML', 'CSS', 'Responsive layout'];
  }
  if (/python/i.test(text)) {
    return zh ? ['Python', '基础语法', '练习'] : ['Python', 'Syntax', 'Practice'];
  }
  if (/rust/i.test(text)) {
    return zh ? ['所有权', '借用', '生命周期'] : ['Ownership', 'Borrowing', 'Lifetimes'];
  }
  if (/javascript|typescript/i.test(text)) {
    return zh ? ['JavaScript', '类型系统', '异步'] : ['JavaScript', 'Types', 'Async'];
  }
  if (/search|seo|geo|aeo|搜索/i.test(text)) {
    return zh ? ['搜索', '内容', '可见性'] : ['Search', 'Content', 'Visibility'];
  }
  if (/system design|系统设计|架构/i.test(text)) {
    return zh ? ['架构', '扩展性', '权衡'] : ['Architecture', 'Scalability', 'Trade-offs'];
  }

  const generic = new Set([
    'onboarding',
    'getting started',
    'course',
    'quiz',
    'beginner',
    'intermediate',
    'advanced',
    '入门',
    '课程',
    '测验',
    '初级',
    '进阶',
    'practice',
  ]);
  const tags = (item.tags ?? [])
    .map((tag) => tag.trim())
    .filter((tag) => tag && !generic.has(tag.toLowerCase()))
    .slice(0, 3);
  return tags.length > 0 ? tags : [getShortCourseName(item, language)];
}
