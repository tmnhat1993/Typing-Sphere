import { WORD_POOL, WORD_POOL_SIZE } from './wordPool';

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateTypingText(minWords = 8, maxWords = 12): string {
  const targetWordCount = randomBetween(minWords, maxWords);
  const words: string[] = [];
  const usedIndexes = new Set<number>();

  while (words.length < targetWordCount) {
    const index = randomBetween(0, WORD_POOL_SIZE - 1);

    if (usedIndexes.has(index) && usedIndexes.size < WORD_POOL_SIZE) {
      continue;
    }

    usedIndexes.add(index);
    words.push(WORD_POOL[index]);
  }

  return words.join(' ');
}
