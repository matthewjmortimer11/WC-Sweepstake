import { describe, expect, it } from 'vitest';
import { familyExample, parseFamilyQuiz } from './family-quiz';

describe('parseFamilyQuiz', () => {
  it('parses the example, including true/false and reveal lines', () => {
    const { questions, errors } = parseFamilyQuiz(familyExample);
    expect(errors).toEqual([]);
    expect(questions).toHaveLength(3);
    expect(questions[0].correct).toBe('b');
    expect(questions[0].options.map(option => option.text)).toEqual(['Dad', 'Mum', 'Gran', 'Uncle Pete']);
    expect(questions[0].payoff).toContain('Mum');
    expect(questions[2].options).toHaveLength(2);
    expect(questions[2].correct).toBe('a');
  });

  it('skips blanks and comments, and reports line numbers for bad lines', () => {
    const { questions, errors } = parseFamilyQuiz('# Round one\n\nBad one | only | answer\nGood? | *Yes | No');
    expect(questions).toHaveLength(1);
    expect(errors).toEqual(['Line 3: mark exactly one right answer with *.']);
  });

  it('rejects duplicate answers and too many options', () => {
    expect(parseFamilyQuiz('Who? | *a | A').errors[0]).toContain('same');
    expect(parseFamilyQuiz('Who? | *a | b | c | d | e').errors[0]).toContain('2 to 4');
  });

  it('never turns the reveal line into an answer', () => {
    const trailing = parseFamilyQuiz('Who burnt it? | Dad | *Mum | = Mum confessed |');
    expect(trailing.errors).toEqual([]);
    expect(trailing.questions[0].options.map(option => option.text)).toEqual(['Dad', 'Mum']);
    expect(trailing.questions[0].payoff).toBe('Mum confessed');
    expect(parseFamilyQuiz('Who? | = early | *Mum | Dad').errors[0]).toContain('reveal line last');
  });

  it('caps the number of questions', () => {
    const many = Array.from({ length: 31 }, (_, i) => `Question ${i}? | *Yes | No`).join('\n');
    const result = parseFamilyQuiz(many);
    expect(result.questions).toHaveLength(30);
    expect(result.errors[0]).toContain('at most 30');
  });
});
