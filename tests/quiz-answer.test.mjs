import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeQuizAnswer} from '../quiz-answer.mjs';

const url = 'https://mycybertutor.com/api/quiz-answer';
const post = value => gradeQuizAnswer(new Request(url, {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify(value)
}));

test('quiz grading only discloses one answer after a valid submission', async () => {
  for (const method of ['GET', 'HEAD']) {
    const response = await gradeQuizAnswer(new Request(url, {method}));
    assert.equal(response.status, 405);
    assert.equal(await response.text(), '');
  }
  for (const data of [{}, {id:'essentials-1', mode:'quiz'}, {id:'essentials-1', mode:'review', selected:null},
    {id:'essentials-1', mode:'lesson', selected:4}, {id:'essentials-1', mode:'assessment', selected:null}, {id:'__proto__', mode:'quiz', selected:0}]) {
    const response = await post(data);
    assert.equal(response.status, 400);
    assert.equal(await response.text(), '');
  }
  for (const [mode, selected] of [['lesson', 1], ['quick', 0], ['review', 2], ['assessment', 3]]) {
    const response = await post({id:'essentials-1', mode, selected});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(response.headers.has('Access-Control-Allow-Origin'), false);
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ['answer', 'explanation']);
    assert.ok(Number.isInteger(body.answer) && body.explanation);
  }
});
