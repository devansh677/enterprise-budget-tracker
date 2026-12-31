# Data structures

All data is one JSON object under the LocalStorage key `budget-tracker`. Amounts are whole paise (₹1 = 100). Dates are `YYYY-MM-DD`.

```js
{
  version: 1,
  departments:     [{ id, name, head, colour, createdAt, updatedAt }],
  categories:      [{ id, name, type }],                 // type: 'income' | 'expense'
  budgets:         [{ id, departmentId, period, amount, updatedAt }],
  budgetRevisions: [{ id, departmentId, departmentName, period, from, to, reason, at }],
  transactions:    [{ id, type, title, amount, categoryId, departmentId, date, createdAt, updatedAt }],
  changes:         [{ id, at, action, entity, name, details: [{ field, from, to }] }],
  settings:        { organisation, theme, sample, thresholds: { warning, critical, exceeded } }
}
```

```mermaid
erDiagram
  DEPARTMENT ||--o{ BUDGET : has
  DEPARTMENT |o--o{ TRANSACTION : "belongs to"
  CATEGORY ||--o{ TRANSACTION : groups
  DEPARTMENT ||--o{ BUDGET_REVISION : "history of"
```

## Rules
- Records refer to each other by `id`, so renaming a department updates it everywhere.
- `period` is a month (`2026-12`) or a quarter (`2026-Q4`). A department has at most one budget for each.
- An expense must have a department. Income may have `departmentId: null`, meaning the whole organisation.
- A budget that is not set is different from a budget of ₹0.
- `budgetRevisions` keeps the department's name, so history stays readable after the department is deleted.
- `changes` keeps the latest 2,000 entries.

## Summaries are calculated, not stored
Monthly, quarterly and yearly summaries are worked out from the transactions each time. A stored total could disagree with its transactions, and a calculated one cannot. `calc.series()` returns:

```js
[{ value: '2026-12', label: 'Dec 2026', income, expense, count }]
```

## How monthly and quarterly budgets combine
| Asking for | Answer |
|---|---|
| A quarter with its own budget | That budget |
| A quarter without one | The sum of its months |
| A month with its own budget | That budget |
| A month without one, in a quarter that has one | An equal share of what is left of the quarter |

Example: a quarter has ₹100 and October has ₹40. November and December get ₹30 each.
