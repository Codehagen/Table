/*
 * Ready-made flows: the same plan readFlow returns, so they're set up with
 * applyFlowPlan the same way. Only steps that exist (FLOW_STEPS). `line` says
 * what you end up with, not which steps run. Shared by client and
 * server.
 */

import { flowStepOf, type FlowPlan, type FlowStepKey } from "./flow-read"
import type { RunIf } from "./run-if"

export type FlowTemplate = {
  id: string
  name: string
  /** One sentence about what you end up with. */
  line: string
  plan: FlowPlan
}

const step = (key: FlowStepKey, runIf: RunIf | null = null) => ({
  key,
  label: flowStepOf(key).label,
  runIf,
})

const passes: RunIf = { column: "passer", operator: "contains", value: "Yes" }

const plan = (p: Pick<FlowPlan, "name" | "kinds" | "notify" | "steps">) => ({
  search: "",
  days: 30 as const,
  notes: [],
  added: [],
  ignored: "",
  ...p,
})

export const FLOW_TEMPLATES: FlowTemplate[] = [
  {
    id: "nye-ledere-hubspot",
    name: "New CEOs to HubSpot",
    line: "Companies that get a new CEO land in HubSpot with the CEO's email.",
    plan: plan({
      name: "New CEOs to HubSpot",
      kinds: ["new_ceo"],
      notify: false,
      steps: [
        step("leder"),
        step("epost"),
        step("crm-hubspot", {
          column: "epost",
          operator: "notEmpty",
          value: "",
        }),
      ],
    }),
  },
  {
    id: "nytt-regnskap",
    name: "New financials",
    line: "You get a bell notification when a company files accounts with a clear change, with revenue, profit and whether it's a fit for you.",
    plan: plan({
      name: "New financials",
      kinds: ["accounts"],
      notify: true,
      steps: [step("omsetning"), step("resultat"), step("passer")],
    }),
  },
  {
    id: "ansetter-hubspot",
    name: "Companies hiring",
    line: "Companies that are hiring and a good fit land in HubSpot with CEO, email and mobile.",
    plan: plan({
      name: "Companies hiring",
      kinds: ["hiring"],
      notify: false,
      steps: [
        step("leder"),
        step("epost"),
        // Mobile costs the most: only for companies that fit.
        step("mobil", passes),
        step("passer"),
        step("crm-hubspot", passes),
      ],
    }),
  },
]
