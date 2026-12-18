import type { PackStage, TopicPack } from '../types';

type Archetype = 'general' | 'language' | 'creative' | 'business';

const LANGUAGE_HINTS = [
  'spanish',
  'french',
  'german',
  'italian',
  'portuguese',
  'japanese',
  'korean',
  'mandarin',
  'chinese',
  'english',
  'arabic',
  'russian',
  'dutch',
  'swedish',
  'fluency',
  'grammar',
  'vocabulary',
  '英语',
  '日语',
  '韩语',
  '法语',
  '德语',
  '西班牙语',
  '口语',
  '语法',
  '词汇',
  '外语',
];

const CREATIVE_HINTS = [
  'draw',
  'drawing',
  'paint',
  'painting',
  'illustration',
  'design',
  'photoshop',
  'figma',
  'blender',
  'animation',
  'photography',
  'photo',
  'video editing',
  'filmmaking',
  'music',
  'guitar',
  'piano',
  'singing',
  'dance',
  'writing',
  'calligraphy',
  'sculpt',
  'ceramics',
  'craft',
  '绘画',
  '画画',
  '设计',
  '摄影',
  '剪辑',
  '写作',
  '吉他',
  '钢琴',
  '音乐',
  '书法',
];

const BUSINESS_HINTS = [
  'marketing',
  'digital marketing',
  'sales',
  'finance',
  'investing',
  'accounting',
  'product management',
  'project management',
  'leadership',
  'management',
  'startup',
  'entrepreneur',
  'business',
  'public speaking',
  'negotiation',
  'excel',
  'ecommerce',
  'e-commerce',
  'branding',
  '营销',
  '销售',
  '金融',
  '投资',
  '产品经理',
  '项目管理',
  '领导力',
  '创业',
  '商业',
  '演讲',
  '谈判',
  '电商',
];

export function pickArchetype(topic: string): Archetype {
  const lower = topic.toLowerCase();
  if (LANGUAGE_HINTS.some((hint) => lower.includes(hint))) return 'language';
  if (CREATIVE_HINTS.some((hint) => lower.includes(hint))) return 'creative';
  if (BUSINESS_HINTS.some((hint) => lower.includes(hint))) return 'business';
  return 'general';
}

function stagesFor(archetype: Archetype, topic: string): PackStage[] {
  const t = topic;

  if (archetype === 'language') {
    return [
      {
        title: 'Sounds, script & first phrases',
        summary: `Train your ear and mouth early, and build a small set of phrases you can use in ${t} from day one.`,
        concepts: [
          {
            title: 'Hear the rhythm',
            summary: `Learn the sounds and stress patterns that make ${t} feel less foreign before you study grammar rules.`,
            practice: `Spend ten minutes shadowing a slow native recording of ${t}, copying rhythm before individual sounds.`,
          },
          {
            title: 'High-frequency phrases',
            summary:
              'Learn whole chunks for greetings, asking for help, ordering and clarifying so you can communicate before you are fluent.',
            practice: 'Pick 20 phrases you will actually use this week and record yourself saying each one from memory.',
          },
          {
            title: 'A daily input habit',
            summary:
              'Short, repeated listening builds recognition faster than occasional long study sessions.',
            practice: 'Choose one five-minute podcast or video in the language and listen to it on three separate days.',
          },
        ],
      },
      {
        title: 'Core grammar & vocabulary',
        summary:
          'Learn the most useful sentence patterns and grow vocabulary in context rather than isolated word lists.',
        concepts: [
          {
            title: 'Sentence patterns first',
            summary:
              'Master a handful of high-frequency sentence frames you can reuse with new words immediately.',
            practice: 'Write ten sentences about your day using the same three sentence patterns.',
          },
          {
            title: 'Vocabulary in context',
            summary:
              'Attach new words to a sentence, an image or a personal memory so they are easier to recall and use.',
            practice: 'Create 15 flashcards with a full example sentence on the back, not just a translation.',
          },
          {
            title: 'Speak before you feel ready',
            summary:
              'Early output exposes gaps and builds confidence; mistakes are data for your next practice session.',
            practice: 'Record a one-minute voice note describing your week, then re-record it after noting two fixes.',
          },
        ],
      },
      {
        title: 'Use it in real life',
        summary: 'Move from exercises to real conversations, real input and real reasons to use the language.',
        concepts: [
          {
            title: 'Listen and shadow',
            summary:
              'Copy the melody and pacing of natural speech to connect what you hear with what you can say.',
            practice: 'Shadow a 30-second clip five times, then record your final version next to the original.',
          },
          {
            title: 'Read something you enjoy',
            summary:
              'Choose material slightly above your level and read for meaning, not for every unknown word.',
            practice: 'Read one short article or chapter, mark only words that block the main idea and review those.',
          },
          {
            title: 'Have real conversations',
            summary:
              'Regular low-pressure conversation turns knowledge into usable fluency faster than perfect grammar drills.',
            practice: 'Book or arrange two 20-minute conversations with a partner or tutor this week.',
          },
        ],
      },
      {
        title: 'Fluency & maintenance',
        summary: 'Keep improving after the beginner phase with feedback, immersion and a sustainable rhythm.',
        concepts: [
          {
            title: 'Get corrective feedback',
            summary:
              'Ask a tutor or exchange partner to correct patterns, not every tiny slip, so you can focus on what matters.',
            practice: 'Ask for feedback on one recurring error and write five correct example sentences using the fix.',
          },
          {
            title: 'Think in the language',
            summary:
              'Narrate small moments internally and label objects around you to reduce translation overhead.',
            practice: 'Narrate your morning routine silently for one minute, then note three words you wanted but did not know.',
          },
          {
            title: 'Set a long-term rhythm',
            summary:
              'Plan for months, not weeks: mix input, output, vocabulary review and real-life use in a weekly routine.',
            practice: `Write a four-week ${t} routine with daily 15-minute blocks and one weekly conversation.`,
          },
        ],
      },
    ];
  }

  if (archetype === 'creative') {
    return [
      {
        title: 'See like a maker',
        summary: `Learn the visual or craft fundamentals behind ${t} and start a practice habit you can sustain.`,
        concepts: [
          {
            title: 'Learn the fundamentals',
            summary:
              'Study the basic elements of your craft — composition, rhythm, structure or technique — before chasing style.',
            practice: `Find one beginner resource for ${t} and complete its first exercise without skipping the basics.`,
          },
          {
            title: 'Study work you love',
            summary:
              'Reverse-engineer what makes strong work effective by noticing specific choices instead of just admiring the result.',
            practice: 'Choose one piece you admire and write five concrete decisions its creator made.',
          },
          {
            title: 'A small daily practice',
            summary:
              'Short, frequent making builds skill faster than waiting for a free weekend and a perfect idea.',
            practice: 'Schedule five 20-minute practice sessions this week and do something visible in each one.',
          },
        ],
      },
      {
        title: 'Copy, then diverge',
        summary: 'Build technique through deliberate studies, then start making choices of your own.',
        concepts: [
          {
            title: 'Recreate a small study',
            summary:
              'Copying a small piece for practice reveals techniques that are invisible when you only consume finished work.',
            practice: 'Recreate one small piece step by step and note the three hardest decisions.',
          },
          {
            title: 'One technique at a time',
            summary:
              'Isolate a single skill in each session so feedback is specific and progress is easy to see.',
            practice: 'Do three 15-minute drills on one technique, changing one variable each time.',
          },
          {
            title: 'Ask for specific feedback',
            summary:
              'Share work-in-progress with a clear question to get useful notes instead of vague praise.',
            practice: 'Post one exercise with the question “Is the balance clear here?” and apply one note you receive.',
          },
        ],
      },
      {
        title: 'Make your first real piece',
        summary: 'Take a small brief from idea to finished piece and learn from the gaps between vision and result.',
        concepts: [
          {
            title: 'Scope a tiny brief',
            summary:
              'A tight brief with a clear audience and constraint makes finishing easier and the result more coherent.',
            practice: `Write a one-sentence brief for a ${t} piece: audience, purpose and one constraint.`,
          },
          {
            title: 'Finish before polishing',
            summary:
              'Get a complete rough version first; polishing a finished piece is far more productive than perfecting fragments.',
            practice: 'Set a timer and produce a complete rough version in one sitting, then list what to improve.',
          },
          {
            title: 'Share and collect notes',
            summary:
              'Publishing or showing work exposes what reads clearly to others and what only makes sense in your head.',
            practice: 'Share the piece with two people, ask one question and write down the pattern in their feedback.',
          },
        ],
      },
      {
        title: 'Develop your voice',
        summary: 'Build a body of work, study the craft deeply and choose projects that stretch you.',
        concepts: [
          {
            title: 'Build a body of work',
            summary:
              'A visible collection of finished pieces shows your range and gives you material to learn from.',
            practice: 'Collect your best five pieces in one place with a short note on what each one taught you.',
          },
          {
            title: 'Study the craft deeply',
            summary:
              'Move beyond beginner tutorials into history, theory and the work of practitioners you admire.',
            practice: 'Read one long interview or essay by a practitioner and test one idea in your next piece.',
          },
          {
            title: 'Plan your next challenge',
            summary:
              'Choose a project just beyond your current ability and define what “done” means before you start.',
            practice: 'Write a brief for a piece that scares you slightly, with a deadline and an audience.',
          },
        ],
      },
    ];
  }

  if (archetype === 'business') {
    return [
      {
        title: 'Understand the landscape',
        summary: `Start with the customer, the value exchange and the numbers that tell you whether ${t} is working.`,
        concepts: [
          {
            title: 'Customers & the problem',
            summary:
              'Describe who you serve, what they are trying to do and what they use today instead of your solution.',
            practice: 'Write a one-page customer profile with three pains, three desired outcomes and current alternatives.',
          },
          {
            title: 'Core metrics & economics',
            summary:
              'Understand the few numbers that describe the business model and how your work moves them.',
            practice: 'Define one primary metric and two guardrail metrics for a project in this area.',
          },
          {
            title: 'Find a real problem',
            summary:
              'Look for evidence of demand in behavior, not just opinions, before committing to a solution.',
            practice: 'Interview three people in the target audience and write down what they already spend time or money on.',
          },
        ],
      },
      {
        title: 'Core skills & tools',
        summary: 'Learn the frameworks and instruments practitioners use, then apply them to a real example.',
        concepts: [
          {
            title: 'Learn one proven framework',
            summary:
              'Start with one widely used framework for planning or analysis so you can reason without reinventing it.',
            practice: 'Apply one framework to a real or hypothetical scenario and write its output on one page.',
          },
          {
            title: 'Analyze a real example',
            summary:
              'Study a company or campaign in the field and trace the decisions, constraints and results.',
            practice: 'Write a one-page teardown of a real example: goal, choices, evidence and what you would test.',
          },
          {
            title: 'Practice with a small case',
            summary:
              'Use a short case exercise to move from knowing vocabulary to making and defending decisions.',
            practice: 'Set a 45-minute timer, solve a small case and list the assumptions you had to make.',
          },
        ],
      },
      {
        title: 'Run a small experiment',
        summary: 'Turn an idea into a testable hypothesis and learn from real behavior as cheaply as possible.',
        concepts: [
          {
            title: 'Write a testable hypothesis',
            summary:
              'State what you believe, for whom, what you will change and which signal would prove you wrong.',
            practice: 'Write one hypothesis in the form “We believe X for Y will produce Z, measured by Q.”',
          },
          {
            title: 'Launch the smallest useful test',
            summary:
              'Choose the lightest experiment that can produce decision-changing evidence within a defined window.',
            practice: 'Design a one-week test with a small audience, one metric and a clear decision rule.',
          },
          {
            title: 'Measure and decide',
            summary:
              'Decide in advance what result means continue, change or stop so the data cannot be rationalized later.',
            practice: 'Create a one-page scorecard for your experiment with baseline, target and next-step thresholds.',
          },
        ],
      },
      {
        title: 'Scale what works',
        summary: 'Turn a validated experiment into a repeatable playbook and keep improving it with evidence.',
        concepts: [
          {
            title: 'Document the playbook',
            summary:
              'Write down the steps, checklists and decision rules that make a good result repeatable by someone else.',
            practice: 'Create a one-page checklist someone else could follow to repeat your experiment.',
          },
          {
            title: 'Build a feedback loop',
            summary:
              'Collect customer and team feedback on a regular cadence and route it into a small set of improvements.',
            practice: 'Set a weekly 20-minute review with three questions: what moved, what surprised us, what changes next.',
          },
          {
            title: 'Set the next growth goal',
            summary:
              'Choose one constraint to remove next and define the metric that shows progress against it.',
            practice: 'Write one goal for the next 30 days with a baseline, a target and a leading indicator.',
          },
        ],
      },
    ];
  }

  return [
    {
      title: 'See the whole map',
      summary: `Define what ${t} covers and what a realistic first milestone looks like before diving into details.`,
      concepts: [
        {
          title: 'Define the territory',
          summary: `Map what ${t} covers, where it is used and which parts excite you enough to keep going.`,
          practice: `Write a one-page map of ${t}: three subfields, three real-world uses and one outcome you want.`,
        },
        {
          title: 'Learn the core vocabulary',
          summary:
            'Build a glossary of the terms you keep meeting so explanations stop feeling opaque.',
          practice: 'Collect 15 key terms, define each in one sentence and explain five of them out loud without notes.',
        },
        {
          title: 'Choose a first milestone',
          summary:
            'Pick a small, visible outcome that tells you whether you are making progress.',
          practice: 'Write one milestone you could reach in two weeks and the evidence that would prove you reached it.',
        },
      ],
    },
    {
      title: 'Core concepts in practice',
      summary: 'Learn the essential ideas by using them immediately, not by collecting more theory.',
      concepts: [
        {
          title: 'Study the smallest useful unit',
          summary:
            'Break the subject into units small enough to practice in one sitting and understand in your own words.',
          practice: 'Take the first unit of your main resource, study it for 25 minutes and summarize it in five bullets.',
        },
        {
          title: 'Practice deliberately',
          summary:
            'Work at the edge of your ability on one specific sub-skill, with immediate feedback after each attempt.',
          practice: `Do three short exercises in ${t}, and after each one write what was hard and what you will change next.`,
        },
        {
          title: 'Learn from worked examples',
          summary:
            'Study a complete example from someone experienced and explain why each step was chosen.',
          practice: 'Pick one worked example, cover the solution and reproduce it, then compare your reasoning at each step.',
        },
      ],
    },
    {
      title: 'Build something real',
      summary: 'Turn concepts into a finished artifact that forces you to make decisions and handle messy reality.',
      concepts: [
        {
          title: 'Scope a tiny project',
          summary:
            'Choose a project small enough to finish but real enough to require the core ideas together.',
          practice: 'Write a one-sentence project goal, three must-have features and one thing you are deliberately leaving out.',
        },
        {
          title: 'Ship a rough first version',
          summary:
            'Aim for complete and imperfect: finishing exposes gaps that planning alone cannot reveal.',
          practice: 'Timebox a rough version to two sessions and write a short list of what is still missing.',
        },
        {
          title: 'Get feedback and iterate',
          summary:
            'Show the result to someone who represents the audience, ask a focused question and apply one improvement.',
          practice: 'Ask two people one specific question about your project and make one change based on their answers.',
        },
      ],
    },
    {
      title: 'Go deeper & keep going',
      summary: 'Build independence by reading primary sources, learning from others and choosing your next challenge.',
      concepts: [
        {
          title: 'Read primary sources',
          summary:
            'Move from beginner summaries to documentation, original explanations and reference material as your questions get sharper.',
          practice: `Find two authoritative sources on ${t}, read one section of each and note where they disagree or add detail.`,
        },
        {
          title: 'Join a community of practice',
          summary:
            'Explaining your work and asking precise questions accelerates learning and keeps motivation steady.',
          practice: 'Share one thing you made or learned in a relevant community and ask for one piece of feedback.',
        },
        {
          title: 'Design your next milestone',
          summary:
            'Use what you now know to choose a harder project that targets a specific weakness.',
          practice: 'Write your next two-week milestone and name the skill you most want to strengthen while reaching it.',
        },
      ],
    },
  ];
}

export function buildFallbackPack(topic: string): TopicPack {
  const archetype = pickArchetype(topic);
  const stages = stagesFor(archetype, topic);
  const firstStage = stages[0].title;
  const secondStage = stages[1].title;
  const thirdStage = stages[2].title;
  const fourthStage = stages[3].title;

  return {
    id: 'fallback',
    title: topic,
    subtitle: `A practical learning path built around ${topic}.`,
    description: `A clear, practice-first path for ${topic}: understand the landscape, build core skills, make something real and keep improving.`,
    keywords: [],
    category: 'General',
    level: 'Beginner',
    tags: ['Learning plan', 'Deliberate practice', 'Project-based'],
    stages,
    resources: [],
    quiz: [
      {
        question: `You are new to ${topic}. Which first move gives you the clearest picture of the subject?`,
        options: [
          'Memorize every advanced term before doing anything',
          'Map the main areas and pick one realistic two-week outcome',
          'Start with the hardest project you can find',
          'Collect as many tutorials as possible without watching them',
        ],
        answer: 1,
        explanation:
          'A map plus a concrete first milestone gives you direction without pretending you already know the details. It also makes it obvious what to learn next.',
      },
      {
        question: `Which stage should come first in a sound learning plan for ${topic}?`,
        options: [thirdStage, firstStage, fourthStage, secondStage],
        answer: 1,
        explanation: `“${firstStage}” comes first because it gives you the vocabulary, scope and milestone that make later practice meaningful.`,
      },
      {
        question: `Which activity is most likely to make ${topic} stick?`,
        options: [
          'Rewatching the same video at a faster speed',
          'Copying finished examples without changing anything',
          'Explaining an idea in your own words and applying it to a small task',
          'Reading only summaries and never testing yourself',
        ],
        answer: 2,
        explanation:
          'Retrieval and application are active learning: you have to reconstruct the idea and use it. Passive review feels easy but builds weaker memory and transfer.',
      },
      {
        question:
          'You finish a small task and get feedback that one part is weak. What should you do next?',
        options: [
          'Start a completely different subject',
          'Change one thing, try again and compare the result',
          'Ignore the feedback and move on to the next topic',
          'Wait until you feel fully ready before trying again',
        ],
        answer: 1,
        explanation:
          'Feedback is most useful when it becomes a small, immediate experiment. Changing one variable lets you see whether your adjustment actually helped.',
      },
      {
        question: `What is the best sign that you are ready for the next stage of ${topic}?`,
        options: [
          'You have watched every video in a long course',
          'You have saved more bookmarks than anyone else',
          'You can complete a small task independently and explain your choices',
          'You have memorized one definition perfectly',
        ],
        answer: 2,
        explanation:
          'Independent performance plus explanation is evidence of understanding. Consumption metrics like videos watched or bookmarks saved say little about what you can do.',
      },
    ],
  };
}
