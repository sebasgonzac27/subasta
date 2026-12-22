# Participants by Name Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Identify participants by name everywhere; numbers disappear from the UI.

**Architecture:** `Participant.n` stays as a hidden internal id, so saved state needs no migration. Rules change in `src/logic.ts`; views print names.

**Tech Stack:** TypeScript, React, Vite, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-participants-by-name-design.md`

## Global Constraints

- No participant number shown anywhere, including CSV export and new log entries.
- Names are unique, case-insensitive. UI copy in Spanish; code in English.
- No new dependencies, no data migration. Round, gift-option and prize numbering unchanged.
- Not a git repository: no commit steps.

## Review Focus

- "Ana" and "Ana María": typing `ana` + Enter bids for Ana (exact match wins). Task 1 test.
- `andres` finds "Andrés". Task 1 test.
- A new participant never inherits a removed one's history. Task 1 test.
- Long names that share a start must stay readable on bid buttons: wrap, never truncate. Task 2.
- Enter with zero or several matches registers nothing and says why. Task 2.

---

### Task 1: Rules

**Files:** Modify `src/logic.ts`; test `src/logic.test.ts`

**Interfaces — Produces:**
- Action `{ type: 'saveParticipant'; name: string; n?: number }` (`n` present: rename; absent: add; `prev` is removed)
- `nameOf(s: State, n?: number): string` (`''` when unknown)
- `matchParticipants(list: Participant[], query: string): Participant[]`

- [ ] **Step 1: Write the failing tests**

```ts
it('adds by name, rejects repeated names, renames after the start', () => {
  const s = run(initialState(), { type: 'saveParticipant', name: 'Ana' })
  expect(() => run(s, { type: 'saveParticipant', name: ' ana ' })).toThrow('Ya existe')
  const live = run(started(), { type: 'saveParticipant', n: 1, name: 'Ana' })
  expect(live.participants[0].name).toBe('Ana')
  expect(() => run(live, { type: 'saveParticipant', name: 'Luis' })).toThrow('antes de iniciar')
})

it('matches by name: exact first, accents ignored', () => {
  const list = [{ n: 1, name: 'Ana María' }, { n: 2, name: 'Ana' }, { n: 3, name: 'Andrés' }]
  expect(matchParticipants(list, 'ana').map((p) => p.n)).toEqual([2])
  expect(matchParticipants(list, 'andres').map((p) => p.n)).toEqual([3])
  expect(matchParticipants(list, 'an')).toHaveLength(3)
})

it('does not reuse an id that still has history', () => {
  let s = run(initialState(), { type: 'saveParticipant', name: 'Ana' })
  s = { ...s, log: [{ id: 1, at: 0, type: 'info', text: 'x', n: 1 }] }
  s = run(s, { type: 'removeParticipant', n: 1 }, { type: 'saveParticipant', name: 'Luis' })
  expect(s.participants[0].n).toBe(2)
})
```

Replace the old test `names can be fixed after the start...` with the first one. In the CSV test use `{ type: 'saveParticipant', name: '=1+1' }`.

- [ ] **Step 2:** `npm test` → the new tests FAIL.
- [ ] **Step 3: Implement** in `src/logic.ts`:
  - Add: new id = 1 + max of participant `n` and log `n`; only adding requires setup. Keep list in insertion order by `n`. Duplicate message: `Ya existe un participante llamado «<name>».`
  - `matchParticipants`: case-insensitive exact match, otherwise substring with accents stripped (`normalize('NFD')`); empty query returns all.
  - `checkBid`, `person` and every other error message use the name, not `pad(n)` (unknown id: `No existe ese participante.`).
  - `toCsv`: drop the `Número` column.
- [ ] **Step 4:** `npm test` → all PASS.

### Task 2: Views

**Files:** Modify `src/views/Control.tsx`, `src/views/Tabs.tsx`, `src/views/Screen.tsx`

**Interfaces — Consumes:** everything Task 1 produces.

- [ ] **Step 1: Control.** Name-only buttons that wrap (no `truncate`, 3 columns). Text input (placeholder `Nombre (Enter registra la oferta)`) filters the buttons; a single match becomes `who`. Submit without `who` shows `Elige quién puja.`. Gift question, leader, submit label, provisional winner and award dialog use `nameOf`.
- [ ] **Step 2: Participants tab.** Form has only Nombre (also used by `Editar`, which passes `n`); remove `Generar 30`; table drops the `Nº` column; search uses `matchParticipants`.
- [ ] **Step 3: Bonus** uses a `<select required aria-label="Participante">` of names, preselecting `selected`.
- [ ] **Step 4: Remaining text** in `Tabs.tsx` (detail, prize cards, exchange options, history, summary) and `Screen.tsx` (winner, leader, bid chips) shows names only.
- [ ] **Step 5: Verify.** `npm test && npm run build` → PASS. `grep -nE "pad\(" src/views/*.tsx` → no participant ids left. In `npm run dev`, load the demo, register one bid by typing a name, and check the public screen.
