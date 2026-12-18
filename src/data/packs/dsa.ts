import type { TopicPack } from '../../types';

export const dsaPack: TopicPack = {
  id: 'dsa',
  title: 'Data Structures & Algorithms',
  subtitle: 'Turn hard problems into familiar patterns.',
  description:
    'Build the core structures, analysis habits and problem-solving patterns you need for interviews and real engineering.',
  keywords: [
    'dsa',
    'algorithm',
    'algorithms',
    'data structures',
    'data structure',
    'leetcode',
    'big o',
    'big-o',
    '算法',
    '数据结构',
    '刷题',
  ],
  category: 'Development',
  level: 'Intermediate',
  tags: ['Algorithms', 'Data Structures', 'Big-O', 'Interviews'],
  stages: [
    {
      title: 'Complexity & linear structures',
      summary:
        'Reason about cost as input grows and become fluent with the structures you will use most.',
      concepts: [
        {
          title: 'Big-O in practice',
          summary:
            'Describe time and space growth, recognize nested loops and avoid optimizing the wrong thing.',
          practice:
            'Take three small functions, state each one’s time and space complexity, then confirm with input sizes.',
        },
        {
          title: 'Arrays & strings',
          summary:
            'Use index math, in-place updates and prefix/suffix information to avoid unnecessary copies.',
          practice:
            'Reverse a string in place, then find the longest common prefix in an array of words.',
        },
        {
          title: 'Linked lists, stacks & queues',
          summary:
            'Choose pointer-based or order-based structures for insertions, undo history and breadth-first work.',
          practice:
            'Implement a stack with an array and use it to check whether a bracket sequence is balanced.',
        },
      ],
    },
    {
      title: 'Trees, graphs & hashing',
      summary:
        'Model relationships and lookups, then traverse them systematically instead of guessing.',
      concepts: [
        {
          title: 'Hash maps & sets',
          summary:
            'Trade a little memory for average O(1) lookups, and use complements or seen-sets to remove nested scans.',
          practice:
            'Solve two-sum in one pass, then find the first non-repeating character in a string.',
        },
        {
          title: 'Binary trees & traversal',
          summary:
            'Apply preorder, inorder and postorder traversal recursively and iteratively, and reason about height.',
          practice:
            'Write both recursive and iterative inorder traversal for a binary tree.',
        },
        {
          title: 'Graphs: BFS & DFS',
          summary:
            'Represent graphs with adjacency lists, explore with a visited set and choose BFS or DFS for the question.',
          practice:
            'Find the shortest path in an unweighted grid using BFS and reconstruct the path.',
        },
      ],
    },
    {
      title: 'Algorithm patterns',
      summary:
        'Recognize recurring problem shapes so you can adapt a known pattern rather than start from zero.',
      concepts: [
        {
          title: 'Two pointers & sliding window',
          summary:
            'Exploit order or contiguity to shrink an O(n²) scan into a single linear pass.',
          practice:
            'Find the longest substring without repeating characters using a sliding window.',
        },
        {
          title: 'Binary search',
          summary:
            'Search sorted data and monotonic answer spaces in logarithmic time with a careful invariant.',
          practice:
            'Implement lower-bound binary search, then use it to find the minimum capacity for a shipment problem.',
        },
        {
          title: 'Recursion, backtracking & DP',
          summary:
            'Express choices recursively, prune invalid branches and reuse overlapping subproblem results.',
          practice:
            'Generate all subsets of a set, then solve climbing stairs with memoization.',
        },
      ],
    },
    {
      title: 'Interview performance',
      summary:
        'Practice the communication and testing habits that turn partial ideas into reliable solutions.',
      concepts: [
        {
          title: 'Decompose before coding',
          summary:
            'Restate the problem, clarify constraints, write examples and name a brute-force baseline before optimizing.',
          practice:
            'Take one unfamiliar problem and spend five minutes writing constraints, examples and a plan before any code.',
        },
        {
          title: 'Dry runs & edge cases',
          summary:
            'Walk through code with small and hostile inputs to catch off-by-one errors and empty-input bugs.',
          practice:
            'Dry-run your last solution on an empty input, one element, duplicates and the largest allowed size.',
        },
        {
          title: 'Spaced practice & explaining',
          summary:
            'Revisit problems after a day and a week, and explain trade-offs out loud to expose shallow understanding.',
          practice:
            'Re-solve one problem from two days ago without notes, then record a two-minute explanation of your approach.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'What is the average time complexity of a lookup in a hash map?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      answer: 0,
      explanation:
        'A well-distributed hash function gives average O(1) lookups. Worst-case behavior can degrade to O(n), which is why collision handling matters.',
    },
    {
      question: 'Which data structure does breadth-first search (BFS) naturally use?',
      options: ['Stack', 'Queue', 'Min-heap', 'Binary search tree'],
      answer: 1,
      explanation:
        'BFS explores nodes in the order they are discovered, so a first-in-first-out queue keeps the frontier level by level. A stack would produce depth-first order.',
    },
    {
      question: 'Which condition must hold for ordinary binary search to apply directly?',
      options: [
        'The input must fit in memory',
        'The input must contain unique values',
        'The search space must be sorted or monotonic',
        'The input length must be a power of two',
      ],
      answer: 2,
      explanation:
        'Binary search discards half the search space based on a comparison. That only works when the predicate is monotonic or the array is sorted; unique values and power-of-two sizes are not required.',
    },
    {
      question: 'What kind of problem is a sliding window most likely to simplify?',
      options: [
        'Finding the shortest path in a weighted graph',
        'Finding a contiguous subarray or substring that satisfies a condition',
        'Sorting a linked list in place',
        'Checking whether a graph is bipartite',
      ],
      answer: 1,
      explanation:
        'A sliding window maintains a contiguous range and updates its state as the boundaries move, which is ideal for subarray or substring constraints.',
    },
    {
      question: 'Which practice routine is most likely to improve your interview performance?',
      options: [
        'Read as many solutions as possible without coding',
        'Solve timed problems, explain your reasoning, then revisit weak ones after a few days',
        'Memorize solutions to the 20 most common problems',
        'Only solve problems you already know how to do',
      ],
      answer: 1,
      explanation:
        'Retrieval, explanation and spaced review build durable problem-solving skill. Passive reading and rote memorization feel productive but transfer poorly to unfamiliar problems.',
    },
  ],
  resources: [
    { label: 'Big-O Cheat Sheet', url: 'https://www.bigocheatsheet.com/' },
    { label: 'NeetCode — Roadmap', url: 'https://neetcode.io/roadmap' },
    { label: 'VisuAlgo — Visualize algorithms', url: 'https://visualgo.net/en' },
    { label: 'LeetCode — Problem set', url: 'https://leetcode.com/problemset/' },
  ],
  snippets: {
    2: {
      language: 'python',
      label: 'A sliding window template',
      code: `def longest_unique_substring(text: str) -> int:\n    seen: dict[str, int] = {}\n    left = best = 0\n\n    for right, char in enumerate(text):\n        if char in seen and seen[char] >= left:\n            left = seen[char] + 1\n        seen[char] = right\n        best = max(best, right - left + 1)\n\n    return best`,
    },
  },
};
