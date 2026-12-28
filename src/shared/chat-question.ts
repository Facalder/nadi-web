import { z } from 'zod'

const PREFIX = 'tanya:'

export const chatQuestionSchema = z.object({
  question: z.string().trim().min(4).max(200),
  options: z.array(z.string().trim().min(1).max(80)).max(5).default([]),
  multiple: z.boolean().default(false)
})

export type ChatQuestion = z.infer<typeof chatQuestionSchema>

export const chatQuestionsSchema = z.array(chatQuestionSchema).min(1).max(4)

export function encodeChatQuestion(question: ChatQuestion): string {
  return `${PREFIX}${JSON.stringify(question)}`
}

export function isChatQuestion(followup: string): boolean {
  return followup.startsWith(PREFIX)
}

export function decodeChatQuestions(followups: readonly string[]): ChatQuestion[] {
  return followups.filter(isChatQuestion).flatMap((entry) => {
    try {
      const parsed = chatQuestionSchema.safeParse(JSON.parse(entry.slice(PREFIX.length)))
      return parsed.success ? [parsed.data] : []
    } catch {
      return []
    }
  })
}

export function formatChatAnswers(
  questions: readonly ChatQuestion[],
  answers: readonly (readonly string[])[]
): string {
  return questions
    .map((item, index) => `${item.question} ${(answers[index] ?? []).join(', ') || '-'}`)
    .join('\n')
}
