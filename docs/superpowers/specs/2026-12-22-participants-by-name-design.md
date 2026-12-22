# Participants by name

**Intent:** the organizer picks the bidder by name; participant numbers are noise.

**Approaches:**
1. Hide numbers in the UI and keep `n` as the internal id. Smallest change, saved auctions keep working. **Chosen.**
2. Replace `n` with a string id. Needs a data migration and buys nothing visible.

**Design:**
- No participant number shown anywhere (control, public screen, tables, history, summary, errors, new log entries).
- Bid entry: name buttons; the text field filters by name and Enter registers the bid when one match remains.
- Participants are added by name only. Bonuses use a dropdown of names.
- Names are unique, case-insensitive.
- The "Generar 30" button is removed. The demo keeps its placeholder names.

**Non-goals:** data migration, rewriting old log entries. Round, gift-option and prize numbering is unchanged.

## Later change (same day)

Overrides the above where they conflict: bonuses and auction types are removed (every round is a traditional auction), and the public screen never names a prize. The organizer panel still does.
