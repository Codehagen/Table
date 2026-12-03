import { Demo } from "./demo"

import "./demo.css"

export default function Page() {
  return (
    <main className="demo">
      <header className="demo-head">
        <h1>Record Table</h1>
        <p>
          A spreadsheet-feel data table for React. Edit cells, filter, sort,
          drag columns, select by dragging, calculate totals. The agent on the
          right drives the same filters and sort through WebMCP tools.
        </p>
        <code className="demo-install">
          npx shadcn@latest add https://signalt-table.vercel.app/r/record-table.json
        </code>
      </header>
      <Demo />
    </main>
  )
}
