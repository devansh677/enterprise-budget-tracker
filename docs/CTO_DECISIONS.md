# Technology leadership decisions

Answers to section 8 of the brief.

## 1. Architecture: how is the app divided?
Into logic, storage, shared interface and pages (see [ARCHITECTURE.md](ARCHITECTURE.md)). The logic does not know the page exists. That lets us test the finance rules without a browser, and would let us reuse them on a server.

## 2. Data management: how are records related?
Transactions and budgets point to a department by `id`. Totals are calculated from transactions and never stored, so they cannot drift apart. Deleting a department that has transactions requires moving them first, so spending never disappears from the totals.

## 3. Security: what are the limits of LocalStorage?
- It is not encrypted. Anyone using the same browser profile can read or change it.
- Any script running on the page can read it, so a script injection attack would expose everything.
- There are no users, so the change history cannot say who made a change, and it can be edited by hand.

What we did: user text is never run as HTML, CSV exports disarm spreadsheet formulas, and no code is loaded from other websites. What it would take: a server with logins, roles, encryption and an audit log users cannot edit.

## 4. Scalability: thousands of employees?
LocalStorage holds roughly 5 MB per site, and each browser has its own copy. One transaction takes about 240 characters, so the practical limit is around 20,000 transactions. For many users we would need a shared database, an API, logins with roles such as finance admin and department head, and totals calculated by the database.

## 5. Reliability: invalid, duplicate or corrupted data?
- **Invalid:** every field is checked before saving, with a message beside it.
- **Duplicate:** a transaction with the same title, amount, date and department needs a second confirmation. It is not blocked, because two identical payments can be real.
- **Corrupted:** saved data is checked on every load. Good records are kept, bad ones are left out, and the original is kept for download.
- **Full storage:** the change is refused with a message and the old data stays.

## 6. Performance: large histories?
Totals are added up in one pass through the transactions, budgets are found through an index, and the table shows 25 rows at a time. With 10,000 transactions, deleting one, saving and redrawing took about 24 ms on our test Mac. The main cost is that each save rewrites the whole data set. IndexedDB, which saves single records, would be the next step.

## 7. Business continuity: backup and restore?
Settings downloads everything as one JSON file. A restore checks the file first, shows what it contains and asks before replacing anything. The weakness is that backups are manual. A real system would take automatic backups, store them elsewhere and test restoring them.

## 8. Future architecture: adding a backend?
1. Put an API in front of a relational database such as PostgreSQL. The lists in our data map directly to tables.
2. Rewrite `store.js` to call the API. The calculation files would stay as they are, but saving would become asynchronous, so forms would need a "saving" state.
3. Run the same validation on the server, because browser checks can be bypassed.
4. Add logins, roles and an audit log.
5. Import existing users' backup files. The `version` field tells the importer which format it is reading.

After that: budget approvals, email alerts, bank imports and an April–March financial year view.
