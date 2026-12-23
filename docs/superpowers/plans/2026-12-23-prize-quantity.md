# Prize Quantity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Register N identical prizes at once and raffle them in separate auctions.

**Architecture:** `savePrize` creates N independent prizes; the round picker groups pending prizes by name. No state model change.

**Tech Stack:** React, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-prize-quantity-design.md`

## Global Constraints

- UI copy in Spanish, code in English.
- "Cantidad" defaults to 1 and applies only when creating.
- Data saved in the browser keeps working.
- Branch `feat/prize-quantity`. Commit only when the user asks.

## Review Focus

- Quantity empty, 0, 1.5 or huge: rejected with a message (test, limit 1 to 50).
- "Llavero" and " llavero ": same group (test).
- Double prize with two units of one name: the picker never offers the unit already chosen (manual check).
- Recovery round: a unit without bids is picked first and labeled (manual check).
- Repeated names in the summary "Premios pendientes": no duplicate React keys (manual check).

---

### Task 1: Prize quantity

**Files:**
- Modify: `src/logic.ts`, `src/views/Tabs.tsx` (`Prizes`, `Summary`), `src/views/Control.tsx` (`NewRound`)
- Test: `src/logic.test.ts`

**Interfaces:**
- Produces: action `{ type: 'savePrize'; prize: Prize; quantity?: number }`
- Produces: `groupPrizes(list: Prize[]): { prize: Prize; count: number }[]` (key: trimmed lowercase name; `prize` is the first unit in list order)

- [ ] **Step 1: Write the failing tests** (add `groupPrizes` to the import)

```ts
it('creates one prize per unit and groups them by name', () => {
  const s = run(initialState(), { type: 'savePrize', prize: { id: 'k', name: 'Llavero' }, quantity: 3 }, prize(' llavero '))
  expect(new Set(s.prizes.map((p) => p.id)).size).toBe(4)
  expect(groupPrizes(s.prizes).map((g) => [g.prize.id, g.count])).toEqual([['k', 4]])
})

it('rejects an invalid quantity', () => {
  for (const quantity of [0, 1.5, 51, NaN])
    expect(() => run(initialState(), { type: 'savePrize', prize: { id: 'k', name: 'x' }, quantity })).toThrow('cantidad')
})
```

- [ ] **Step 2:** Run `npx vitest run`. Expected: both new tests FAIL.
- [ ] **Step 3: `src/logic.ts`.** In `savePrize`, when the id is new, validate `quantity ?? 1` (integer 1 to 50, message `La cantidad debe ser un número entre 1 y 50.`) and push that many copies: first keeps `id`, the rest `${id}-2`, `${id}-3`. Add `groupPrizes`.
- [ ] **Step 4:** Run `npx vitest run`. Expected: all PASS.
- [ ] **Step 5: `Prizes`.** Number input "Cantidad" (min 1, max 50, default 1), shown only when `form.id` is not in `state.prizes`; reset on save and on "Limpiar".
- [ ] **Step 6: `NewRound`.** Remove the `double` unit from `list` (after the recovery sort), then render `groupPrizes(list)`; append `· quedan N` when N > 1. Group the double selector the same way over `pending`. Drop the `disabled={p.id === double}`.
- [ ] **Step 7: `Summary`.** Key the group list items by index.
- [ ] **Step 8:** Run `npx vitest run && npm run build`, then check the three manual Review Focus lines in the browser.
