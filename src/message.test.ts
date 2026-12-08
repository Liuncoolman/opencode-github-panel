import { expect, test } from "bun:test"
import { commitPrompt, messageLanguage, stripFence } from "./message"

const context = { diff: "+const x = 1", truncated: false, subjects: ["fix: 修复登录", "feat: 新增导出"] }

test("commitPrompt carries the diff, the subjects and the language", () => {
  const prompt = commitPrompt(context)
  expect(prompt).toContain("+const x = 1")
  expect(prompt).toContain("- fix: 修复登录")
  expect(prompt).toContain("Simplified Chinese")
  expect(prompt).toContain("Conventional Commits")
})

test("commitPrompt writes in English when asked", () => {
  expect(commitPrompt(context, "en")).toContain("Write the subject and body in English")
})

test("messageLanguage follows the majority of the recent subjects", () => {
  expect(messageLanguage(["feat: add export", "fix: repair login"])).toBe("en")
  expect(messageLanguage(["feat: 新增导出", "chore: 升级依赖"])).toBe("zh")
  expect(messageLanguage([])).toBe("en")
  expect(commitPrompt(context, "auto")).toContain("Simplified Chinese")
  expect(commitPrompt({ ...context, subjects: ["feat: add export"] }, "auto")).toContain("Write the subject and body in English")
})

test("commitPrompt marks a truncated diff", () => {
  expect(commitPrompt({ ...context, diff: "+x", truncated: true })).toContain("Changes (truncated)")
})

test("stripFence unwraps a fenced reply and keeps plain text", () => {
  expect(stripFence("```text\nfeat(panel): add button\n```")).toBe("feat(panel): add button")
  expect(stripFence("fix: trim the reply\n")).toBe("fix: trim the reply")
  expect(stripFence("`feat(panel): add AI commit message button`")).toBe("feat(panel): add AI commit message button")
})
