import { describe, expect, it } from 'vitest';
import { toChars } from '../core/normalize';
import { renderCode, renderWords } from './renderTarget';

const charCount = (html: string) => (html.match(/class="char/g) ?? []).length;

describe('renderTarget', () => {
  it('gives every target char exactly one char element so indexes line up', () => {
    const words = toChars('hi there');
    const code = toChars('a <b>\n  c');
    expect(charCount(renderWords(words))).toBe(words.length);
    expect(charCount(renderCode(code))).toBe(code.length);
  });
  it('escapes html in code snippets', () => {
    expect(renderCode(toChars('<b>'))).not.toContain('<b>');
  });
});
