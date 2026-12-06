// a small starter set of real code snippets across a few languages
// each snippet is one continuous string, using \n for line breaks and real indentation
export interface CodeSnippet {
  language: Language;
  code: string;
}

export type Language = "javascript" | "python" | "java";

export const codeSnippets: CodeSnippet[] = [
  {
    language: "javascript",
    code: `function reverseString(str) {
  return str.split("").reverse().join("");
}`
  },
  {
    language: "javascript",
    code: `function isPalindrome(str) {
  const cleaned = str.toLowerCase();
  return cleaned === cleaned.split("").reverse().join("");
}`
  },
  {
    language: "python",
    code: `def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        complement = target - num
        if complement in seen:
            return [seen[complement], i]
        seen[num] = i
    return []`
  },
  {
    language: "python",
    code: `def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)`
  },
  {
    language: "java",
    code: `public int factorial(int n) {
    if (n == 0) {
        return 1;
    }
    return n * factorial(n - 1);
}`
  },
  {
    language: "java",
    code: `public boolean isPrime(int n) {
    if (n < 2) return false;
    for (int i = 2; i * i <= n; i++) {
        if (n % i == 0) return false;
    }
    return true;
}`
  }
];