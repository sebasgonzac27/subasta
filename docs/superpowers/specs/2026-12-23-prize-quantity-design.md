# Prize quantity

## Intent
Raffle several identical prizes (e.g. 3 "Llavero") in separate auctions without registering each one by hand.

## Design
- Prize form: "Cantidad" field (default 1), only when creating. N creates N independent prizes with the same name.
- Prize table: one row per unit, unchanged.
- New round: one button per name with the pending count; the double-prize selector does the same.
- Each unit counts towards the per-person prize limit.
- Edit and delete act on a single unit. To add more, register the same name again.
- No change to the state model; data saved in the browser keeps working.

## Non-goals
Editing the quantity of an existing prize, bulk rename or delete.

## Approaches
- **N independent prizes (chosen):** small change in the form and round picker.
- **One prize with a quantity and several owners:** cleaner table, but rewrites award, undo, exchange, summary, CSV and saved data.
