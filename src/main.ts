#!/usr/bin/env tsx

import Groq from 'groq-sdk'
import * as fs from 'fs'
import * as path from 'path'
import { Command } from 'commander'
import chalk from 'chalk'
import ora from 'ora'
import { fileURLToPath } from 'url'
import { resolve } from 'path'
import { config } from 'dotenv'
import { select } from '@inquirer/prompts'

type GroqTool = Groq.Chat.Completions.ChatCompletionTool
type GroqMessage = Groq.Chat.Completions.ChatCompletionMessageParam

const __dirname = fileURLToPath(new URL('.', import.meta.url))
config({ path: resolve(__dirname, '../.env') })

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

// ─── UI Helpers ─────────────────────────────────────────────────────────────

const ui = {
  header: () => {
    console.log()
    console.log(chalk.bold.cyan('  ╔══════════════════════════════════╗'))
    console.log(
      chalk.bold.cyan('  ║') +
        chalk.bold.white('     🔍 Code Reviewer Agent        ') +
        chalk.bold.cyan('║'),
    )
    console.log(chalk.bold.cyan('  ╚══════════════════════════════════╝'))
    console.log()
  },

  info: (msg: string) =>
    console.log(chalk.bold.blue('  ℹ ') + chalk.white(msg)),

  success: (msg: string) =>
    console.log(chalk.bold.green('  ✔ ') + chalk.white(msg)),

  error: (msg: string) =>
    console.log(chalk.bold.red('  ✖ ') + chalk.white(msg)),

  warn: (msg: string) =>
    console.log(chalk.bold.yellow('  ⚠ ') + chalk.white(msg)),

  divider: () =>
    console.log(chalk.dim('  ─────────────────────────────────────')),

  review: (content: string) => {
    console.log()
    ui.divider()
    console.log(chalk.bold.white('  📋 REVIEW RESULT'))
    ui.divider()
    console.log()

    // Colorize markdown headers in the terminal output
    const lines = content.split('\n')
    for (const line of lines) {
      if (line.startsWith('## 🔴') || line.startsWith('## ❌')) {
        console.log(chalk.bold.red('  ' + line))
      } else if (line.startsWith('## 🟡') || line.startsWith('## ⚠')) {
        console.log(chalk.bold.yellow('  ' + line))
      } else if (line.startsWith('## 🟢') || line.startsWith('## ✅')) {
        console.log(chalk.bold.green('  ' + line))
      } else if (line.startsWith('## 💡')) {
        console.log(chalk.bold.cyan('  ' + line))
      } else if (line.startsWith('## ') || line.startsWith('# ')) {
        console.log(chalk.bold.white('  ' + line))
      } else if (line.startsWith('```')) {
        console.log(chalk.dim('  ' + line))
      } else if (line.trim() === '') {
        console.log()
      } else {
        console.log(chalk.white('  ' + line))
      }
    }

    console.log()
    ui.divider()
  },
}

async function askLanguagePreference(): Promise<'english' | 'portuguese'> {
  const lang = await select({
    message: 'Choose the review language:',
    choices: [
      { name: '🇺🇸  English', value: 'english' as const },
      { name: '🇧🇷  Português', value: 'portuguese' as const },
    ],
  })
  return lang
}

// ─── Tools ──────────────────────────────────────────────────────────────────

const tools: GroqTool[] = [
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Reads the content of a file from the file system',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Relative or absolute path to the file',
          },
        },
        required: ['path'],
      },
    },
  },
]

function executeTool(name: string, args: Record<string, string>): string {
  if (name === 'read_file') {
    return fs.existsSync(args.path)
      ? fs.readFileSync(args.path, 'utf-8')
      : `ERROR: File not found: ${args.path}`
  }
  return 'ERROR: Unknown tool'
}

// ─── Agent ──────────────────────────────────────────────────────────────────

function detectLanguage(file: string, langFlag?: string): string {
  if (langFlag) return langFlag
  const ext = path.extname(file).toLowerCase()
  const map: Record<string, string> = {
    '.ts': 'TypeScript',
    '.tsx': 'TypeScript',
    '.js': 'JavaScript',
    '.jsx': 'JavaScript',
    '.php': 'PHP/Laravel',
    '.py': 'Python',
    '.go': 'Go',
    '.java': 'Java',
  }
  return map[ext] ?? 'code'
}

function buildSystemPrompt(
  language: string,
  reviewLang: 'english' | 'portuguese',
): string {
  const instruction =
    reviewLang === 'portuguese'
      ? 'You MUST respond entirely in Brazilian Portuguese (pt-BR).'
      : 'You MUST respond entirely in English.'

  return `You are a senior software engineer specialized in ${language}.${instruction}
Analyze the file and ALWAYS evaluate:
1. Overall code quality (readability, structure, best practices)
2. Security (unsanitized inputs, data exposure, vulnerabilities)
3. Performance (unnecessary loops, blocking operations, optimizations)

ALWAYS respond in this exact format:
## 🔴 Critical Issues
(if none, write "None")

## 🟡 Suggested Improvements

## 🟢 Positive Highlights

## 💡 Refactoring Suggestion
(only include if there is a significant improvement to show)`
}

async function runAgent(
  file: string,
  language: string,
  reviewLang: 'english' | 'portuguese',
): Promise<string> {
  const messages: GroqMessage[] = [
    { role: 'system', content: buildSystemPrompt(language, reviewLang) },
    {
      role: 'user',
      content: `Read and perform a full code review of the file: ${file}`,
    },
  ]

  const MAX_ITERATIONS = 10

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages,
      tools,
      tool_choice: 'auto',
    })

    const choice = response.choices[0]
    const message = choice.message

    // LLM finished — return final response
    if (choice.finish_reason === 'stop') {
      return message.content ?? ''
    }

    // LLM wants to use a tool
    if (choice.finish_reason === 'tool_calls' && message.tool_calls) {
      // Append the LLM decision to the history
      messages.push({
        role: 'assistant',
        content: message.content ?? null,
        tool_calls: message.tool_calls,
      })

      // Execute each tool and append the results
      for (const toolCall of message.tool_calls) {
        const args = JSON.parse(toolCall.function.arguments) as Record<
          string,
          string
        >
        const result = executeTool(toolCall.function.name, args)

        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: result,
        })
      }

      // Back to top — LLM will process the tool results
      continue
    }

    break // Unexpected finish_reason — exit loop
  }

  return 'Error: agent finished without a final response'
}

// ─── CLI ────────────────────────────────────────────────────────────────────

const program = new Command()

program
  .name('agent-review')
  .description('AI agent for automated code review')
  .version('1.0.0')
  .argument('<file>', 'Path to the file to review')
  .option(
    '-l, --lang <language>',
    'Force a specific language (e.g. TypeScript, PHP)',
  )
  .option('-o, --output <file>', 'Save the review to a .md file')
  .action(async (file: string, options: { lang?: string; output?: string }) => {
    ui.header()

    // Validate file exists
    if (!fs.existsSync(file)) {
      ui.error(`File not found: ${chalk.bold(file)}`)
      process.exit(1)
    }

    // Validate API key
    if (!process.env.GROQ_API_KEY) {
      ui.error('GROQ_API_KEY not found. Create a .env file with your API key.')
      process.exit(1)
    }

    const reviewLang = await askLanguagePreference()
    console.log()

    const language = detectLanguage(file, options.lang)
    const size = fs.statSync(file).size
    const lines = fs.readFileSync(file, 'utf-8').split('\n').length

    ui.info(`File:      ${chalk.bold.cyan(file)}`)
    ui.info(`Language:  ${chalk.bold.cyan(language)}`)
    ui.info(
      `Size:      ${chalk.bold.cyan(`${lines} lines · ${(size / 1024).toFixed(1)} KB`)}`,
    )
    console.log()

    const spinner = ora({
      text: chalk.dim('Analyzing code with Llama 3.3...'),
      color: 'cyan',
    }).start()

    try {
      const review = await runAgent(file, language, reviewLang)

      spinner.succeed(chalk.green('Review complete!'))

      ui.review(review)

      // Save to file if --output was provided
      if (options.output) {
        const markdown = `# Code Review — ${path.basename(file)}\n\n> Generated by agent-review on ${new Date().toLocaleString('en-US')}\n\n${review}`
        fs.writeFileSync(options.output, markdown, 'utf-8')
        ui.success(`Review saved to: ${chalk.bold.cyan(options.output)}`)
        console.log()
      }
    } catch (err) {
      spinner.fail(chalk.red('Agent execution failed'))
      const message = err instanceof Error ? err.message : String(err)
      ui.error(message)
      process.exit(1)
    }
  })

program.parse()
