import { describe, expect, it } from 'vitest';
import { quizTvSizeClass } from './quiz';

describe('quizTvSizeClass', () => {
  it('shrinks very long family-style questions', () => {
    const question = {
      text: 'A'.repeat(100),
      options: [
        { text: 'One long option here' },
        { text: 'Another long option' },
        { text: 'Third' },
        { text: 'Fourth' },
      ],
    };
    expect(quizTvSizeClass(question)).toBe(' quiz-xlong');
  });

  it('marks typical long Christmas questions as long', () => {
    const question = {
      text: 'NORAD’s Santa tracker began when a store ad’s phone number rang a military command centre. Which store?',
      options: [
        { text: 'Macy’s' },
        { text: 'Sears' },
        { text: 'Gimbels' },
        { text: 'Montgomery Ward' },
      ],
    };
    expect(quizTvSizeClass(question)).toBe(' quiz-xlong');
  });

  it('leaves short questions at the default scale', () => {
    const question = {
      text: 'In Japan, which fast-food chain is a Christmas tradition?',
      options: [
        { text: 'KFC' },
        { text: 'McDonald’s' },
        { text: 'Subway' },
        { text: 'Domino’s' },
      ],
    };
    expect(quizTvSizeClass(question)).toBe('');
  });
});