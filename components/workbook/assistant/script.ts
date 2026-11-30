import { createChat } from "@shadcn/helpers/ai-sdk"
import type { UIMessage } from "ai"

/*
 * Mock conversations for the chat in the workbook. They stream through real
 * useChat via @shadcn/helpers/ai-sdk, without a model or API route, so the parts
 * behave as they will against a model. Swap for /api/chat once the model is
 * wired up; the tools and message type below are the contract.
 *
 * The numbers in the replies come from the table the user sees (`Ctx`), so the
 * mock never says anything the table doesn't show.
 */

/** The agent's tools. The name is what the model calls. */
export type AsstTools = {
  /** Reads columns in the table. Shown as a step in the trace. */
  les_kolonner: {
    input: { kolonner: string[]; rader: number }
    output: { lest: number }
  }
  /** Rows that answer a question, shown as an excerpt of the table. */
  finn_rader: {
    input: { sporsmal: string; kolonne: string }
    output: {
      treff: number
      rader: { id: string; navn: string; verdi: string }[]
    }
  }
  /** Suggestion for a new column. The user adds it from the card. */
  foresla_kolonne: {
    input: {
      key: string
      label: string
      kilde: string
      kr: number
      begrunnelse: string
      rader: number
    }
    output: { vist: true }
  }
  /** One or more questions with choices. The turn pauses until the user answers. */
  spor: {
    input: { sporsmal: { sporsmal: string; valg: string[] }[] }
    output: { svar: { sporsmal: string; svar: string }[] }
  }
  /** Runs a column. Needs approval, because it spends credits. */
  kjor_kolonne: {
    input: { key: string; label: string; rader: number; kr: number }
    output: { startet: number }
  }
}

export type AsstMetadata = {
  /** Milliseconds per reasoning part, in message order. */
  reasoningDurations?: Record<number, number>
}

export type AsstMessage = UIMessage<
  AsstMetadata,
  Record<string, never>,
  AsstTools
>

/** What the mock knows about the table right now. */
export type Ctx = {
  rader: number
  passer: number
  medLeder: number
  harEpost: boolean
  /** Highest revenue first. */
  topp: { id: string; navn: string; verdi: string }[]
  epostKr: number
}

export type Scenario = "epost" | "omsetning"

export const prompts: {
  id: Scenario
  /** Short label on the button in the empty state. */
  label: string
  text: string
  hint: string
}[] = [
  {
    id: "epost",
    label: "Email for the CEO",
    text: "Find the CEO's email for the companies that are a good fit",
    hint: "Builds a column",
  },
  {
    id: "omsetning",
    label: "Highest revenue",
    text: "Which companies have the highest revenue?",
    hint: "Reads the table",
  },
]

const nb = new Intl.NumberFormat("en-US")

export type AsstChat = ReturnType<typeof createChat<AsstMessage>>

export function scenario(id: Scenario, ctx: Ctx): AsstChat {
  const chat = createChat<AsstMessage>({ messageIdPrefix: `asst-${id}` })
  const prompt = prompts.find((p) => p.id === id)!.text

  if (id === "omsetning") {
    const forste = ctx.topp[0]
    return chat.user(prompt).assistant(
      ({ writer }) => {
        writer.reasoning(
          "The user wants to know who has the most revenue. Revenue lives on the company, so I read the column and sort descending. Five rows is enough for an excerpt.",
          { delayMs: 12 }
        )
        writer
          .tool("les_kolonner", {
            title: "Reading Revenue",
            input: { kolonner: ["Revenue"], rader: ctx.rader },
          })
          .sleep(700)
          .output({ lest: ctx.rader })
        writer
          .tool("finn_rader", {
            title: "Sorting by revenue",
            input: { sporsmal: prompt, kolonne: "Revenue" },
          })
          .sleep(500)
          .output({ treff: ctx.topp.length, rader: ctx.topp })
        writer.text(
          forste
            ? [
                `**${forste.navn}** has the highest revenue of the ${nb.format(ctx.rader)} rows, at ${forste.verdi}.`,
                "",
                `- The excerpt shows the top ${ctx.topp.length}. Click a name to open the company.`,
                `- ${nb.format(ctx.rader - ctx.topp.length)} rows have lower or no revenue.`,
                "",
                "Want me to create a view that sorts the table this way?",
              ].join("\n")
            : "None of the rows have revenue yet. Add the **Revenue** column and I can sort by it."
        )
      },
      { metadata: { reasoningDurations: { 0: 2300 } } }
    )
  }

  const kjorer = (svar = "") =>
    svar.startsWith("All")
      ? ctx.rader
      : svar.startsWith("Try")
        ? Math.min(3, ctx.passer || ctx.rader)
        : ctx.passer || ctx.rader

  return chat
    .user(prompt)
    .assistant(
      ({ writer }) => {
        writer.reasoning(
          "I need the rows that are a good fit and have a CEO. \"Good fit?\" and \"CEO\" already exist, so I read them before suggesting anything that costs credits.",
          { delayMs: 12 }
        )
        writer
          .tool("les_kolonner", {
            title: "Reading Good fit? and CEO",
            input: {
              kolonner: ["Good fit?", "CEO"],
              rader: ctx.rader,
            },
          })
          .sleep(900)
          .output({ lest: ctx.rader * 2 })
        writer.text(
          `**${nb.format(ctx.passer)} of ${nb.format(ctx.rader)} rows** are a good fit, and ${nb.format(ctx.medLeder)} of them have a CEO. ${ctx.harEpost ? "The Email column already exists, so I'll fill the empty cells" : "I'll find emails"} with a waterfall:\n\n1. Proff first\n2. Then the other sources, until one finds a match`
        )
        writer
          .tool("foresla_kolonne", {
            title: "Suggesting the Email column",
            input: {
              key: "epost",
              label: "Email",
              kilde: "Waterfall",
              kr: ctx.epostKr,
              begrunnelse:
                "Work email for the CEO. Only charged on a match.",
              rader: ctx.passer || ctx.rader,
            },
          })
          .output({ vist: true })
        writer.tool("spor", {
          input: {
            sporsmal: [
              {
                sporsmal: "Which rows should I run?",
                valg: [
                  `Only the ${nb.format(ctx.passer)} that fit`,
                  `All ${nb.format(ctx.rader)} rows`,
                  "Try 3 rows first",
                ],
              },
              {
                sporsmal: "What should I do when no source finds the email?",
                valg: [
                  "Leave the cell empty",
                  "Use post@ on the domain",
                  "Flag the row for follow-up",
                ],
              },
            ],
          },
        })
      },
      { metadata: { reasoningDurations: { 0: 1800 } } }
    )
    .assistant(({ writer, toolCall }) => {
      const svar =
        toolCall?.name === "spor" && toolCall.output ? toolCall.output.svar : []
      const n = kjorer(svar[0]?.svar)
      const tom = svar[1]?.svar
      writer.text(
        `Then I'll run Email on **${nb.format(n)} rows**. It costs up to ${nb.format(n * ctx.epostKr)} credits, and only matches are charged.${tom ? ` No match: ${tom.toLowerCase()}.` : ""}`
      )
      writer.tool("kjor_kolonne", {
        input: { key: "epost", label: "Email", rader: n, kr: ctx.epostKr },
        needsApproval: true,
        output: { startet: n },
      })
    })
    .assistant(({ writer, toolCall }) => {
      writer.text(
        toolCall?.approved
          ? "The run has started. Cells in Email fill in as it goes, and coverage shows in the column header."
          : "Okay, I won't run anything. The column suggestion is above if you want to add it yourself."
      )
    })
}

/** The reply when the user writes something the mock doesn't have. */
export const fallback =
  "This is a preview with scripted conversations. Pick one of the suggestions to see how it works."
