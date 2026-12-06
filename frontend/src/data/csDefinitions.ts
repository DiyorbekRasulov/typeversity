// a small starter set of cs terms and their definitions
// term is shown as a heading above the typing area, definition is the actual target text
export interface Definition {
  term: string;
  definition: string;
}

export const csDefinitions: Definition[] = [
  {
    term: "Big O Notation",
    definition: "A way to describe how the runtime or memory usage of an algorithm grows as the input size increases, focusing on the worst case."
  },
  {
    term: "Recursion",
    definition: "A technique where a function calls itself to solve smaller instances of the same problem until it reaches a base case."
  },
  {
    term: "Hash Table",
    definition: "A data structure that maps keys to values using a hash function, allowing average constant time lookups, insertions, and deletions."
  },
  {
    term: "Binary Search",
    definition: "An algorithm that finds a target value in a sorted array by repeatedly dividing the search range in half."
  },
  {
    term: "Linked List",
    definition: "A linear data structure where each element points to the next, allowing efficient insertions and deletions without shifting elements."
  },
  {
    term: "Stack",
    definition: "A data structure that follows last in first out order, where the most recently added element is the first one removed."
  },
  {
    term: "Queue",
    definition: "A data structure that follows first in first out order, where the earliest added element is the first one removed."
  },
  {
    term: "Dynamic Programming",
    definition: "An optimization technique that solves complex problems by breaking them into overlapping subproblems and storing the results to avoid recomputation."
  },
  {
    term: "Polymorphism",
    definition: "The ability of different objects to respond to the same method call in ways specific to their own type."
  },
  {
    term: "Time Complexity",
    definition: "A measure of how the running time of an algorithm increases as the size of its input increases."
  }
];