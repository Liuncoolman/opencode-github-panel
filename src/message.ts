/** What a commit message is written from, as the `commitContext` method returns it. */
export interface CommitContext {
  diff: string
  truncated: boolean
  subjects: readonly string[]
}

/** Which language the message is written in: Chinese, English, or the one the recent subjects use. */
export type MessageLanguage = "zh" | "en" | "auto"

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/
const WORD = /[A-Za-z]{2,}/

/** The language most of the recent subjects are written in, so a new subject matches the repository's history. */
export function messageLanguage(subjects: readonly string[]): "zh" | "en" {
  const chinese = subjects.filter((line) => CJK.test(line)).length
  const english = subjects.filter((line) => !CJK.test(line) && WORD.test(line)).length
  return chinese > english ? "zh" : "en"
}

/** The prompt that asks for one commit message: the rules, the recent subjects, and the diff. */
export function commitPrompt(context: CommitContext, language: MessageLanguage = "zh"): string {
  const resolved = language === "auto" ? messageLanguage(context.subjects) : language
  const subjects = context.subjects
    .slice(0, 5)
    .map((line) => `- ${line}`)
    .join("\n")
  return [
    "Write one git commit message for the changes below.",
    "",
    "Rules:",
    "- Conventional Commits: `type(scope): subject`, with an optional scope. Use feat, fix, docs, style, refactor, perf, test, build, ci, chore or revert.",
    "- The first line is at most 72 characters, in the imperative mood, without a trailing period.",
    "- No emoji, no `Generated with`, no AI signature and no co-author trailer.",
    "- Add a body only when the change needs explaining: one blank line after the subject, wrapped at 72 characters.",
    resolved === "zh"
      ? "- Write the subject and body in Simplified Chinese, keeping the type and scope in English. Example: `feat(panel): 新增 AI 生成提交信息按钮`."
      : "- Write the subject and body in English.",
    "- Reply with the commit message only: no preamble, no commentary, no code fence.",
    "",
    subjects ? `Recent commits:\n${subjects}` : "Recent commits: none yet.",
    "",
    `Changes${context.truncated ? " (truncated)" : ""}:`,
    context.diff.trim() || "(no diff)",
  ].join("\n")
}

/** The message inside a reply, with a code fence or inline backticks removed when the model wrapped it in one anyway. */
export function stripFence(reply: string): string {
  const text = reply.trim()
  const fenced = /^```[^\n]*\n([\s\S]*?)\n?```$/.exec(text)
  const inner = (fenced?.[1] ?? text).trim()
  const inline = /^`([^`\n]+)`$/.exec(inner)
  return (inline?.[1] ?? inner).trim()
}
