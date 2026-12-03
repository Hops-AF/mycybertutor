import answerKeys from './quiz-answer-data.mjs';

const headers = {'Cache-Control': 'private, no-store'};
const modeKind = {lesson: 'quiz', quiz: 'quiz', assessment: 'quiz', quick: 'practice', review: 'practice'};

export async function gradeQuizAnswer(request) {
  if (request.method !== 'POST') {
    return new Response(null, {status: 405, headers: {...headers, Allow: 'POST'}});
  }
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) {
    return new Response(null, {status: 415, headers});
  }

  let attempt;
  try {
    const body = await request.text();
    if (body.length > 512) return new Response(null, {status: 413, headers});
    attempt = JSON.parse(body);
  } catch {
    return new Response(null, {status: 400, headers});
  }
  const {id, mode, selected} = attempt ?? {};
  const entry = typeof id === 'string' && typeof mode === 'string'
    && Object.hasOwn(answerKeys, id) && Object.hasOwn(modeKind, mode)
    && answerKeys[id][modeKind[mode]];
  if (!entry || !Number.isInteger(selected) || selected < 0 || selected >= entry.count) {
    return new Response(null, {status: 400, headers});
  }
  return Response.json({answer: entry.answer, explanation: entry.explanation}, {headers});
}
