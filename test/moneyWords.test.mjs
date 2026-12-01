import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moneyWords } from '../src/ui/moneyWords.js';

test('the Money Bag reads the displayed dollars and cents in American English', () => {
  for (const [display, words] of [
    ['0.00', 'zero dollars'], ['0.01', 'one cent'], ['0.10', 'ten cents'],
    ['1.00', 'one dollar'], ['1.01', 'one dollar and one cent'],
    ['40.16', 'forty dollars and sixteen cents'],
    ['650,783.21', 'six hundred fifty thousand, seven hundred eighty-three dollars and twenty-one cents'],
    ['17,750,000.00', 'seventeen million, seven hundred fifty thousand dollars'],
    ['1,000,000,001.00', 'one billion, one dollars'],
    ['1,000,000,000,000.00', 'one trillion dollars'],
    ['1.23 T', 'about one point two three trillion dollars'],
    ['2.00 Qa', 'about two quadrillion dollars'],
    ['2.00e40', 'about two times ten to the power of forty dollars'],
  ]) assert.equal(moneyWords(display), words);
});
