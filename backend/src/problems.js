// ============================================================
// problems.js — Predefined coding problems for the panel
// Add more problems here as needed
// ============================================================

const PROBLEMS = [
  {
    id: 1,
    title: "Hello World",
    difficulty: "Easy",
    category: "Basics",
    description: "Write a program that prints 'Hello, World!' to the console.",
    examples: [
      { input: "(none)", output: "Hello, World!" }
    ],
    hints: ["Use print() in Python, console.log() in JS, System.out.println() in Java"],
    starterCode: {
      javascript: 'console.log("Hello, World!");',
      python: 'print("Hello, World!")',
      java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, World!");\n  }\n}',
      cpp: '#include<iostream>\nusing namespace std;\nint main() {\n  cout << "Hello, World!" << endl;\n  return 0;\n}',
    }
  },
  {
    id: 2,
    title: "Sum of Two Numbers",
    difficulty: "Easy",
    category: "Math",
    description: "Read two integers from input and print their sum.",
    examples: [
      { input: "3\n5", output: "8" },
      { input: "10\n-4", output: "6" }
    ],
    hints: ["Read each number on a separate line", "Convert input to integer before adding"],
    starterCode: {
      javascript: 'const lines = require("fs").readFileSync("/dev/stdin","utf8").trim().split("\\n");\nconst a = parseInt(lines[0]);\nconst b = parseInt(lines[1]);\nconsole.log(a + b);',
      python: 'a = int(input())\nb = int(input())\nprint(a + b)',
      java: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int a = sc.nextInt();\n    int b = sc.nextInt();\n    System.out.println(a + b);\n  }\n}',
      cpp: '#include<iostream>\nusing namespace std;\nint main() {\n  int a, b;\n  cin >> a >> b;\n  cout << a + b << endl;\n  return 0;\n}',
    }
  },
  {
    id: 3,
    title: "Reverse a String",
    difficulty: "Easy",
    category: "Strings",
    description: "Given a string, print it in reverse order.\n\nFor example, if the input is 'hello', the output should be 'olleh'.",
    examples: [
      { input: "hello", output: "olleh" },
      { input: "CollabCode", output: "edoCballoC" }
    ],
    hints: ["In Python, use slicing: s[::-1]", "In JS, split + reverse + join"],
    starterCode: {
      javascript: 'const s = require("fs").readFileSync("/dev/stdin","utf8").trim();\nconsole.log(s.split("").reverse().join(""));',
      python: 's = input()\nprint(s[::-1])',
      java: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    String s = sc.nextLine();\n    System.out.println(new StringBuilder(s).reverse());\n  }\n}',
      cpp: '#include<iostream>\n#include<algorithm>\nusing namespace std;\nint main() {\n  string s;\n  cin >> s;\n  reverse(s.begin(), s.end());\n  cout << s << endl;\n  return 0;\n}',
    }
  },
  {
    id: 4,
    title: "FizzBuzz",
    difficulty: "Easy",
    category: "Logic",
    description: "Print numbers from 1 to N.\n• If divisible by 3, print 'Fizz'\n• If divisible by 5, print 'Buzz'\n• If divisible by both, print 'FizzBuzz'\n• Otherwise print the number.",
    examples: [
      { input: "15", output: "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz" }
    ],
    hints: ["Use modulo operator %", "Check FizzBuzz condition first (both 3 and 5)"],
    starterCode: {
      javascript: 'const n = parseInt(require("fs").readFileSync("/dev/stdin","utf8").trim());\nfor (let i = 1; i <= n; i++) {\n  if (i % 15 === 0) console.log("FizzBuzz");\n  else if (i % 3 === 0) console.log("Fizz");\n  else if (i % 5 === 0) console.log("Buzz");\n  else console.log(i);\n}',
      python: 'n = int(input())\nfor i in range(1, n+1):\n    if i % 15 == 0:\n        print("FizzBuzz")\n    elif i % 3 == 0:\n        print("Fizz")\n    elif i % 5 == 0:\n        print("Buzz")\n    else:\n        print(i)',
      java: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt();\n    for (int i = 1; i <= n; i++) {\n      if (i % 15 == 0) System.out.println("FizzBuzz");\n      else if (i % 3 == 0) System.out.println("Fizz");\n      else if (i % 5 == 0) System.out.println("Buzz");\n      else System.out.println(i);\n    }\n  }\n}',
      cpp: '#include<iostream>\nusing namespace std;\nint main() {\n  int n; cin >> n;\n  for (int i = 1; i <= n; i++) {\n    if (i%15==0) cout<<"FizzBuzz\\n";\n    else if (i%3==0) cout<<"Fizz\\n";\n    else if (i%5==0) cout<<"Buzz\\n";\n    else cout<<i<<"\\n";\n  }\n  return 0;\n}',
    }
  },
  {
    id: 5,
    title: "Factorial",
    difficulty: "Easy",
    category: "Math",
    description: "Calculate the factorial of a non-negative integer N.\n\nFactorial of N (written N!) = 1 × 2 × 3 × ... × N\nFactorial of 0 = 1",
    examples: [
      { input: "5", output: "120" },
      { input: "0", output: "1" }
    ],
    hints: ["Use a loop from 1 to N", "Or use recursion: factorial(n) = n * factorial(n-1)"],
    starterCode: {
      javascript: 'const n = parseInt(require("fs").readFileSync("/dev/stdin","utf8").trim());\nlet result = 1;\nfor (let i = 2; i <= n; i++) result *= i;\nconsole.log(result);',
      python: 'n = int(input())\nresult = 1\nfor i in range(2, n+1):\n    result *= i\nprint(result)',
      java: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt();\n    long result = 1;\n    for (int i = 2; i <= n; i++) result *= i;\n    System.out.println(result);\n  }\n}',
      cpp: '#include<iostream>\nusing namespace std;\nint main() {\n  int n; cin >> n;\n  long long result = 1;\n  for (int i = 2; i <= n; i++) result *= i;\n  cout << result << endl;\n  return 0;\n}',
    }
  },
  {
    id: 6,
    title: "Check Prime",
    difficulty: "Medium",
    category: "Math",
    description: "Given an integer N, determine if it is a prime number.\n\nPrint 'YES' if prime, 'NO' otherwise.\n\nA prime number is greater than 1 and has no divisors other than 1 and itself.",
    examples: [
      { input: "7", output: "YES" },
      { input: "12", output: "NO" },
      { input: "1", output: "NO" }
    ],
    hints: ["Check divisibility from 2 to √N", "If any number divides N evenly, it's not prime"],
    starterCode: {
      javascript: 'const n = parseInt(require("fs").readFileSync("/dev/stdin","utf8").trim());\nfunction isPrime(n) {\n  if (n < 2) return false;\n  for (let i = 2; i <= Math.sqrt(n); i++)\n    if (n % i === 0) return false;\n  return true;\n}\nconsole.log(isPrime(n) ? "YES" : "NO");',
      python: 'import math\nn = int(input())\ndef is_prime(n):\n    if n < 2: return False\n    for i in range(2, int(math.sqrt(n))+1):\n        if n % i == 0: return False\n    return True\nprint("YES" if is_prime(n) else "NO")',
      java: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt();\n    boolean prime = n >= 2;\n    for (int i = 2; i <= Math.sqrt(n); i++)\n      if (n % i == 0) { prime = false; break; }\n    System.out.println(prime ? "YES" : "NO");\n  }\n}',
      cpp: '#include<iostream>\n#include<cmath>\nusing namespace std;\nint main() {\n  int n; cin >> n;\n  bool prime = n >= 2;\n  for (int i = 2; i <= sqrt(n); i++)\n    if (n % i == 0) { prime = false; break; }\n  cout << (prime ? "YES" : "NO") << endl;\n  return 0;\n}',
    }
  },
  {
    id: 7,
    title: "Fibonacci Series",
    difficulty: "Medium",
    category: "Math",
    description: "Print the first N numbers of the Fibonacci series.\n\nFibonacci: 0, 1, 1, 2, 3, 5, 8, 13, 21, ...\nEach number is the sum of the two preceding ones.",
    examples: [
      { input: "7", output: "0 1 1 2 3 5 8" },
      { input: "1", output: "0" }
    ],
    hints: ["Start with a=0, b=1", "Each step: temp=b, b=a+b, a=temp"],
    starterCode: {
      python: 'n = int(input())\na, b = 0, 1\nresult = []\nfor _ in range(n):\n    result.append(a)\n    a, b = b, a + b\nprint(" ".join(map(str, result)))',
      javascript: 'const n = parseInt(require("fs").readFileSync("/dev/stdin","utf8").trim());\nlet a = 0, b = 1, result = [];\nfor (let i = 0; i < n; i++) {\n  result.push(a);\n  [a, b] = [b, a + b];\n}\nconsole.log(result.join(" "));',
      java: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt();\n    long a = 0, b = 1;\n    StringBuilder sb = new StringBuilder();\n    for (int i = 0; i < n; i++) {\n      if (i > 0) sb.append(" ");\n      sb.append(a);\n      long temp = b; b = a + b; a = temp;\n    }\n    System.out.println(sb);\n  }\n}',
      cpp: '#include<iostream>\nusing namespace std;\nint main() {\n  int n; cin >> n;\n  long long a = 0, b = 1;\n  for (int i = 0; i < n; i++) {\n    if (i > 0) cout << " ";\n    cout << a;\n    long long t = b; b = a+b; a = t;\n  }\n  cout << endl; return 0;\n}',
    }
  },
  {
    id: 8,
    title: "Count Vowels",
    difficulty: "Medium",
    category: "Strings",
    description: "Given a string, count the number of vowels (a, e, i, o, u) in it.\n\nConsider both uppercase and lowercase vowels.",
    examples: [
      { input: "Hello World", output: "3" },
      { input: "Programming", output: "3" }
    ],
    hints: ["Convert to lowercase first", "Check if each character is in 'aeiou'"],
    starterCode: {
      python: 's = input()\ncount = sum(1 for c in s.lower() if c in "aeiou")\nprint(count)',
      javascript: 'const s = require("fs").readFileSync("/dev/stdin","utf8").trim();\nconst count = s.toLowerCase().split("").filter(c => "aeiou".includes(c)).length;\nconsole.log(count);',
      java: 'import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    String s = sc.nextLine().toLowerCase();\n    int count = 0;\n    for (char c : s.toCharArray())\n      if ("aeiou".indexOf(c) >= 0) count++;\n    System.out.println(count);\n  }\n}',
      cpp: '#include<iostream>\n#include<string>\nusing namespace std;\nint main() {\n  string s; getline(cin, s);\n  int count = 0;\n  string v = "aeiouAEIOU";\n  for (char c : s) if (v.find(c) != string::npos) count++;\n  cout << count << endl; return 0;\n}',
    }
  },
];

module.exports = { PROBLEMS };
