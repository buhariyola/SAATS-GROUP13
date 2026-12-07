import { describe, it, expect } from 'vitest';
import { letterFor } from '../src/routes/academic';

describe('grade bands', () => {
  it.each([
    [100, 'A', 5], [70, 'A', 5], [69.9, 'B', 4], [60, 'B', 4],
    [59.9, 'C', 3], [50, 'C', 3], [49.9, 'D', 2], [45, 'D', 2],
    [44.9, 'E', 1], [40, 'E', 1], [39.9, 'F', 0], [0, 'F', 0],
  ])('%p maps to %s with %p points', (total, letter, points) => {
    expect(letterFor(total)).toEqual({ letter, points });
  });
});
