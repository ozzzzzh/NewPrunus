import { createServer } from 'node:http';
import {
  coursePayload,
  guidePayload,
  quizPayload,
  roadmapPayload,
} from '../server/test-fixtures.mjs';

const PORT = Number(process.env.MOCK_LLM_PORT) || 4999;
const HOST = process.env.MOCK_LLM_HOST || '127.0.0.1';

const PAYLOAD_BY_TYPE = {
  course: coursePayload,
  roadmap: roadmapPayload,
  guide: guidePayload,
  quiz: quizPayload,
};

function firstSentence(text) {
  return String(text ?? '').split(/[。！？.!?]/)[0]?.trim() || String(text ?? '').trim();
}

function outlinePayload(type) {
  const payload = PAYLOAD_BY_TYPE[type]();
  if (type === 'course') {
    return {
      ...payload,
      modules: payload.modules.map((module) => ({
        title: module.title,
        summary: module.summary,
        lessons: module.lessons.map((lesson) => ({
          title: lesson.title,
          summary: lesson.summary,
          minutes: lesson.minutes,
          keyPoints: [
            lesson.summary,
            ...(lesson.paragraphs ?? []).map(firstSentence),
          ].slice(0, 4),
        })),
      })),
    };
  }
  if (type === 'roadmap') {
    return {
      ...payload,
      stages: payload.stages.map((stage) => ({
        title: stage.title,
        summary: stage.summary,
        nodes: stage.nodes.map((node) => ({
          title: node.title,
          summary: node.summary,
          minutes: node.minutes,
          keyPoints: [
            node.summary,
            firstSentence(node.why),
            firstSentence(node.practice),
          ].filter(Boolean),
        })),
      })),
    };
  }
  if (type === 'guide') {
    return {
      ...payload,
      sections: payload.sections.map((section) => ({
        title: section.title,
        summary: section.summary,
        minutes: section.minutes,
        keyPoints: [section.summary, ...(section.bullets ?? []).slice(0, 2)],
      })),
    };
  }
  return payload;
}

function exercisePayload() {
  const questions = quizPayload().questions;
  return {
    exercises: questions.slice(0, 3).map((question) => ({
      question: question.question,
      options: question.options,
      answerIndex: question.answerIndex,
      explanation: question.explanation,
    })),
    followUpQuestions: [
      '为什么这条规则在真实代码里容易出错？',
      '能用一个最小的代码示例验证这个概念吗？',
      '这个知识点和下一课有什么联系？',
    ],
  };
}

function detailPayload(kind) {
  if (kind === 'lesson') {
    const lesson = coursePayload().modules[0].lessons[0];
    const midpoint = Math.max(1, Math.ceil(lesson.paragraphs.length / 2));
    return {
      practice: lesson.practice,
      sections: [
        {
          heading: 'How the mechanism works',
          paragraphs: lesson.paragraphs.slice(0, midpoint),
          bullets: lesson.paragraphs.slice(0, 2).map(firstSentence),
        },
        {
          heading: 'Where it applies',
          paragraphs: lesson.paragraphs.slice(midpoint),
        },
      ],
    };
  }
  if (kind === 'node') {
    const node = roadmapPayload().stages[0].nodes[0];
    return { why: node.why, practice: node.practice, resources: node.resources };
  }
  if (kind === 'guide-section') {
    const section = guidePayload().sections[0];
    return {
      paragraphs: section.paragraphs,
      bullets: section.bullets,
      callout: section.callout,
      code: section.code,
    };
  }
  const question = quizPayload().questions[0];
  return { ...question };
}

const server = createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/v1/chat/completions') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Not found. POST /v1/chat/completions.' } }));
    return;
  }

  let raw = '';
  try {
    for await (const chunk of req) raw += chunk;
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Could not read request body.' } }));
    return;
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Request body must be JSON.' } }));
    return;
  }

  const userText = Array.isArray(body.messages)
    ? body.messages
        .filter((message) => message?.role === 'user')
        .map((message) => String(message.content ?? ''))
        .join('\n')
    : '';

  const detailKind = userText.match(/Detail kind: (lesson|node|guide-section|quiz-question)/)?.[1];
  const type = ['course', 'roadmap', 'guide', 'quiz'].find((entry) =>
    userText.includes(`Requested output type: ${entry}`),
  ) ?? 'course';
  const isOutline = userText.includes('outline-only request');
  const isExerciseSet = userText.includes('Question-set requirements:');
  const isChat = Array.isArray(body.messages) && body.messages.some(
    (message) =>
      message?.role === 'system' &&
      String(message.content ?? '').includes('AI tutor embedded beside a course lesson'),
  );

  let content;
  if (isChat) {
    content =
      '这是 mock-tutor 的示例回答：先结合本课大纲复述关键概念，再用一个最小例子验证。配置真实模型后，这里会给出针对你问题的具体解释。';
  } else if (isExerciseSet) {
    content = JSON.stringify(exercisePayload());
  } else if (isOutline) {
    content = JSON.stringify(outlinePayload(type));
  } else {
    const payload = detailKind ? detailPayload(detailKind) : PAYLOAD_BY_TYPE[type]();
    content = JSON.stringify(payload);
  }

  const completion = {
    id: `chatcmpl-mock-${Date.now()}`,
    object: 'chat.completion',
    model: body.model ?? 'mock-tutor',
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content },
        finish_reason: 'stop',
      },
    ],
  };

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(completion));
  console.log(
    `[mock-llm] ${isChat ? 'chat' : isExerciseSet ? 'exercises' : isOutline ? `${type} outline` : detailKind ? `detail:${detailKind}` : `${type} full`} response for model ${body.model ?? 'unknown'}`,
  );
});

server.listen(PORT, HOST, () => {
  console.log(`Mock OpenAI-compatible LLM listening at http://${HOST}:${PORT}/v1`);
});

server.on('error', (error) => {
  console.error(`[mock-llm] ${error.message}`);
  process.exitCode = 1;
});
