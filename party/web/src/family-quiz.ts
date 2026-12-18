/** Parse family quiz questions typed or pasted by the host.
 *
 * One question per line. Items are separated by `|`:
 *   Who burnt the turkey in 2012? | Dad | *Mum | Gran | Uncle Pete | = Mum, and we still bring it up
 * `*` marks the right answer. 2–4 options. An optional last item starting with `=` is the reveal line.
 */
export type FamilyQuestion = {
  text: string;
  options: { id: 'a' | 'b' | 'c' | 'd'; text: string }[];
  correct: 'a' | 'b' | 'c' | 'd';
  payoff: string;
};

export type FamilyParse = { questions: FamilyQuestion[]; errors: string[] };

const ids = ['a', 'b', 'c', 'd'] as const;
export const maxFamilyQuestions = 30;

export function parseFamilyQuiz(source: string): FamilyParse {
  const questions: FamilyQuestion[] = [];
  const errors: string[] = [];
  source.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const label = `Line ${index + 1}`;
    const parts = line.split('|').map(part => part.trim());
    const text = parts.shift() ?? '';
    const options = parts.filter(Boolean);
    let payoff = '';
    if (options.length && options[options.length - 1].startsWith('=')) payoff = (options.pop() as string).slice(1).trim();
    if (options.some(option => option.startsWith('='))) {
      errors.push(`${label}: put the = reveal line last, and only once.`);
      return;
    }
    if (text.length < 3) { errors.push(`${label}: the question is too short.`); return; }
    if (text.length > 220) { errors.push(`${label}: keep the question under 220 characters.`); return; }
    if (options.length < 2 || options.length > 4) { errors.push(`${label}: give 2 to 4 answers.`); return; }
    const marked = options.filter(option => option.startsWith('*'));
    if (marked.length !== 1) { errors.push(`${label}: mark exactly one right answer with *.`); return; }
    const cleaned = options.map(option => option.replace(/^\*\s*/, '').trim());
    if (cleaned.some(option => !option || option.length > 90)) {
      errors.push(`${label}: answers must be 1 to 90 characters.`);
      return;
    }
    if (new Set(cleaned.map(option => option.toLowerCase())).size !== cleaned.length) {
      errors.push(`${label}: two answers are the same.`);
      return;
    }
    if (payoff.length > 220) { errors.push(`${label}: keep the reveal line under 220 characters.`); return; }
    questions.push({
      text,
      options: cleaned.map((option, position) => ({ id: ids[position], text: option })),
      correct: ids[options.findIndex(option => option.startsWith('*'))],
      payoff,
    });
  });
  if (questions.length > maxFamilyQuestions) {
    errors.push(`Use at most ${maxFamilyQuestions} questions (you have ${questions.length}).`);
  }
  return { questions: questions.slice(0, maxFamilyQuestions), errors };
}

export const familyExample = `Who burnt the turkey in 2012? | Dad | *Mum | Gran | Uncle Pete | = Mum — and we still bring it up
Which year did we all get snowed in? | 2009 | *2010 | 2013 | 2017
True or false: Gran has never lost at cards | *True | False | = Not once. Allegedly.`;
