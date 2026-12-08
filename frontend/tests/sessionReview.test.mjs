import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSession, getSession, isQuizCompleted, markQuestionForReview, moveToNextQuestion
} from '../src/utils/sessionStorage.js';

const useSession = (t, ids) => {
  const storage = new Map();
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value)
    }
  });
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  });
  const sessionId = createSession(4, 1, ids);
  return {
    read: () => getSession(sessionId),
    flag: id => markQuestionForReview(sessionId, id),
    advance: correct => moveToNextQuestion(sessionId, correct),
    complete: () => isQuizCompleted(sessionId)
  };
};

test('finishes the first pass before reviewing missed questions in order', t => {
  const { advance, complete, flag, read } = useSession(t, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  for (let id = 1; id <= 10; id++) {
    assert.equal(read().currentQuestionId, id);
    if (id === 2) {
      flag(id);
      flag(id);
    }
    assert.equal(advance(id !== 3), true);
    if (id === 2 || id === 3) assert.equal(read().progress.completed, 1);
  }
  assert.equal(read().isReviewRound, true);
  assert.equal(complete(), false);
  assert.deepEqual(read().reviewQuestionIds, [2, 3]);
  assert.equal(read().currentQuestionId, 2);
  assert.equal(read().progress.completed, 8);
  advance(true);
  assert.equal(read().progress.completed, 9);
  assert.equal(read().currentQuestionId, 3);
  advance(false);
  assert.equal(read().progress.completed, 9);
  assert.equal(read().currentQuestionId, 3);
  assert.equal(complete(), false);
  assert.equal(advance(true), false);
  assert.equal(complete(), true);
  assert.equal(read().completedQuestionIds.length, 10);
});

test('a single skipped question keeps coming back until answered correctly', t => {
  const { advance, complete, read } = useSession(t, [1]);
  assert.equal(advance(false), true);
  assert.equal(read().isReviewRound, true);
  assert.equal(advance(false), true);
  assert.equal(complete(), false);
  assert.equal(advance(true), false);
  assert.equal(complete(), true);
});

test('a question flagged during review only clears on a fresh correct attempt', t => {
  const { advance, complete, flag, read } = useSession(t, [1, 2, 3]);
  assert.equal(advance(true), true);
  flag(2);
  assert.equal(advance(true), true);
  assert.equal(advance(true), true);
  assert.equal(read().currentQuestionId, 2);

  flag(2);
  assert.equal(advance(true), true);
  assert.deepEqual(read().reviewQuestionIds, [2]);
  assert.equal(read().currentQuestionId, 2);
  assert.equal(complete(), false);

  assert.equal(advance(true), false);
  assert.equal(complete(), true);
});


test('a missed review question comes back after the remaining review questions', t => {
  const { advance, complete, flag, read } = useSession(t, [1, 2]);
  flag(1);
  advance(true);
  flag(2);
  advance(true);
  assert.equal(read().currentQuestionId, 1);

  flag(1);
  advance(true);
  assert.equal(read().currentQuestionId, 2);
  advance(true);
  assert.equal(read().currentQuestionId, 1);
  assert.equal(complete(), false);

  advance(true);
  assert.equal(complete(), true);
});
