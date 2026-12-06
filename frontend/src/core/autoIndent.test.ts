import { describe, expect, it } from 'vitest';
import { getEnterInsertLength, getTabInsertLength } from './autoIndent';
import { toChars } from './normalize';

const code = toChars('if (x) {\n    y();\n}');

describe('auto indent', () => {
  it('enter grabs the newline plus the next lines indentation', () => {
    expect(getEnterInsertLength(code, 8)).toBe(5);
  });
  it('enter does nothing when the next char isnt a newline', () => {
    expect(getEnterInsertLength(code, 0)).toBe(0);
  });
  it('tab consumes the spaces that come next', () => {
    expect(getTabInsertLength(code, 9)).toBe(4);
    expect(getTabInsertLength(code, 0)).toBe(0);
  });
  it('handles the end of the snippet', () => {
    expect(getEnterInsertLength(code, code.length)).toBe(0);
    expect(getTabInsertLength(code, code.length)).toBe(0);
  });
});
