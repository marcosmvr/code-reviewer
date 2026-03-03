# 🔍 Code Reviewer Agent

An AI-powered CLI tool that performs automated code reviews using **Llama 3.3** via the **Groq API**. Built with TypeScript, it analyzes your files for code quality, security vulnerabilities, and performance issues — directly from your terminal.

<br />

## ✨ Features

- 🤖 **AI Agent Loop** — uses tool calling to autonomously read and analyze files
- 🌐 **Multi-language support** — TypeScript, JavaScript, PHP/Laravel, Python, Go, Java
- 🔍 **Auto language detection** — inferred from file extension automatically
- 📋 **Structured review** — critical issues, improvements, highlights, and refactoring suggestions
- 💾 **Export to Markdown** — save any review as a `.md` file with `--output`
- ⚡ **Powered by Groq** — blazing fast inference with Llama 3.3 70B
- 🎨 **Beautiful CLI** — colored output, loading spinner, and clean formatting

<br />

## 📋 Review Output Format

Every review is structured into four sections:

| Section                       | Description                             |
| ----------------------------- | --------------------------------------- |
| 🔴 **Critical Issues**        | Security flaws, bugs, breaking patterns |
| 🟡 **Suggested Improvements** | Non-critical but impactful changes      |
| 🟢 **Positive Highlights**    | What the code does well                 |
| 💡 **Refactoring Suggestion** | Concrete code example when applicable   |

<br />

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- A free [Groq API key](https://console.groq.com)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/code-reviewer.git
cd code-reviewer

# Install dependencies
npm install -g .

# Set up environment variables
cp .env.example .env
```

Open `.env` and add your Groq API key:

```env
GROQ_API_KEY=gsk_your_key_here
```

<br />

## 💻 Usage

### Basic review

```bash
review ./src/UserService.ts
```

### Force a specific language

```bash
review ./app/Services/PaymentService.php --lang PHP
```

### Save the review to a Markdown file

```bash
review ./src/index.ts --output review.md
```

### All options

```
Usage: review <file> [options]

Arguments:
  file                      Path to the file to review

Options:
  -l, --lang <language>     Force a specific language (e.g. TypeScript, PHP)
  -o, --output <file>       Save the review to a .md file
  -V, --version             Output the version number
  -h, --help                Display help
```

<br />

## 🧠 How It Works

This tool implements a **ReAct agent loop** — the same pattern used in production AI systems:

```
User Input
    │
    ▼
 LLM reasons about the task
    │
    ├── needs to read a file? ──► executes read_file tool ──► returns content to LLM
    │
    └── has enough context? ──► generates structured review
```

1. The agent receives the file path as input
2. It calls the `read_file` tool to fetch the file contents
3. The LLM analyzes the code against quality, security, and performance criteria
4. The structured review is printed to the terminal (and optionally saved)

The agent loop runs for a maximum of **10 iterations**, preventing infinite loops while allowing multi-step reasoning when needed.

<br />

## 🛠️ Tech Stack

| Technology                                            | Role                 |
| ----------------------------------------------------- | -------------------- |
| [TypeScript](https://www.typescriptlang.org/)         | Language             |
| [Groq SDK](https://console.groq.com/docs)             | LLM API client       |
| [Llama 3.3 70B](https://console.groq.com/docs/models) | Underlying AI model  |
| [Commander.js](https://github.com/tj/commander.js)    | CLI argument parsing |
| [Chalk](https://github.com/chalk/chalk)               | Terminal styling     |
| [Ora](https://github.com/sindresorhus/ora)            | Loading spinner      |

<br />

## 📁 Project Structure

```
code-reviewer/
├── src/
│   └── main.ts       # CLI entry point, agent loop, tools and prompts
├── .env.example       # Environment variable template
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

<br />

## 🌍 Supported Languages

| Extension     | Language      |
| ------------- | ------------- |
| `.ts`, `.tsx` | TypeScript    |
| `.js`, `.jsx` | JavaScript    |
| `.php`        | PHP / Laravel |
| `.py`         | Python        |
| `.go`         | Go            |
| `.java`       | Java          |

> Any other extension will be reviewed as generic code. You can always force a language with `--lang`.

<br />

## 📄 License

MIT © [marcosmvr](https://github.com/marcosmvr)
