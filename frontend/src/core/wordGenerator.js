import { wordList } from "../data/wordList.js";

// Returns an array of `count` random words picked from wordList.
export function generateWords(count = 50) {
  const words = [];
  for (let i = 0; i < count; i++) {
    const randomIndex = Math.floor(Math.random() * wordList.length);
    words.push(wordList[randomIndex]);
  }
  return words;
}