import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateKeywordRealtime, areAllKeywordsCorrect, gradeKeyboardAnswer, gradeVoiceAnswer, getVoiceAnswerParts
} from '../src/utils/grading.js';

test('hyphenated answers accept input with or without hyphens in every grading path', () => {
  for (const answer of ['twenty-five', 'twentyfive', ' TwentyFive ']) {
    const inputs = { 'twenty-five': answer };
    assert.equal(validateKeywordRealtime(answer, 'twenty-five'), true);
    assert.equal(areAllKeywordsCorrect(inputs, ['twenty-five']), true);
    assert.equal(gradeKeyboardAnswer(inputs, ['twenty-five']).isAllCorrect, true);
    assert.equal(gradeVoiceAnswer(`I am ${answer} years old`, ['twenty-five']).isAllCorrect, true);
  }
});

test('missing letters and empty answers remain incorrect', () => {
  for (const answer of ['twenty-fiv', '', '-']) {
    assert.equal(validateKeywordRealtime(answer, 'twenty-five'), false);
    assert.equal(gradeKeyboardAnswer({ 'twenty-five': answer }, ['twenty-five']).isAllCorrect, false);
  }
  assert.equal(validateKeywordRealtime('FIRST', 'first'), true);
  assert.equal(validateKeywordRealtime('-', '-'), false);
});

test('voice accepts punctuation, smart apostrophes and repeated whitespace', () => {
  assert.equal(gradeVoiceAnswer('Well, I DON’T   know!', ["don't know"]).isAllCorrect, true);
  assert.equal(gradeVoiceAnswer('Hello, world!', ['hello world']).isAllCorrect, true);
});

test('voice matches whole words and phrases, never substrings or empty punctuation', () => {
  const result = gradeVoiceAnswer('the shopper is here', ['he', 'shop', 'here', '!!!']);
  assert.deepEqual(result.matchedKeywords, ['here']);
  assert.equal(gradeVoiceAnswer('I do know', ["don't know"]).isAllCorrect, false);
});


test('voice highlights preserve original phrases and leave partial words alone', () => {
  const answer = 'Shopping? I DON’T   know, but the gym is here. Gym!';
  assert.deepEqual(getVoiceAnswerParts(answer, ['shop', "don't know", 'gym']), [
    { text: 'Shopping? I ', matched: false },
    { text: 'DON’T   know', matched: true },
    { text: ', but the ', matched: false },
    { text: 'gym', matched: true },
    { text: ' is here. ', matched: false },
    { text: 'Gym', matched: true },
    { text: '!', matched: false }
  ]);
});
