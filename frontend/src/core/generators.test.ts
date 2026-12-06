import { describe, expect, it } from 'vitest';
import { codeSnippets } from '../data/codeSnippets';
import { generateCodeSnippet, generateDefinition, generateWords, pick } from './generators';

describe('generators', () => {
  it('makes the requested number of words', () => {
    expect(generateWords(10, () => 0).split(' ')).toHaveLength(10);
  });
  it('filters code by language', () => {
    const snippet = generateCodeSnippet('python', () => 0.99);
    const python = codeSnippets.filter((s) => s.language === 'python').map((s) => s.code);
    expect(python).toContain(snippet);
  });
  it('returns a term with its definition', () => {
    const d = generateDefinition(() => 0);
    expect(d.term.length).toBeGreaterThan(0);
    expect(d.definition.length).toBeGreaterThan(0);
  });
  it('refuses an empty list instead of returning undefined', () => {
    expect(() => pick([], () => 0)).toThrow();
  });
});
