'use client'

import { useState, type FormEvent } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoices,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSubmit,
  QuestionnaireTitle
} from '@/components/ui/questionnaire'
import { formatChatAnswers, type ChatQuestion } from '@/shared/chat-question'

export function ChatQuestionCard({
  questions,
  onAnswer
}: {
  questions: readonly ChatQuestion[]
  onAnswer: (message: string) => void
}) {
  const [sent, setSent] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const answers = questions.map((_, index) =>
      data
        .getAll(`q${index}`)
        .map((value) => String(value).trim())
        .filter(Boolean)
    )
    setSent(true)
    onAnswer(formatChatAnswers(questions, answers))
  }

  return (
    <Card>
      <CardContent>
        <Questionnaire onSubmit={handleSubmit}>
          {questions.length > 1 && <QuestionnaireProgress />}
          {questions.map((item, index) => (
            <QuestionnaireItem
              key={item.question}
              name={`q${index}`}
              multiple={item.multiple}
              required
            >
              <QuestionnaireTitle>{item.question}</QuestionnaireTitle>
              <QuestionnaireChoices>
                {item.options.map((option) => (
                  <QuestionnaireChoice key={option} value={option}>
                    <span>{option}</span>
                  </QuestionnaireChoice>
                ))}
                <QuestionnaireInput
                  aria-label={`Jawaban lain untuk: ${item.question}`}
                  autoComplete="off"
                  placeholder="Jawaban lain…"
                />
              </QuestionnaireChoices>
              <QuestionnaireError>Pilih atau tulis satu jawaban.</QuestionnaireError>
            </QuestionnaireItem>
          ))}
          <QuestionnaireActions>
            <QuestionnairePrevious>Kembali</QuestionnairePrevious>
            <QuestionnaireNext>Lanjut</QuestionnaireNext>
            <QuestionnaireSubmit disabled={sent}>Kirim jawaban</QuestionnaireSubmit>
          </QuestionnaireActions>
        </Questionnaire>
      </CardContent>
    </Card>
  )
}
