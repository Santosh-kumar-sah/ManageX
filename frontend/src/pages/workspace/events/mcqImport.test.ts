import { describe, expect, it } from 'vitest';
import { MCQ_CSV_TEMPLATE, parseMcqCsv } from './mcqImport';

describe('MCQ bulk import', () => {
  it('reads the downloadable template including answer key and points', () => {
    expect(parseMcqCsv(MCQ_CSV_TEMPLATE)).toEqual({
      questions: [{ prompt: 'What is 2 + 2?', options: ['3', '4', '5', '6'], correctIndex: 1, points: 1 }],
      errors: [],
    });
  });

  it('handles quoted commas and reports invalid or duplicate rows before saving', () => {
    const csv = 'question,option_a,option_b,option_c,option_d,correct_answer,points\n"What, exactly?",A,B,C,D,B,2\n"What, exactly?",A,B,C,D,B,2\nOther,A,B,C,D,Z,1\n';
    const result = parseMcqCsv(csv);
    expect(result.questions).toHaveLength(1);
    expect(result.errors).toEqual(expect.arrayContaining([expect.stringContaining('duplicate'), expect.stringContaining('correct_answer')]));
  });
});
