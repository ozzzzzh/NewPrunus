import type { CourseItem, CourseLesson, OutcomeContract, UiLanguage } from '../types';

export const ONBOARDING_COURSE_ID = 'course-onboarding-skilltrail';

function buildContract(language: UiLanguage, now: string): OutcomeContract {
  const zh = language === 'zh';
  return {
    id: 'contract-onboarding-skilltrail',
    version: 1,
    intensity: 'minimal',
    goalKind: 'skill',
    outcomeStatement: zh
      ? '独立完成一次 Skilltrail 学习闭环：生成课程、阅读标注、练习提交并安排学习计划。'
      : 'Complete one Skilltrail learning loop on your own: generate a course, read and annotate, submit practice, and plan your study rhythm.',
    deliverables: zh
      ? ['完成一门课程', '留下一处标注或问题', '提交一次练习并获得反馈', '设置每日学习计划']
      : ['Complete one course', 'Leave one annotation or question', 'Submit one practice answer and get feedback', 'Set a daily study plan'],
    criteria: [
      {
        id: 'onboarding-c1',
        text: zh ? '能生成并打开一门课程' : 'Generate and open a course',
        evidence: zh ? '课程出现在资料库中' : 'The course appears in your library',
      },
      {
        id: 'onboarding-c2',
        text: zh ? '会使用标注与知识树' : 'Use annotations and the knowledge tree',
        evidence: zh ? '正文中出现下划线角标或知识树节点' : 'An underlined note badge or a tree node is created',
      },
      {
        id: 'onboarding-c3',
        text: zh ? '提交一次结构化练习' : 'Submit one structured practice task',
        evidence: zh ? '看到得分和点评' : 'A score and feedback are shown',
      },
    ],
    excluded: [],
    assumptions: [],
    capstone: {
      title: zh ? '完成第一次学习闭环' : 'Finish your first learning loop',
      description: zh
        ? '用一门真实想学的课程演示整个流程，之后所有课程都按同样方式学习。'
        : 'Walk through the entire loop with a real topic, then use the same rhythm for everything you learn.',
      deliverables: zh ? ['学习计划', '课程笔记', '练习反馈'] : ['A study plan', 'Course notes', 'Practice feedback'],
      criteria: zh ? ['三件事都完成'] : ['All three are completed'],
    },
    estimatedMinutes: 15,
    engine: 'local',
  };
}

function buildLessons(language: UiLanguage): CourseLesson[] {
  const zh = language === 'zh';
  if (zh) {
    return [
      {
        id: 'onboarding-lesson-goal',
        title: '设定目标，让 AI 生成一条学习路径',
        summary: '从一句具体目标开始，确认学习契约后生成可执行的大纲和课程。',
        minutes: 5,
        keyPoints: ['目标越具体，课程越贴近需求', '先确认学习契约，再开始生成', '生成结果会自动保存到课程库'],
        paragraphs: [
          '在首页输入你想学的内容，例如“30 天内学会用 Rust 写命令行工具”，然后点击生成学习计划。',
          '系统会先给你一份学习契约：目标、交付物和验收标准。确认后才会开始写课程大纲和正文。',
        ],
        sections: [
          {
            heading: '先写一句具体的目标',
            paragraphs: [
              '不要只写“学编程”，试着写清楚你想做出什么。目标越具体，生成的课程越容易直接用在你的工作或项目里。',
            ],
            bullets: ['包含主题和使用场景', '写清你现在的水平', '如果有截止时间，一起写进目标'],
          },
          {
            heading: '确认学习契约',
            paragraphs: [
              '生成前会显示一份可编辑的契约。你可以在这一步修改最终成果、验收标准，甚至粘贴参考资料，让 AI 围绕资料来设计课程。',
            ],
            callout: {
              tone: 'tip',
              title: '先看契约，再点确认',
              body: '契约是这门课的方向盘；不满意就直接修改，比生成后再返工更省时间。',
            },
          },
        ],
        practiceTask: {
          title: '生成你的第一门课程',
          goal: '在首页写下一条具体目标，生成并打开课程。',
          steps: [
            '回到首页，输入一个你最近真的想学的主题',
            '点击「生成学习计划」，检查并确认学习契约',
            '等待大纲完成，然后点进第一节课',
          ],
          example: '目标示例：用 Python 自动化整理我每周的 Excel 报表。',
          successCriteria: ['课程出现在课程库中', '已经打开第一节课'],
        },
        practice: '在首页输入一条具体目标，确认契约并打开生成的第一门课程。',
        exercises: [
          {
            question: '生成课程前首先要确认什么？',
            options: ['学习契约', '课程颜色', '页脚版本号', '浏览器主题'],
            answerIndex: 0,
            explanation: '确认学习契约后，系统才知道要为你生成什么成果和验收标准。',
          },
        ],
      },
      {
        id: 'onboarding-lesson-read',
        title: '阅读、标注，并向 AI 追问',
        summary: '用工具条做高亮、标注和 AI 追问；用知识树把课程长成自己的理解。',
        minutes: 5,
        keyPoints: ['选中文字会出现工具条', '标注会显示为下划线角标，悬停可看备注', '知识树可以保存问题与 AI 回答'],
        paragraphs: [
          '选中正文中的文字，会出现工具条：你可以把它加入知识树、提问 AI、做记号笔高亮，或者添加标注。',
          '标注的备注会以角标形式显示在文字旁；鼠标移上去就能查看，按住气泡拖走再松手即可删除。',
        ],
        sections: [
          {
            heading: '把重点变成自己的笔记',
            paragraphs: [
              '不要只是从头读到尾。遇到关键定义时，选中它，用下划线标注并写一句自己的理解；之后复习会快很多。',
            ],
            bullets: ['工具条：选中文字后出现', '标注：带编号的下划线角标', '悬停角标查看备注，拖走气泡即可删除'],
          },
          {
            heading: '让知识树陪你分支',
            paragraphs: [
              '右侧知识树会记录你从原文摘录的节点，以及针对节点继续追问得到的回答。点击节点可以编辑、继续提问或展开链路。',
            ],
            callout: {
              tone: 'insight',
              title: '每个问题都值得留下',
              body: '下次再想到同一个问题时，你已经在知识树里存好了上下文。',
            },
          },
        ],
        practiceTask: {
          title: '留下一处标注和一条追问',
          goal: '在任意一节课里标注一句话，并向 AI 提一个具体问题。',
          steps: [
            '选中一句重要的话，点击工具条里的「标注」并写一条备注',
            '悬停角标确认备注可以查看',
            '选中另一个关键概念，点击「问 AI」或把它加入知识树',
          ],
          successCriteria: ['正文出现下划线角标', '知识树或对话中出现至少一个新节点'],
        },
        practice: '在一节课里完成一次文字标注，并向 AI 提一个与课程相关的问题。',
        exercises: [
          {
            question: '想要删除一条文字标注，应该怎么做？',
            options: ['重新生成整门课程', '按住标注气泡拖走，出现提示后松手', '刷新页面', '只能联系客服删除'],
            answerIndex: 1,
            explanation: '标注备注气泡支持拖拽删除：拖离超过阈值后松手，会播放泡泡破掉的动效并删除。',
          },
        ],
      },
      {
        id: 'onboarding-lesson-practice',
        title: '练习、反馈，安排自己的学习节奏',
        summary: '提交结构化练习获得反馈；用个人中心的强度滑块规划每天学什么。',
        minutes: 5,
        keyPoints: ['练习提交后显示对错、得分和点评', '课后习题答案会自动保存', '个人中心可调整每日学习强度', '日历和统计在进度页统一查看'],
        paragraphs: [
          '读完一节课后，在「Practice task」写下答案并点击检查。系统会显示正确/部分正确/还需改进、得分和建议。',
          '打开个人中心，可以设置每天学习的分钟数和每周学习天数；进度页会把所有记录和日历汇总在一起。',
        ],
        sections: [
          {
            heading: '练习是最好的复习',
            paragraphs: [
              '练习任务会包含目标、步骤、示例和完成标准。提交后先看反馈，再决定要不要重试。课后选择题的答案也会自动保存，下次打开不会丢。',
            ],
            bullets: ['练习任务：目标 + 步骤 + 示例 + 完成标准', '答完选择题后提交，反馈会保留', '课后习题可以生成更多题目'],
          },
          {
            heading: '把学习放进日历',
            paragraphs: [
              '在个人中心拖动学习强度滑块，系统会根据课程库里剩下的课时，计算每天要学多少内容以及预计完成时间。',
              '页面右上角的「进度」会记录你的累计时长、连续学习天数、每周节奏和月度日历。',
            ],
            callout: {
              tone: 'tip',
              title: '从今天开始',
              body: '先设一个 20 分钟的小目标，比一次安排三个小时更容易坚持。',
            },
          },
        ],
        practiceTask: {
          title: '安排你今天的 20 分钟',
          goal: '在个人中心设置学习强度，并从今日计划里打开一个学习单元。',
          steps: [
            '打开个人中心，把每日学习时间调整到你今天真正能完成的长度',
            '查看今日计划，点击其中一门课程',
            '完成一节课或一次练习，然后在进度页查看记录',
          ],
          successCriteria: ['已经保存学习计划设置', '今日计划中至少有一个学习单元'],
        },
        practice: '在个人中心调整每日学习强度，并按今日计划开始一个学习单元。',
        exercises: [
          {
            question: '想看本月学习日历和累计统计，应该去哪里？',
            options: ['页脚版本号', '进度页', '课程正文第一段', '浏览器设置'],
            answerIndex: 1,
            explanation: '首页只负责开始学习；统计和日历集中在个人中心与进度页。',
          },
        ],
      },
    ];
  }
  return [
    {
      id: 'onboarding-lesson-goal',
      title: 'Set a goal and generate a learning path',
      summary: 'Start from one concrete goal, confirm the learning contract, then generate an actionable outline and lessons.',
      minutes: 5,
      keyPoints: ['Specific goals produce better courses', 'Confirm the learning contract before generating', 'Generated courses are saved automatically'],
      paragraphs: [
        'On the home page, type what you want to learn, for example "Build a small Rust CLI in 30 days", and click Generate learning plan.',
        'Skilltrail first shows a learning contract: outcomes, deliverables and checks. After you confirm it, the outline and lesson bodies are written.',
      ],
      sections: [
        {
          heading: 'Write one specific goal',
          paragraphs: [
            'Instead of "learn programming", describe what you want to make. A concrete goal gives the model enough context to produce lessons you can use right away.',
          ],
          bullets: ['Name the topic and a real scenario', 'State your current level', 'Add a deadline if you have one'],
        },
        {
          heading: 'Review the learning contract',
          paragraphs: [
            'Before generation starts you can edit the outcome, criteria and reference materials. Ask for what you actually need at this step instead of fixing it later.',
          ],
          callout: {
            tone: 'tip',
            title: 'Contract first, generation second',
            body: 'The contract steers the whole course. Adjust it now and the lessons will follow.',
          },
        },
      ],
      practiceTask: {
        title: 'Generate your first course',
        goal: 'Write one concrete goal on the home page, generate a course and open it.',
        steps: [
          'Go to the home page and enter something you actually want to learn',
          'Click Generate learning plan and review the contract',
          'Open the first lesson when the outline appears',
        ],
        example: 'Example goal: Automate my weekly Excel reports with Python.',
        successCriteria: ['The course is in your library', 'You opened the first lesson'],
      },
      practice: 'Enter one concrete goal on the home page, confirm the contract and open the generated course.',
      exercises: [
        {
          question: 'What should you confirm before generating a course?',
          options: ['The learning contract', 'A color theme', 'The footer version', 'A browser extension'],
          answerIndex: 0,
          explanation: 'The learning contract defines the outcome and success criteria the course is built around.',
        },
      ],
    },
    {
      id: 'onboarding-lesson-read',
      title: 'Read, annotate and ask follow-up questions',
      summary: 'Use the selection toolbar for highlights, annotations and AI questions; grow your understanding in the knowledge tree.',
      minutes: 5,
      keyPoints: ['Selecting text opens the toolbar', 'Annotations appear as underlined notes with a hover badge', 'The knowledge tree saves questions and answers'],
      paragraphs: [
        'Select text in a lesson to open the toolbar. You can add it to the knowledge tree, ask AI, highlight it, or attach an annotation.',
        'Annotation notes appear as a superscript badge beside the text. Hover to read the note; hold the bubble, drag it away and release to delete it.',
      ],
      sections: [
        {
          heading: 'Turn highlights into notes',
          paragraphs: [
            'Do not just read from top to bottom. When a definition matters, annotate it with one sentence in your own words so revision is faster later.',
          ],
          bullets: ['Toolbar: appears after selecting text', 'Annotation: underlined text with a numbered badge', 'Hover the badge to read the note; drag the bubble away to delete'],
        },
        {
          heading: 'Branch with the knowledge tree',
          paragraphs: [
            'The canvas on the right records excerpts and AI answers as nodes. Click a node to edit it, ask a follow-up or expand its chain.',
          ],
          callout: {
            tone: 'insight',
            title: 'Keep the questions',
            body: 'Next time the same question comes up, the context is already waiting in your tree.',
          },
        },
      ],
      practiceTask: {
        title: 'Leave one annotation and one question',
        goal: 'Annotate a sentence in any lesson and ask AI one specific follow-up question.',
        steps: [
          'Select an important sentence, click Annotate and write a short note',
          'Hover the badge to confirm the note is readable',
          'Select another concept and ask AI or add it to the knowledge tree',
        ],
        successCriteria: ['An underlined annotation badge appears in the text', 'A new node appears in the tree or conversation'],
      },
      practice: 'Annotate one sentence in a lesson and ask AI one question about the course.',
      exercises: [
        {
          question: 'How do you delete a text annotation?',
          options: ['Regenerate the whole course', 'Hold the note bubble, drag it away above the threshold and release', 'Refresh the page', 'Contact support'],
          answerIndex: 1,
          explanation: 'Dragging the note bubble away past the threshold pops it with an animation and deletes the annotation.',
        },
      ],
    },
    {
      id: 'onboarding-lesson-practice',
      title: 'Practice, get feedback and set your rhythm',
      summary: 'Submit structured practice for feedback; use the intensity slider in your profile to plan what to study each day.',
      minutes: 5,
      keyPoints: ['Practice submissions show a verdict, score and short review', 'Exercise answers are saved automatically', 'Profile adjusts daily study intensity', 'Calendar and statistics live on the Progress page'],
      paragraphs: [
        'After reading a lesson, write your answer under Practice task and click Check my answer. You will see correct/partial/needs work, a score and suggestions.',
        'Open your profile to set daily minutes and study days per week. The Progress page keeps all records and the month calendar in one place.',
      ],
      sections: [
        {
          heading: 'Practice is how learning sticks',
          paragraphs: [
            'Each practice task includes a goal, steps, an example and success criteria. Read the feedback first, then decide whether to revise and submit again. Multiple-choice exercise answers are saved too.',
          ],
          bullets: ['Practice task: goal + steps + example + criteria', 'Submit multiple-choice answers and keep the result', 'Generate more exercises when a set is finished'],
        },
        {
          heading: 'Put learning on the calendar',
          paragraphs: [
            'Drag the intensity slider in your profile. Skilltrail uses the unfinished lessons in your library to calculate how much to study each day and when you will finish.',
            'The Progress page shows total time, streak, weekly rhythm and a month calendar.',
          ],
          callout: {
            tone: 'tip',
            title: 'Start small today',
            body: 'A 20-minute target you keep is more useful than a three-hour plan you abandon.',
          },
        },
      ],
      practiceTask: {
        title: 'Schedule 20 minutes for today',
        goal: 'Set your study intensity in Profile and open one unit from today’s plan.',
        steps: [
          'Open Profile and set a daily study time you can really finish today',
          'Look at Today’s plan and click one course',
          'Finish one lesson or practice submission, then check Progress',
        ],
        successCriteria: ['Your study plan setting is saved', 'Today’s plan contains at least one unit'],
      },
      practice: 'Adjust your daily study intensity in Profile and start one unit from today’s plan.',
      exercises: [
        {
          question: 'Where can you review your month calendar and statistics?',
          options: ['The footer version badge', 'The Progress page', 'The first paragraph of a lesson', 'Browser settings'],
          answerIndex: 1,
          explanation: 'The home page is for starting; calendar and statistics live on Profile and Progress.',
        },
      ],
    },
  ];
}

export function buildOnboardingCourse(language: UiLanguage, now = new Date().toISOString()): CourseItem {
  const zh = language === 'zh';
  return {
    id: ONBOARDING_COURSE_ID,
    type: 'course',
    topic: zh ? '如何高效使用 Skilltrail' : 'How to get the most from Skilltrail',
    title: zh ? '5 分钟入门：玩转 Skilltrail' : 'The 5-minute Skilltrail tour',
    description: zh
      ? '用三节短课走完完整学习闭环：生成课程、标注和追问、练习反馈与学习规划。'
      : 'Three short lessons that walk through the full loop: generate a course, annotate and ask AI, practice with feedback and plan your rhythm.',
    level: 'Beginner',
    estimatedMinutes: 15,
    tags: ['Onboarding', zh ? '入门' : 'Getting started'],
    packId: 'onboarding',
    category: 'General',
    language,
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    outcomeContract: buildContract(language, now),
    modules: [
      {
        id: 'onboarding-module-main',
        title: zh ? '开始使用 Skilltrail' : 'Getting started with Skilltrail',
        summary: zh ? '从设定目标到安排计划，完成第一次学习闭环。' : 'From setting a goal to planning your rhythm — complete your first loop.',
        lessons: buildLessons(language),
      },
    ],
    progress: { completedLessonIds: [] },
  };
}
