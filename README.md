# Web Builder SG

An AI website builder that turns a text prompt into a single-page website built **only** from
[LifeSG React Design System](https://github.com/LifeSG/react-design-system) components.

Type a prompt → press **Generate** → watch the agent's thinking steps → get a live **Preview** and the
matching React **Code**.

- **Frontend:** Next.js 16 (App Router) + React 19 + LifeSG Design System v3.5
- **Backend:** Next.js API route (Node.js) running a **LangGraph.js** agent (plan → generate → validate → codegen)
- **LLM:** Anthropic (default) or OpenAI, via LangChain

---

## How to run

**Prerequisites:** Node.js 20.9+ and an Anthropic (or OpenAI) API key.

```bash
npm install
cp .env.example .env.local      # then put your API key in .env.local
npm run dev                     # http://localhost:3000
```

`.env.local`:

| Variable | Default | Notes |
|---|---|---|
| `LLM_PROVIDER` | `anthropic` | `anthropic` or `openai` |
| `ANTHROPIC_API_KEY` | – | required for Anthropic |
| `ANTHROPIC_MODEL` | see `.env.example` | model name |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | – | both required when `LLM_PROVIDER=openai` |
| `MAX_GENERATION_RETRIES` | `2` | self-correction attempts after validation errors (0–5) |

Other scripts:

| Command | What it does |
|---|---|
| `npm test` | 41 unit tests (validator, codegen, renderer, agent graph with a fake LLM, streaming) |
| `npm run typecheck` | TypeScript strict check |
| `npm run build && npm start` | production build |
| `npm run agent:try -- "a page for …"` | run the agent once in the terminal and print each step + the code |

A typical generation takes **20–40 seconds** and makes 2–4 LLM calls.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser: React + LifeSG"]
    PP["PromptPanel<br/>Form.Textarea + Button"]
    UG["useGenerate hook<br/>reads SSE stream"]
    TS["ThinkingSteps<br/>Timeline"]
    RP["ResultsPanel<br/>Tab: Preview / Code"]
    SR["SpecRenderer<br/>JSON to LifeSG components"]
    CV["CodeView<br/>generated TSX"]
    PP --> UG
    UG --> TS
    UG --> RP
    RP --> SR
    RP --> CV
  end

  subgraph Server["Next.js API route: POST /api/generate"]
    subgraph Agent["LangGraph agent"]
      PL[plan] --> GE[generate]
      GE --> VA[validate]
      VA -- "errors and retries left" --> GE
      VA -- "valid or out of retries" --> CG[codegen]
    end
    CAT[("Component catalog<br/>zod schemas")]
  end

  LLM[("LLM<br/>Anthropic or OpenAI")]

  UG -- "POST prompt" --> PL
  CG -- "SSE: step, result, error" --> UG
  PL --> LLM
  GE --> LLM
  VA --> CAT
  CG --> CAT
  SR --> CAT
```

### How a prompt becomes a page

1. **plan** (LLM): reads the prompt and returns a page title plus an ordered list of sections.
2. **generate** (LLM): returns the page as a **JSON component tree**, e.g.
   `{"type":"Card","children":[{"type":"Typography.HeadingSM","children":["Free"]}]}`.
   The system prompt contains the full component catalog, generated from the zod schemas.
3. **validate** (code): checks every node against the **component catalog**: known component? allowed props
   and values? allowed parent/children? On errors, the agent goes back to **generate** with the exact error
   list (e.g. `root.children[3] (Layout.Content): must be a direct child of Page`) so the model fixes its own
   output. If retries run out, invalid parts are removed and the user still gets a page, with a warning.
4. **codegen** (code): turns the same JSON into a self-contained TSX file with the right imports.

Each finished node is streamed to the browser as a **thinking step** over Server-Sent Events.

### Key design decisions

| Decision | Why |
|---|---|
| The LLM outputs **JSON, not JSX** | Nothing the model writes is ever executed (no `eval`, no `dangerouslySetInnerHTML`). The JSON can be validated precisely and rendered safely. |
| **Whitelist catalog** with strict zod schemas | The model can only use real LifeSG components with real props; made-up components or props are caught and sent back for fixing. |
| **Simplified props + adapters** | The model writes easy props (`Navbar links: [{label, href}]`, `ColDiv mobileCols/desktopCols`); one adapter turns them into real LifeSG props for **both** the Preview and the Code, so they always match. |
| **Validate-and-retry loop** in LangGraph | Makes output reliable without asking for perfect first attempts. |
| **Deterministic codegen** | Code view costs no extra LLM call and is checked: generated code type-checks against LifeSG's types. |
| **One Next.js app** | Frontend and Node backend in one repo, one command to run. |

---

## LifeSG components used, and why

### In the builder interface

| Component | Used for | Why |
|---|---|---|
| `DSThemeProvider` + `LifeSGTheme` | App-wide theme | All colours, fonts, spacing and breakpoints come from LifeSG tokens. |
| `Layout.Content`, `Layout.ColDiv` | Page grid | Responsive 12/8-column grid: prompt and results side by side on desktop, stacked on mobile, with no custom media queries. |
| `Card` | Prompt and results panels | Groups each area visually. |
| `Typography.*` | All headings and text | Consistent type scale. |
| `Form.Textarea` | Prompt input | Large multi-line input with a built-in label, hint and character limit. |
| `Button.Default` / `Button.Small` | Generate, Stop, examples, Copy | Built-in `loading` spinner for the generic loading state; `secondary`/`light` styles for less important actions. |
| `Tab` + `Tab.Item` | **Preview / Code** switch | The view-options control the brief asks for. |
| `Timeline` | Thinking steps | Its `current` / `completed` / `error` states map directly onto agent steps. |
| `Alert` | Errors and warnings | Standard feedback colours and icons. |
| `Accordion` | "How this page was generated" | Keeps the step log available but out of the way. |

Custom CSS is limited to a few small layout wrappers, and those use LifeSG theme tokens
(`Spacing`, `Colour`, `Radius`, `Border`) rather than hard-coded values.

### Components the AI may use in generated pages (34)

| Group | Components | Why these |
|---|---|---|
| Page structure | `Layout.Content`, `Layout.ColDiv`, `Card`, `BoxContainer`, `Accordion` + `Accordion.Item`, `Divider` | Sections, responsive columns, grouping, FAQs. |
| Navigation | `Navbar`, `Breadcrumb`, `Footer` | Header and footer of a real site. |
| Text | `Typography.HeadingXXL…XS`, `BodyBL/MD/SM`, `LinkMD` | The full text hierarchy. |
| Actions | `Button.Default`, `Button.Small`, `Button.Large` | Calls to action. |
| Forms | `Form.Input`, `Form.Textarea`, `Form.Select`, `Form.DateInput`, `Toggle` | Most sign-up / application forms. |
| Feedback | `Alert`, `Tag`, `Pill`, `Timeline` | Notices, statuses, step-by-step processes. |

The list is deliberately focused: components with simple, well-defined props that cover typical landing,
event and form pages. Fewer components keep the prompt small and the output reliable. To add one, add an
entry to `src/lib/catalog.ts` and `src/lib/registry.tsx`.

Navbar and Footer have the government masthead and LifeSG logos switched off, so generated demo pages do not
look like an official government site.

---

## Project structure

```
src/
├─ app/
│  ├─ layout.tsx               root HTML, font, providers
│  ├─ page.tsx                 builder screen
│  └─ api/generate/route.ts    POST endpoint → LangGraph agent → SSE stream
├─ components/
│  ├─ PromptPanel.tsx          prompt, Generate / Stop, examples
│  ├─ ResultsPanel.tsx         states + Preview / Code tabs
│  ├─ ThinkingSteps.tsx        agent steps (Timeline)
│  ├─ SpecRenderer.tsx         JSON → LifeSG components (+ error boundary)
│  ├─ CodeView.tsx             code block + Copy
│  └─ Providers.tsx            styled-components SSR + LifeSG theme
├─ hooks/useGenerate.ts        request, stream reading, cancel
└─ lib/
   ├─ spec.ts                  JSON page format + size limits
   ├─ catalog.ts               component whitelist: zod props, rules, adapters
   ├─ registry.tsx             catalog name → React component
   ├─ validate.ts              checker → errors + cleaned tree
   ├─ codegen.ts               JSON → TSX
   ├─ sse.ts                   Server-Sent Events helpers
   └─ agent/                   llm.ts, prompts.ts, state.ts, nodes.ts, graph.ts, steps.ts
scripts/try-agent.ts           run the agent from the terminal
DESIGN.md                      detailed design notes
```

---

## Limitations and next steps

- Generated pages are skeletons: form fields in the **Code** view have no state or submit handling
  (the **Preview** has working state for select, date and toggle fields).
- No image component is in the catalog yet.
- Each generation starts from scratch; a "refine this page" follow-up prompt would be a natural next feature.
- No rate limiting on `/api/generate`; add it before deploying publicly.
