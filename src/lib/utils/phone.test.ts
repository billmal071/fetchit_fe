import { toApiPhone } from './phone';

describe('toApiPhone', () => {
  it.each([
    ['', undefined],
    ['   ', undefined],
    ['08012345678', '+2348012345678'],
    ['0801 234 5678', '+2348012345678'],
    ['234-801-234-5678', '+2348012345678'],
    ['+2348012345678', '+2348012345678'],
    ['+14155552671', '+14155552671'],
    ['0044 20 7946 0958', '+442079460958'],
  ])('%j -> %j', (input, expected) => {
    expect(toApiPhone(input)).toBe(expected);
  });

  it.each(['abc', '+0123456', '0801234567890123456', '1', '0', '01', '0801234567'])('rejects %j', (input) => {
    expect(toApiPhone(input)).toBeNull();
  });
});
