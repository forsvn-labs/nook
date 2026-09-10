import { expect, test } from 'bun:test';
import { mutationErrorMessage } from '../lib/mutation-error';

test('mutation errors turn internal limit codes into plain language', () => {
  expect(mutationErrorMessage(new Error('NoteLimitReached')))
    .toBe('This board has reached its current card limit.');
  expect(mutationErrorMessage(new Error('BoardLimitReached')))
    .toBe("You've reached the current board limit.");
});

test('mutation errors do not expose unknown backend messages', () => {
  expect(mutationErrorMessage(new Error('INTERNAL_SERVER_ERROR token=secret'), 'Try once more.'))
    .toBe('Try once more.');
});
