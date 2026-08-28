import { csDefinitions } from "../data/csDefinitions.js";

// picks one random term and definition pair
// returns the whole object, not just the text, since we need the term to show as a heading
export function generateDefinition() {
  const index = Math.floor(Math.random() * csDefinitions.length);
  return csDefinitions[index];
}