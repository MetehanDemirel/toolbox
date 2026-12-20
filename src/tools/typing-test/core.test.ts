import { describe, expect, it } from 'vitest';
import { typingStats } from './core';

describe('typing-test', () => {
  it('computes wpm and accuracy', () => {
    const s = typingStats('hello world', 'hello wurld', 60000);
    expect(s.correctChars).toBe(10);
    expect(s.wpm).toBe(2);
    expect(s.accuracy).toBeCloseTo(10 / 11);
  });
});
