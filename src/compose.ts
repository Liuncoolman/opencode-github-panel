import { Option, Schema } from "effect"
import type { Plugin } from "@opencode/plugin"
import type { Backend } from "./backend"
import { commitPrompt, stripFence, type MessageLanguage } from "./message"

/** The plugin's `options.commitMessage`: `{ "model": "provider/model", "language": "zh" | "en" | "auto" }`. */
const Settings = Schema.Struct({
  /** `provider/model`, such as `opencode-go/deepseek-v4.1-flash`; unset uses the composer's model. */
  model: Schema.optional(Schema.String),
  language: Schema.optional(Schema.Literals(["zh", "en", "auto"])),
})

/** "provider/model" as the client's model reference, or undefined when it does not look like one. */
function modelRef(value: string | undefined) {
  if (!value) return undefined
  const at = value.indexOf("/")
  if (at <= 0 || at === value.length - 1) return undefined
  return { providerID: value.slice(0, at), id: value.slice(at + 1) }
}

/**
 * Writing commit messages in the server part: the panel sends the repository and the model the composer uses, and gets
 * one message back. `experimental.generate.text` is stateless — no session, no history, no tools — so a commit message
 * costs one request and leaves the session as it was. `options.commitMessage.model` overrides the composer's model.
 */
export function createCompose(input: { ctx: Plugin.Context; backend: Backend }) {
  const ctx = input.ctx
  const settings = Option.getOrUndefined(Schema.decodeUnknownOption(Settings)(ctx.options.commitMessage ?? {})) ?? {}
  const configured = modelRef(settings.model)
  const language: MessageLanguage = settings.language ?? "zh"
  if (settings.model && !configured) console.warn(`[github-panel] options.commitMessage.model must be "provider/model", not "${settings.model}".`)

  const methods = {
    commitMessage: async (args: {
      cwd: string
      maxChars: number
      model?: { providerID: string; id: string; variant?: string }
    }) => {
      const context = await input.backend.commitContext({ cwd: args.cwd, maxChars: args.maxChars }, {})
      if (!context.diff.trim()) throw new Error("There are no changes to describe.")
      const model = configured ?? args.model
      const result = await ctx.experimental.generate.text({ prompt: commitPrompt(context, language), ...(model ? { model } : {}) })
      const text = stripFence(result.text)
      if (!text) throw new Error("The model returned no message. Try again, or configure another model in options.commitMessage.model.")
      return { text }
    },
  }

  return { methods }
}
