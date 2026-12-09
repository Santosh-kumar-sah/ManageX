export interface McqDraftQuestion {
  id?: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  points: number;
}

export const MCQ_CSV_TEMPLATE = 'question,option_a,option_b,option_c,option_d,correct_answer,points\n"What is 2 + 2?",3,4,5,6,B,1\n';

function parseRows(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (char === '"') {
      if (quoted && input[index + 1] === '"') { cell += '"'; index++; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(cell.trim()); cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[index + 1] === '\n') index++;
      row.push(cell.trim()); cell = '';
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else {
      cell += char;
    }
  }
  if (quoted) throw new Error('The question file has an unclosed quoted cell.');
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function parseMcqCsv(input: string): { questions: McqDraftQuestion[]; errors: string[] } {
  const rows = parseRows(input.replace(/^\uFEFF/, ''));
  const errors: string[] = [];
  if (!rows.length) return { questions: [], errors: ['No questions found.'] };
  const expected = ['question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct_answer', 'points'];
  const header = rows[0].map((value) => value.toLowerCase());
  if (expected.some((value, index) => header[index] !== value)) {
    return { questions: [], errors: [`Use these columns in order: ${expected.join(', ')}.`] };
  }
  if (rows.length > 201) errors.push('A test can contain at most 200 questions.');
  const questions: McqDraftQuestion[] = [];
  const seen = new Set<string>();
  for (const [index, row] of rows.slice(1, 201).entries()) {
    const [prompt, ...rest] = row;
    const options = rest.slice(0, 4);
    const answer = rest[4]?.toUpperCase();
    const points = Number(rest[5]);
    const number = index + 2;
    if (row.length !== 7 || !prompt || options.some((option) => !option)) {
      errors.push(`Row ${number}: add a question and all four options.`); continue;
    }
    if (prompt.length > 2000 || options.some((option) => option.length > 500)) {
      errors.push(`Row ${number}: question or option text is too long.`); continue;
    }
    if (!['A', 'B', 'C', 'D'].includes(answer)) {
      errors.push(`Row ${number}: correct_answer must be A, B, C or D.`); continue;
    }
    if (!Number.isInteger(points) || points < 1 || points > 100) {
      errors.push(`Row ${number}: points must be a whole number from 1 to 100.`); continue;
    }
    if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) {
      errors.push(`Row ${number}: answer options must be different.`); continue;
    }
    const key = prompt.toLowerCase();
    if (seen.has(key)) { errors.push(`Row ${number}: duplicate question.`); continue; }
    seen.add(key);
    questions.push({ prompt, options, correctIndex: answer.charCodeAt(0) - 65, points });
  }
  return { questions, errors };
}
