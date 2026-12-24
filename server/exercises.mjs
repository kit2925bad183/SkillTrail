import { levels } from "./problem-page.mjs";
// Original KIT study order. These are references, never copies of problem statements.
const topics = {
  Arrays: [
    ["Two Sum", "two-sum", 0],
    ["Best Time to Buy and Sell Stock", "best-time-to-buy-and-sell-stock", 0],
    ["Move Zeroes", "move-zeroes", 0],
    ["Product of Array Except Self", "product-of-array-except-self", 1],
    ["3Sum", "3sum", 1],
    ["Trapping Rain Water", "trapping-rain-water", 2],
  ],
  Strings: [
    ["Valid Anagram", "valid-anagram", 0],
    ["Valid Palindrome", "valid-palindrome", 0],
    ["Longest Common Prefix", "longest-common-prefix", 0],
    ["Group Anagrams", "group-anagrams", 1],
    [
      "Longest Substring Without Repeating Characters",
      "longest-substring-without-repeating-characters",
      1,
    ],
    ["Minimum Window Substring", "minimum-window-substring", 2],
  ],
  Search: [
    ["Binary Search", "binary-search", 0],
    ["Search Insert Position", "search-insert-position", 0],
    ["Sqrt(x)", "sqrtx", 0],
    ["Search in Rotated Sorted Array", "search-in-rotated-sorted-array", 1],
    ["Koko Eating Bananas", "koko-eating-bananas", 1],
    ["Median of Two Sorted Arrays", "median-of-two-sorted-arrays", 2],
  ],
  "Linked lists": [
    ["Reverse Linked List", "reverse-linked-list", 0],
    ["Merge Two Sorted Lists", "merge-two-sorted-lists", 0],
    ["Linked List Cycle", "linked-list-cycle", 0],
    ["Remove Nth Node From End of List", "remove-nth-node-from-end-of-list", 1],
    ["Reorder List", "reorder-list", 1],
    ["Merge k Sorted Lists", "merge-k-sorted-lists", 2],
  ],
  Stacks: [
    ["Valid Parentheses", "valid-parentheses", 0],
    ["Implement Queue using Stacks", "implement-queue-using-stacks", 0],
    ["Min Stack", "min-stack", 1],
    ["Daily Temperatures", "daily-temperatures", 1],
    ["Evaluate Reverse Polish Notation", "evaluate-reverse-polish-notation", 1],
    ["Largest Rectangle in Histogram", "largest-rectangle-in-histogram", 2],
  ],
  Trees: [
    ["Maximum Depth of Binary Tree", "maximum-depth-of-binary-tree", 0],
    ["Invert Binary Tree", "invert-binary-tree", 0],
    ["Diameter of Binary Tree", "diameter-of-binary-tree", 0],
    [
      "Binary Tree Level Order Traversal",
      "binary-tree-level-order-traversal",
      1,
    ],
    ["Validate Binary Search Tree", "validate-binary-search-tree", 1],
    ["Binary Tree Maximum Path Sum", "binary-tree-maximum-path-sum", 2],
  ],
  Graphs: [
    ["Find if Path Exists in Graph", "find-if-path-exists-in-graph", 0],
    ["Flood Fill", "flood-fill", 0],
    ["Number of Islands", "number-of-islands", 1],
    ["Course Schedule", "course-schedule", 1],
    ["Rotting Oranges", "rotting-oranges", 1],
    ["Word Ladder", "word-ladder", 2],
  ],
  "Dynamic programming": [
    ["Climbing Stairs", "climbing-stairs", 0],
    ["Min Cost Climbing Stairs", "min-cost-climbing-stairs", 0],
    ["House Robber", "house-robber", 1],
    ["Coin Change", "coin-change", 1],
    ["Longest Increasing Subsequence", "longest-increasing-subsequence", 1],
    ["Edit Distance", "edit-distance", 1],
  ],
};
export const catalogSheet = Object.entries(topics).flatMap(([topic, items]) =>
  items.map(([title, slug, n]) => ({
    title: String(title),
    topic,
    level: levels[Number(n)],
    url: "https://leetcode.com/problems/" + slug + "/",
    platform: "LeetCode",
    sheet: "DSA 48",
  })),
);
export const contestSheet = [
  ["CodeChef", "Add Two Numbers", "FLOW001", "Arithmetic"],
  ["CodeChef", "Enormous Input Test", "INTEST", "Input and output"],
  ["CodeChef", "Small factorials", "FCTRL2", "Arithmetic"],
  ["CodeChef", "Chef and Operators", "CHOPRT", "Conditions"],
  ["Codeforces", "Watermelon", "4/A", "Arithmetic"],
  ["Codeforces", "Way Too Long Words", "71/A", "Strings"],
  ["Codeforces", "Team", "231/A", "Counting"],
  ["Codeforces", "Next Round", "158/A", "Arrays"],
  ["AtCoder", "Product", "abc086/abc086_a", "Arithmetic"],
  ["AtCoder", "Placing Marbles", "abc081/abc081_a", "Counting"],
  ["AtCoder", "Shift only", "abc081/abc081_b", "Arrays"],
  ["AtCoder", "Coins", "abc087/abc087_b", "Enumeration"],
].map(([platform, title, path, topic]) => ({
  platform,
  title,
  topic,
  level: "Easy",
  sheet: "Contest warm-up",
  url:
    platform === "CodeChef"
      ? "https://www.codechef.com/problems/" + path
      : platform === "Codeforces"
        ? "https://codeforces.com/problemset/problem/" + path
        : "https://atcoder.jp/contests/" + path.replace("/", "/tasks/"),
}));
export const exercises = [...catalogSheet, ...contestSheet];
