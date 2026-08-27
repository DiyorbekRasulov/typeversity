import { codeSnippets } from "../data/codeSnippets.js";

// picks one random snippet, optionally filtered by language
// returns the raw code string, this becomes the target text for the typing engine
export function generateCodeSnippet(language = "any") {
  const pool =
    language === "any"
      ? codeSnippets
      : codeSnippets.filter((s) => s.language === language);

  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return chosen.code;
}