import os
import sys
import json

# Ensure parent path is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app, db
from app.models.problem import Problem

PROBLEMS = [
    {
        "slug": "two-sum",
        "title": "Two Sum",
        "difficulty": "easy",
        "tags": "Array,Hash Table",
        "acceptance": "51.2%",
        "entry_point": "twoSum",
        "description": "Given an array of integers `nums` and an integer `target`, return indices of the two numbers such that they add up to `target`.\n\nYou may assume that each input would have **exactly one solution**, and you may not use the same element twice.\n\nYou can return the answer in any order.",
        "examples": [
            {"input": "nums = [2,7,11,15], target = 9", "output": "[0,1]", "explanation": "Because nums[0] + nums[1] == 9, we return [0, 1]."},
            {"input": "nums = [3,2,4], target = 6", "output": "[1,2]", "explanation": "Because nums[1] + nums[2] == 6, we return [1, 2]."},
            {"input": "nums = [3,3], target = 6", "output": "[0,1]", "explanation": "Because nums[0] + nums[1] == 6, we return [0, 1]."}
        ],
        "constraints": [
            "2 <= nums.length <= 10^4",
            "-10^9 <= nums[i] <= 10^9",
            "-10^9 <= target <= 10^9",
            "Only one valid answer exists."
        ],
        "starter_python": "def twoSum(nums: list[int], target: int) -> list[int]:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function twoSum(nums, target) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [[2, 7, 11, 15], 9], "expected": [0, 1], "hidden": False},
            {"input": [[3, 2, 4], 6], "expected": [1, 2], "hidden": False},
            {"input": [[3, 3], 6], "expected": [0, 1], "hidden": False},
            {"input": [[-1, -2, -3, -4, -5], -8], "expected": [2, 4], "hidden": True},
            {"input": [[0, 4, 3, 0], 0], "expected": [0, 3], "hidden": True},
            {"input": [[1000000000, 5, 1000000000], 2000000000], "expected": [0, 2], "hidden": True}
        ]
    },
    {
        "slug": "valid-parentheses",
        "title": "Valid Parentheses",
        "difficulty": "easy",
        "tags": "String,Stack",
        "acceptance": "40.8%",
        "entry_point": "isValid",
        "description": "Given a string `s` containing just the characters `'('`, `')'`, `'{'`, `'}'`, `'['` and `']'`, determine if the input string is valid.\n\nAn input string is valid if:\n1. Open brackets must be closed by the same type of brackets.\n2. Open brackets must be closed in the correct order.\n3. Every close bracket has a corresponding open bracket of the same type.",
        "examples": [
            {"input": 's = "()"', "output": "true", "explanation": "The parentheses match correctly."},
            {"input": 's = "()[]{}"', "output": "true", "explanation": "All types of brackets match correctly."},
            {"input": 's = "(]"', "output": "false", "explanation": "Mismatched bracket types."}
        ],
        "constraints": [
            "1 <= s.length <= 10^4",
            "s consists of parentheses only '()[]{}'."
        ],
        "starter_python": "def isValid(s: str) -> bool:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function isValid(s) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": ["()"], "expected": True, "hidden": False},
            {"input": ["()[]{}"], "expected": True, "hidden": False},
            {"input": ["(]"], "expected": False, "hidden": False},
            {"input": ["([)]"], "expected": False, "hidden": True},
            {"input": ["{[]}"], "expected": True, "hidden": True},
            {"input": [""], "expected": True, "hidden": True},
            {"input": ["["] , "expected": False, "hidden": True},
            {"input": ["]"], "expected": False, "hidden": True}
        ]
    },
    {
        "slug": "palindrome-number",
        "title": "Palindrome Number",
        "difficulty": "easy",
        "tags": "Math",
        "acceptance": "54.8%",
        "entry_point": "isPalindrome",
        "description": "Given an integer `x`, return `true` if `x` is a **palindrome**, and `false` otherwise.\n\nAn integer is a palindrome when it reads the same forward and backward.",
        "examples": [
            {"input": "x = 121", "output": "true", "explanation": "121 reads as 121 from left to right and from right to left."},
            {"input": "x = -121", "output": "false", "explanation": "From left to right, it reads -121. From right to left, it becomes 121-. Therefore it is not a palindrome."},
            {"input": "x = 10", "output": "false", "explanation": "Reads 01 from right to left. Therefore it is not a palindrome."}
        ],
        "constraints": [
            "-2^31 <= x <= 2^31 - 1"
        ],
        "starter_python": "def isPalindrome(x: int) -> bool:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function isPalindrome(x) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [121], "expected": True, "hidden": False},
            {"input": [-121], "expected": False, "hidden": False},
            {"input": [10], "expected": False, "hidden": False},
            {"input": [0], "expected": True, "hidden": True},
            {"input": [12321], "expected": True, "hidden": True},
            {"input": [1000021], "expected": False, "hidden": True}
        ]
    },
    {
        "slug": "reverse-string",
        "title": "Reverse String",
        "difficulty": "easy",
        "tags": "Two Pointers,String",
        "acceptance": "77.5%",
        "entry_point": "reverseString",
        "description": "Write a function that reverses an array of characters in-place.\n\nYou must do this by modifying the input array in-place with `O(1)` extra memory. Return the reversed array.",
        "examples": [
            {"input": 's = ["h","e","l","l","o"]', "output": '["o","l","l","e","h"]', "explanation": "Reverses the character list."},
            {"input": 's = ["H","a","n","n","a","h"]', "output": '["h","a","n","n","a","H"]', "explanation": "Capital letters maintain their identity."}
        ],
        "constraints": [
            "1 <= s.length <= 10^5",
            "s[i] is a printable ascii character."
        ],
        "starter_python": "def reverseString(s: list[str]) -> list[str]:\n    # Reverse s in-place and return s\n    pass\n",
        "starter_javascript": "function reverseString(s) {\n    // Reverse s in-place and return s\n}\n",
        "test_cases": [
            {"input": [["h", "e", "l", "l", "o"]], "expected": ["o", "l", "l", "e", "h"], "hidden": False},
            {"input": [["H", "a", "n", "n", "a", "h"]], "expected": ["h", "a", "n", "n", "a", "H"], "hidden": False},
            {"input": [["a"]], "expected": ["a"], "hidden": True},
            {"input": [["A", " ", "b"]], "expected": ["b", " ", "A"], "hidden": True}
        ]
    },
    {
        "slug": "fizz-buzz",
        "title": "FizzBuzz",
        "difficulty": "easy",
        "tags": "Math,Simulation",
        "acceptance": "71.2%",
        "entry_point": "fizzBuzz",
        "description": "Given an integer `n`, return a string array `answer` (1-indexed) where:\n- `answer[i] == 'FizzBuzz'` if `i` is divisible by 3 and 5.\n- `answer[i] == 'Fizz'` if `i` is divisible by 3.\n- `answer[i] == 'Buzz'` if `i` is divisible by 5.\n- `answer[i] == f'{i}'` (as a string) if none of the above conditions are true.",
        "examples": [
            {"input": "n = 3", "output": '["1","2","Fizz"]', "explanation": "3 is divisible by 3."},
            {"input": "n = 5", "output": '["1","2","Fizz","4","Buzz"]', "explanation": "5 is divisible by 5."},
            {"input": "n = 15", "output": '["1","2","Fizz","4","Buzz","Fizz","7","8","Fizz","Buzz","11","Fizz","13","14","FizzBuzz"]', "explanation": "15 is divisible by both 3 and 5."}
        ],
        "constraints": [
            "1 <= n <= 10^4"
        ],
        "starter_python": "def fizzBuzz(n: int) -> list[str]:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function fizzBuzz(n) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [3], "expected": ["1", "2", "Fizz"], "hidden": False},
            {"input": [5], "expected": ["1", "2", "Fizz", "4", "Buzz"], "hidden": False},
            {"input": [1], "expected": ["1"], "hidden": True},
            {"input": [15], "expected": ["1","2","Fizz","4","Buzz","Fizz","7","8","Fizz","Buzz","11","Fizz","13","14","FizzBuzz"], "hidden": False}
        ]
    },
    {
        "slug": "binary-search",
        "title": "Binary Search",
        "difficulty": "easy",
        "tags": "Array,Binary Search",
        "acceptance": "56.8%",
        "entry_point": "search",
        "description": "Given an array of integers `nums` which is sorted in ascending order, and an integer `target`, write a function to search `target` in `nums`. If `target` exists, then return its index. Otherwise, return `-1`.\n\nYou must write an algorithm with `O(log n)` runtime complexity.",
        "examples": [
            {"input": "nums = [-1,0,3,5,9,12], target = 9", "output": "4", "explanation": "9 exists in nums and its index is 4."},
            {"input": "nums = [-1,0,3,5,9,12], target = 2", "output": "-1", "explanation": "2 does not exist in nums so return -1."}
        ],
        "constraints": [
            "1 <= nums.length <= 10^4",
            "-10^4 < nums[i], target < 10^4",
            "All the integers in nums are unique.",
            "nums is sorted in ascending order."
        ],
        "starter_python": "def search(nums: list[int], target: int) -> int:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function search(nums, target) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [[-1, 0, 3, 5, 9, 12], 9], "expected": 4, "hidden": False},
            {"input": [[-1, 0, 3, 5, 9, 12], 2], "expected": -1, "hidden": False},
            {"input": [[5], 5], "expected": 0, "hidden": True},
            {"input": [[5], -5], "expected": -1, "hidden": True},
            {"input": [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 10], "expected": 9, "hidden": True}
        ]
    },
    {
        "slug": "maximum-subarray",
        "title": "Maximum Subarray",
        "difficulty": "medium",
        "tags": "Array,DP,Divide and Conquer",
        "acceptance": "50.4%",
        "entry_point": "maxSubArray",
        "description": "Given an integer array `nums`, find the subarray with the largest sum, and return its sum (Kadane's Algorithm).",
        "examples": [
            {"input": "nums = [-2,1,-3,4,-1,2,1,-5,4]", "output": "6", "explanation": "The subarray [4,-1,2,1] has the largest sum 6."},
            {"input": "nums = [1]", "output": "1", "explanation": "The subarray [1] has the largest sum 1."},
            {"input": "nums = [5,4,-1,7,8]", "output": "23", "explanation": "The subarray [5,4,-1,7,8] has the largest sum 23."}
        ],
        "constraints": [
            "1 <= nums.length <= 10^5",
            "-10^4 <= nums[i] <= 10^4"
        ],
        "starter_python": "def maxSubArray(nums: list[int]) -> int:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function maxSubArray(nums) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], "expected": 6, "hidden": False},
            {"input": [[1]], "expected": 1, "hidden": False},
            {"input": [[5, 4, -1, 7, 8]], "expected": 23, "hidden": False},
            {"input": [[-1]], "expected": -1, "hidden": True},
            {"input": [[-2, -1]], "expected": -1, "hidden": True}
        ]
    },
    {
        "slug": "container-with-most-water",
        "title": "Container With Most Water",
        "difficulty": "medium",
        "tags": "Array,Two Pointers,Greedy",
        "acceptance": "54.9%",
        "entry_point": "maxArea",
        "description": "You are given an integer array `height` of length `n`. There are `n` vertical lines drawn such that the two endpoints of the `i-th` line are `(i, 0)` and `(i, height[i])`.\n\nFind two lines that together with the x-axis form a container, such that the container contains the most water.\n\nReturn the maximum amount of water a container can store.",
        "examples": [
            {"input": "height = [1,8,6,2,5,4,8,3,7]", "output": "49", "explanation": "The vertical lines are [1,8,6,2,5,4,8,3,7]. In this case, the max area of water the container can contain is 49."},
            {"input": "height = [1,1]", "output": "1", "explanation": "1 * (1 - 0) = 1."}
        ],
        "constraints": [
            "n == height.length",
            "2 <= n <= 10^5",
            "0 <= height[i] <= 10^4"
        ],
        "starter_python": "def maxArea(height: list[int]) -> int:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function maxArea(height) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [[1, 8, 6, 2, 5, 4, 8, 3, 7]], "expected": 49, "hidden": False},
            {"input": [[1, 1]], "expected": 1, "hidden": False},
            {"input": [[4, 3, 2, 1, 4]], "expected": 16, "hidden": True},
            {"input": [[1, 2, 1]], "expected": 2, "hidden": True}
        ]
    },
    {
        "slug": "longest-substring",
        "title": "Longest Substring Without Repeating Characters",
        "difficulty": "medium",
        "tags": "Hash Table,String,Sliding Window",
        "acceptance": "34.7%",
        "entry_point": "lengthOfLongestSubstring",
        "description": "Given a string `s`, find the length of the **longest substring** without repeating characters.",
        "examples": [
            {"input": 's = "abcabcbb"', "output": "3", "explanation": 'The answer is "abc", with the length of 3.'},
            {"input": 's = "bbbbb"', "output": "1", "explanation": 'The answer is "b", with the length of 1.'},
            {"input": 's = "pwwkew"', "output": "3", "explanation": 'The answer is "wke", with the length of 3.'}
        ],
        "constraints": [
            "0 <= s.length <= 5 * 10^4",
            "s consists of English letters, digits, symbols and spaces."
        ],
        "starter_python": "def lengthOfLongestSubstring(s: str) -> int:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function lengthOfLongestSubstring(s) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": ["abcabcbb"], "expected": 3, "hidden": False},
            {"input": ["bbbbb"], "expected": 1, "hidden": False},
            {"input": ["pwwkew"], "expected": 3, "hidden": False},
            {"input": [""], "expected": 0, "hidden": True},
            {"input": [" "], "expected": 1, "hidden": True},
            {"input": ["au"], "expected": 2, "hidden": True},
            {"input": ["dvdf"], "expected": 3, "hidden": True}
        ]
    },
    {
        "slug": "climbing-stairs",
        "title": "Climbing Stairs",
        "difficulty": "easy",
        "tags": "Math,DP,Memoization",
        "acceptance": "52.4%",
        "entry_point": "climbStairs",
        "description": "You are climbing a staircase. It takes `n` steps to reach the top.\n\nEach time you can either climb `1` or `2` steps. In how many distinct ways can you climb to the top?",
        "examples": [
            {"input": "n = 2", "output": "2", "explanation": "There are two ways: 1 step + 1 step, or 2 steps."},
            {"input": "n = 3", "output": "3", "explanation": "There are three ways: 1+1+1, 1+2, or 2+1."}
        ],
        "constraints": [
            "1 <= n <= 45"
        ],
        "starter_python": "def climbStairs(n: int) -> int:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function climbStairs(n) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [2], "expected": 2, "hidden": False},
            {"input": [3], "expected": 3, "hidden": False},
            {"input": [1], "expected": 1, "hidden": True},
            {"input": [5], "expected": 8, "hidden": True},
            {"input": [10], "expected": 89, "hidden": True}
        ]
    },
    {
        "slug": "best-time-buy-sell-stock",
        "title": "Best Time to Buy and Sell Stock",
        "difficulty": "easy",
        "tags": "Array,DP",
        "acceptance": "54.7%",
        "entry_point": "maxProfit",
        "description": "You are given an array `prices` where `prices[i]` is the price of a given stock on the `i-th` day.\n\nYou want to maximize your profit by choosing a single day to buy one stock and choosing a different day in the future to sell that stock.\n\nReturn the maximum profit you can achieve from this transaction. If you cannot achieve any profit, return `0`.",
        "examples": [
            {"input": "prices = [7,1,5,3,6,4]", "output": "5", "explanation": "Buy on day 2 (price = 1) and sell on day 5 (price = 6), profit = 6-1 = 5."},
            {"input": "prices = [7,6,4,3,1]", "output": "0", "explanation": "In this case, no transactions are done and max profit = 0."}
        ],
        "constraints": [
            "1 <= prices.length <= 10^5",
            "0 <= prices[i] <= 10^4"
        ],
        "starter_python": "def maxProfit(prices: list[int]) -> int:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function maxProfit(prices) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [[7, 1, 5, 3, 6, 4]], "expected": 5, "hidden": False},
            {"input": [[7, 6, 4, 3, 1]], "expected": 0, "hidden": False},
            {"input": [[1, 2]], "expected": 1, "hidden": True},
            {"input": [[2, 4, 1]], "expected": 2, "hidden": True}
        ]
    },
    {
        "slug": "merge-intervals",
        "title": "Merge Intervals",
        "difficulty": "medium",
        "tags": "Array,Sorting",
        "acceptance": "47.4%",
        "entry_point": "merge",
        "description": "Given an array of `intervals` where `intervals[i] = [start_i, end_i]`, merge all overlapping intervals, and return an array of the non-overlapping intervals that cover all the intervals in the input.",
        "examples": [
            {"input": "intervals = [[1,3],[2,6],[8,10],[15,18]]", "output": "[[1,6],[8,10],[15,18]]", "explanation": "Since intervals [1,3] and [2,6] overlap, merge them into [1,6]."},
            {"input": "intervals = [[1,4],[4,5]]", "output": "[[1,5]]", "explanation": "Intervals [1,4] and [4,5] are considered overlapping."}
        ],
        "constraints": [
            "1 <= intervals.length <= 10^4",
            "intervals[i].length == 2",
            "0 <= start_i <= end_i <= 10^4"
        ],
        "starter_python": "def merge(intervals: list[list[int]]) -> list[list[int]]:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function merge(intervals) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [[[1, 3], [2, 6], [8, 10], [15, 18]]], "expected": [[1, 6], [8, 10], [15, 18]], "hidden": False},
            {"input": [[[1, 4], [4, 5]]], "expected": [[1, 5]], "hidden": False},
            {"input": [[[1, 4], [0, 4]]], "expected": [[0, 4]], "hidden": True},
            {"input": [[[1, 4], [2, 3]]], "expected": [[1, 4]], "hidden": True}
        ]
    },
    {
        "slug": "valid-palindrome",
        "title": "Valid Palindrome",
        "difficulty": "easy",
        "tags": "Two Pointers,String",
        "acceptance": "45.1%",
        "entry_point": "isPalindrome",
        "description": "A phrase is a **palindrome** if, after converting all uppercase letters into lowercase letters and removing all non-alphanumeric characters, it reads the same forward and backward. Alphanumeric characters include letters and numbers.\n\nGiven a string `s`, return `true` if it is a palindrome, or `false` otherwise.",
        "examples": [
            {"input": 's = "A man, a plan, a canal: Panama"', "output": "true", "explanation": '"amanaplanacanalpanama" is a palindrome.'},
            {"input": 's = "race a car"', "output": "false", "explanation": '"raceacar" is not a palindrome.'},
            {"input": 's = " "', "output": "true", "explanation": "s is an empty string after removing non-alphanumeric characters, which reads the same backward and forward."}
        ],
        "constraints": [
            "1 <= s.length <= 2 * 10^5",
            "s consists only of printable ASCII characters."
        ],
        "starter_python": "def isPalindrome(s: str) -> bool:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function isPalindrome(s) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": ["A man, a plan, a canal: Panama"], "expected": True, "hidden": False},
            {"input": ["race a car"], "expected": False, "hidden": False},
            {"input": [" "], "expected": True, "hidden": False},
            {"input": ["0P"], "expected": False, "hidden": True},
            {"input": ["ab_a"], "expected": True, "hidden": True}
        ]
    },
    {
        "slug": "trapping-rain-water",
        "title": "Trapping Rain Water",
        "difficulty": "hard",
        "tags": "Array,Two Pointers,DP,Stack",
        "acceptance": "60.4%",
        "entry_point": "trap",
        "description": "Given `n` non-negative integers representing an elevation map where the width of each bar is `1`, compute how much water it can trap after raining.",
        "examples": [
            {"input": "height = [0,1,0,2,1,0,1,3,2,1,2,1]", "output": "6", "explanation": "The elevation map traps 6 units of rain water."},
            {"input": "height = [4,2,0,3,2,5]", "output": "9", "explanation": "Traps 9 units of rain water."}
        ],
        "constraints": [
            "n == height.length",
            "1 <= n <= 2 * 10^4",
            "0 <= height[i] <= 10^5"
        ],
        "starter_python": "def trap(height: list[int]) -> int:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function trap(height) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], "expected": 6, "hidden": False},
            {"input": [[4, 2, 0, 3, 2, 5]], "expected": 9, "hidden": False},
            {"input": [[3]], "expected": 0, "hidden": True},
            {"input": [[3, 0, 2, 0, 4]], "expected": 7, "hidden": True}
        ]
    },
    {
        "slug": "3sum",
        "title": "3Sum",
        "difficulty": "medium",
        "tags": "Array,Two Pointers,Sorting",
        "acceptance": "33.5%",
        "entry_point": "threeSum",
        "description": "Given an integer array nums, return all the triplets `[nums[i], nums[j], nums[k]]` such that `i != j`, `i != k`, and `j != k`, and `nums[i] + nums[j] + nums[k] == 0`.\n\nNotice that the solution set must not contain duplicate triplets.",
        "examples": [
            {"input": "nums = [-1,0,1,2,-1,-4]", "output": "[[-1,-1,2],[-1,0,1]]", "explanation": "The distinct triplets are [-1,0,1] and [-1,-1,2]."},
            {"input": "nums = [0,1,1]", "output": "[]", "explanation": "The only possible triplet does not sum up to 0."},
            {"input": "nums = [0,0,0]", "output": "[[0,0,0]]", "explanation": "The only possible triplet sums up to 0."}
        ],
        "constraints": [
            "3 <= nums.length <= 3000",
            "-10^5 <= nums[i] <= 10^5"
        ],
        "starter_python": "def threeSum(nums: list[int]) -> list[list[int]]:\n    # Write your solution here\n    pass\n",
        "starter_javascript": "function threeSum(nums) {\n    // Write your solution here\n}\n",
        "test_cases": [
            {"input": [[-1, 0, 1, 2, -1, -4]], "expected": [[-1, -1, 2], [-1, 0, 1]], "hidden": False},
            {"input": [[0, 1, 1]], "expected": [], "hidden": False},
            {"input": [[0, 0, 0]], "expected": [[0, 0, 0]], "hidden": False},
            {"input": [[-2, 0, 1, 1, 2]], "expected": [[-2, 0, 2], [-2, 1, 1]], "hidden": True}
        ]
    }
]

def seed():
    app = create_app()
    with app.app_context():
        db.create_all()
        added = 0
        updated = 0

        for p_data in PROBLEMS:
            existing = Problem.query.filter_by(slug=p_data["slug"]).first()
            if not existing:
                problem = Problem(
                    slug=p_data["slug"],
                    title=p_data["title"],
                    difficulty=p_data["difficulty"],
                    tags=p_data["tags"],
                    acceptance=p_data["acceptance"],
                    entry_point=p_data["entry_point"],
                    description=p_data["description"],
                    examples=json.dumps(p_data["examples"]),
                    constraints=json.dumps(p_data["constraints"]),
                    starter_python=p_data["starter_python"],
                    starter_javascript=p_data["starter_javascript"],
                    test_cases=json.dumps(p_data["test_cases"])
                )
                db.session.add(problem)
                added += 1
            else:
                existing.title = p_data["title"]
                existing.difficulty = p_data["difficulty"]
                existing.tags = p_data["tags"]
                existing.acceptance = p_data["acceptance"]
                existing.entry_point = p_data["entry_point"]
                existing.description = p_data["description"]
                existing.examples = json.dumps(p_data["examples"])
                existing.constraints = json.dumps(p_data["constraints"])
                existing.starter_python = p_data["starter_python"]
                existing.starter_javascript = p_data["starter_javascript"]
                existing.test_cases = json.dumps(p_data["test_cases"])
                updated += 1

        db.session.commit()
        print(f"Successfully seeded problems! Added: {added}, Updated: {updated}, Total: {Problem.query.count()}")

if __name__ == "__main__":
    seed()
