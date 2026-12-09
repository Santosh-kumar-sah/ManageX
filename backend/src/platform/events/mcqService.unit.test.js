import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gradeMcqAnswers, questionForParticipant } from './mcqService.js';

describe('MCQ grading and participant serialization', () => {
  const questions = [
    { id: 'a', position: 1, prompt: 'First?', options: ['A', 'B'], correct_index: 1, points: 2 },
    { id: 'b', position: 2, prompt: 'Second?', options: ['X', 'Y'], correct_index: 0, points: 3 },
  ];

  it('grades correct, incorrect and unanswered questions on the server', () => {
    assert.deepEqual(gradeMcqAnswers(questions, { a: 1, b: 1 }), { score: 2, maxScore: 5 });
    assert.deepEqual(gradeMcqAnswers(questions, {}), { score: 0, maxScore: 5 });
    assert.deepEqual(gradeMcqAnswers(questions, { a: 1, b: 0 }), { score: 5, maxScore: 5 });
  });

  it('never serializes the correct answer to participants', () => {
    assert.deepEqual(questionForParticipant(questions[0]), {
      id: 'a', position: 1, prompt: 'First?', options: ['A', 'B'], points: 2,
    });
    assert.equal(JSON.stringify(questionForParticipant(questions[0])).includes('correct_index'), false);
  });
});
