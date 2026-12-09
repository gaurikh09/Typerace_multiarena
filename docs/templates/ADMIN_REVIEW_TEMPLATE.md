# Admin Review Log Template

Use this template to document moderation decisions for flagged races or community text reviews outside the database (for team audits or handoffs). Never paste user emails, password hashes, or JWTs.

---

## Flag Review Entry

- **Date (UTC)**: `YYYY-MM-DD HH:MM`
- **Reviewer**: `@admin-handle`
- **Flag ID**: `<flagId>`
- **Race ID**: `<raceId>`
- **Username**: `<username>`
- **Triggered Signals**: e.g., `SPEED_CEILING`, `LOW_VARIANCE`, `PASTE`, `BLUR`, `IMPOSSIBLE_FIRST_KEY`, `SEQ_GAP`, `CLOCK_MISMATCH`
- **Trust Score**: `<score>`

### Replay Observations

- **Replay Speed Inspected**: `0.25x` / `0.5x` / `1x` / `2x` / `4x`
- **Cadence Notes**:
  - Natural pauses / error-stop Backspace corrections observed? (`Yes` / `No`)
  - Instantaneous chunk jumps or abnormal flat intervals? (`Yes` / `No`)
  - Discrepancy explained by client clock/network or actual automation?

### Decision

- **Flag Status Set**: `DISMISSED` / `CONFIRMED`
- **Account Action**: `None` / `Suspended (isBanned: true)` / `Restored (isBanned: false)`
- **Rationale**:

---

## Community Text Moderation Entry

- **Date (UTC)**: `YYYY-MM-DD HH:MM`
- **Reviewer**: `@admin-handle`
- **Text ID**: `<textId>`
- **Mode / Difficulty**: `quotes | code | hinglish | numbers` / `easy | medium | hard`
- **Character Count**: `80–400`
- **Source Attribution**: `<source>`
- **Decision**: `ACTIVE` / `DISABLED` / `EDITED`
- **Notes**:
