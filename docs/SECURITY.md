# Security

The project has no server, logins or secrets. See section 3 of [CTO_DECISIONS.md](CTO_DECISIONS.md) for the limits of LocalStorage.

- Add user text with `h()`, never `innerHTML`.
- Check every input in `js/core/actions.js`, and every loaded or imported record in `store.check()`.
- Text that could run as a spreadsheet formula is disarmed in CSV files.
- Load no scripts, fonts or styles from other websites.
