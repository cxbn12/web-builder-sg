# Detailed Design — "Web Builder SG" (AI website builder on LifeSG Design System)

## 1. What we are building

A Next.js app where a user types a prompt ("A landing page for a community
health screening event with a sign-up form"), clicks **Generate**, watches the
agent's thinking steps, and gets back a single-page website built **only** from
LifeSG React Design System components, shown in a **Preview / Code** tab.

## 2. Key design decisions

| # | Decision | Why |
|---|----------|-----|
| D1 | **One Next.js (App Router) project** — React frontend + Node.js API routes as backend | Meets "React + Node.js/Next.js" with one repo, one `npm run dev`. |
| D2 | **LLM returns a JSON UI spec, not raw JSX** | Raw JSX would need `eval`/sandboxing and can hallucinate props. A JSON tree is validated (zod), rendered safely, and turned into code deterministically. |
| D3 | **Component whitelist (registry)** | The LLM can only use LifeSG components we registered, each with an allowed-props schema. This is the "thoughtful selection" the brief asks for. |
| D4 | **LangGraph.js agent with 4 nodes** (plan → generate → validate → codegen) with a retry loop | Shows agentic architecture; validation + self-correction makes output reliable. |
| D5 | **Stream progress via Server-Sent Events (SSE)** | Delivers the optional "thinking steps" UX; each graph node emits a step. |
| D6 | **Code view is generated from the same spec** (no 2nd LLM call) | Preview and Code can never disagree; cheaper and faster. |
| D7 | **LifeSG v3 (stable, styled-components 6)** — not v4 alpha | v4 is still `alpha`; v3.5.0 is the latest stable release. |
| D8 | **Provider-agnostic LLM** via env (`LLM_PROVIDER=anthropic|openai`) | Reviewers can run it with whichever key they have. |

## 3. Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (React + LifeSG)"]
    P[PromptPanel<br/>Form.Textarea + Button] -->|POST /api/generate| S
    S[useGenerate hook<br/>SSE reader] --> T[ThinkingSteps<br/>Timeline / ProgressIndicator]
    S --> R[ResultsPanel<br/>Tab: Preview / Code]
    R --> PV[SpecRenderer<br/>JSON → LifeSG components]
    R --> CV[CodeView<br/>generated JSX]
  end

  subgraph Server["Next.js API route (Node.js)"]
    S -.SSE events.- API[/api/generate/route.ts/]
    API --> G
    subgraph G["LangGraph StateGraph"]
      N1[plan] --> N2[generate]
      N2 --> N3[validate]
      N3 -->|errors & retries < 2| N2
      N3 -->|ok| N4[codegen]
    end
    N1 & N2 --> LLM[(LLM via LangChain<br/>Anthropic / OpenAI)]
    N3 --> REG[Component Registry<br/>zod schemas]
  end
```

### Sequence

```mermaid
sequenceDiagram
  participant U as User
  participant FE as React UI
  participant API as /api/generate
  participant AG as LangGraph agent
  participant LLM
  U->>FE: type prompt, click Generate
  FE->>API: POST {prompt} (SSE)
  API->>AG: graph.stream(state)
  AG->>LLM: plan sections
  AG-->>FE: event: step "Planning page structure"
  AG->>LLM: generate UI spec (structured output)
  AG-->>FE: event: step "Composing components"
  AG->>AG: validate against registry (retry on error)
  AG-->>FE: event: step "Validating"
  AG->>AG: codegen (spec → JSX string)
  AG-->>FE: event: result {spec, code}
  FE->>U: Preview tab renders spec, Code tab shows JSX
```

## 4. Folder structure

```
Assignment/   (project root = this folder)
├─ package.json                # step 1 (Node's "requirements.txt")
├─ .env.example                # LLM keys
├─ next.config.ts              # styled-components compiler flag
├─ tsconfig.json
├─ README.md                   # components used, how to run, mermaid
└─ src/
   ├─ app/
   │  ├─ layout.tsx            # StyledComponentsRegistry + ThemeProvider
   │  ├─ page.tsx              # the builder screen
   │  └─ api/generate/route.ts # SSE endpoint → LangGraph
   ├─ lib/
   │  ├─ spec.ts                # UINode type, shape schema, size limits
   │  ├─ catalog.ts             # server-safe whitelist: zod props, child rules, adapters
   │  ├─ validate.ts            # spec checker → errors + sanitized tree (+ tests)
   │  ├─ sample-spec.ts         # hand-written valid page for tests / preview
   │  ├─ registry.tsx           # client: catalog name → real LifeSG React component
   │  ├─ codegen.ts             # spec → JSX string
   │  ├─ sse.ts                 # SSE format + incremental parser
   │  ├─ types.ts               # GenerateResult, ThinkingStep
   │  ├─ styled-registry.tsx    # SSR support for styled-components
   │  └─ agent/
   │     ├─ state.ts            # graph state annotation
   │     ├─ prompts.ts          # system prompts
   │     ├─ llm.ts              # model factory (anthropic/openai)
   │     ├─ nodes.ts            # plan, generate, validate, codegen
   │     ├─ steps.ts            # graph updates → user-facing thinking steps
   │     └─ graph.ts            # StateGraph wiring
   ├─ components/
   │  ├─ PromptPanel.tsx
   │  ├─ ThinkingSteps.tsx
   │  ├─ ResultsPanel.tsx
   │  ├─ SpecRenderer.tsx
   │  └─ CodeView.tsx
   └─ hooks/useGenerate.ts      # POST + SSE parsing + state machine
scripts/try-agent.ts          # npm run agent:try -- "prompt" (real LLM, terminal)
```

## 5. Data model — the UI spec

```ts
type UINode = {
  type: string;                       // must be a key in the registry
  props?: Record<string, unknown>;    // validated by that component's zod schema
  children?: (UINode | string)[];     // nested nodes or plain text
};

type GenerateResult = { title: string; root: UINode; code: string };
```

Example the LLM would return:

```json
{ "type": "Layout.Content", "children": [
  { "type": "Typography.HeadingXL", "children": ["Community Health Screening"] },
  { "type": "Card", "children": [
    { "type": "Form.Input", "props": { "label": "Full name" } },
    { "type": "Button.Default", "children": ["Register"] }
  ]}
]}
```

## 6. Component registry (the "thoughtful selection")

Builder app shell (what the reviewer sees):

| Area | LifeSG components | Reason |
|------|------------------|--------|
| Theme | `ThemeProvider` / `LifeSGTheme` | Gives all tokens; zero custom colours. |
| Page frame | `Layout.Section`, `Layout.Container`, `Layout.ColDiv` | Responsive 12-col grid → desktop/mobile without custom CSS. |
| Prompt | `Form.Textarea`, `Button.Default`, `Typography.*` | Multi-line input + clear CTA. |
| Loading / steps | `Button` `loading` state, `Timeline` or `ProgressIndicator`, `Alert` for errors | Generic loading + thinking steps. |
| Results | `Tab` + `Tab.Item` (Preview / Code), `Card` | Required tab switcher. |

Components the **LLM may generate** (whitelist, ~20 to keep prompts small):

- Structure: `Layout.Section`, `Layout.Container`, `Layout.ColDiv`, `Card`, `Divider`, `BoxContainer`, `Accordion`(+`Item`)
- Text: `Typography.HeadingXXL…XS`, `Typography.BodyBL/MD/SM`, `Typography.LinkMD`
- Nav & chrome: `Navbar`, `Masthead`, `Footer`, `Breadcrumb`
- Actions: `Button.Default`, `Button.Small`
- Forms: `Form.Input`, `Form.Textarea`, `Form.Select`, `Form.DateInput`, `Checkbox`, `RadioButton`, `Toggle`
- Feedback / data: `Alert`, `NotificationBanner`, `Tag`, `Pill`, `DataTable`, `Timeline`

Split into two files so the server never imports React UI code:
- `catalog.ts` (server-safe): `{ name, description, importName, importPath, props (strict zod), children: none|text|nodes, allowedChildren, allowedParents, minChildren, check, toLifeSG }`. `toLifeSG` converts the LLM-friendly props (e.g. Navbar `links: [{label, href}]`, ColDiv `mobileCols/desktopCols`) into real LifeSG props; renderer and codegen both use it.
- `registry.tsx` (client): name → React component.

`catalogForPrompt()` serializes the catalog (via `z.toJSONSchema`) into the system prompt so the LLM knows exactly what exists.

## 7. LangGraph agent

State (`agent/state.ts`, LangGraph `Annotation`):
```ts
{ prompt; title; sections: string[]; rawText; rawSpec; attempts: number;
  errors: string[]; spec: UINode | null; code; warnings: string[] }
```

| Node | Uses LLM? | Does |
|------|-----------|------|
| `plan` | yes | Turn the prompt into an ordered list of page sections (hero, features, form, FAQ, footer). |
| `generate` | yes, JSON reply parsed + validated | Turn the plan into a `UINode` tree using only catalog components. On retry, the previous reply and the validator's `errors` are fed back. (Plain JSON instead of `withStructuredOutput`: a recursive tree schema is poorly supported by tool-calling across providers, and our own validator gives better, path-specific feedback.) |
| `validate` | no | Walk tree: unknown `type`, bad props (zod), children on leaf → collect errors. Unknown/invalid nodes are pruned after max retries so the user always gets a result. |
| `codegen` | no | Spec → formatted JSX string with the right `import { … } from "@lifesg/react-design-system/…"` lines. |

Edges: `START→plan→generate→validate`; conditional `validate → generate` if `errors.length && retries < 2`, else `→ codegen → END`.

## 8. API contract

`POST /api/generate` body `{ prompt: string }` (1–2000 chars, validated) →
`Content-Type: text/event-stream`, events:

```
event: step    data: {"id":"plan","label":"Planning page structure","status":"done","detail":["Hero","Features","Sign-up form"]}
event: step    data: {"id":"generate","label":"Composing LifeSG components","status":"active"}
event: result  data: {"title":"…","root":{…},"code":"…"}
event: error   data: {"message":"…"}
```

## 9. Frontend behaviour

`useGenerate` state machine: `idle → loading (steps stream in) → success | error`.
- Generate button disabled while loading or prompt empty; shows `loading` spinner.
- Ctrl/Cmd+Enter submits.
- Example prompt chips (`Pill`) to help first-time users.
- Results: `Tab` with **Preview** (renders `SpecRenderer` inside a `Card`) and **Code** (`<pre>` code block + Copy button).
- `SpecRenderer` is wrapped in a React error boundary so one bad node cannot crash the page.
- Responsive: desktop = prompt column (4/12) + results (8/12) via `Layout.ColDiv`; mobile = stacked.

## 10. Non-functional

- **Security**: API key server-side only; prompt length limit; no `eval`, no `dangerouslySetInnerHTML` — renderer only instantiates whitelisted components.
- **Quality**: TypeScript strict, small single-purpose modules, unit tests for `validate` and `codegen` (pure functions).
- **Docs**: README with component rationale, run steps, mermaid diagram (reuse §3).

## 11. Build plan (step by step)

1. **package.json** — dependency manifest (Node's equivalent of `requirements.txt`) + `npm install`
2. Config: `tsconfig.json`, `next.config.ts`, `.env.example`, `.gitignore`
3. App shell: styled-components registry, `layout.tsx` with LifeSG theme, empty `page.tsx` → `npm run dev` works
4. `spec.ts` + `catalog.ts` (whitelist + zod schemas) + `validate.ts` + tests
5. `registry.tsx` + `SpecRenderer` + hard-coded sample spec → Preview works with no LLM
6. `codegen.ts` → Code tab works
7. Builder UI: `PromptPanel`, `ResultsPanel` with `Tab`, responsive layout
8. Agent: `llm.ts`, `prompts.ts`, `nodes.ts`, `graph.ts`
9. `/api/generate` SSE route + `useGenerate` hook + `ThinkingSteps`
10. Error handling, example prompts, tests
11. README + mermaid, git init, push to GitHub, record video
