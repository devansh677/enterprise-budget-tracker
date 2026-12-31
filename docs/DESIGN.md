# Design

**Idea:** the red cloth-bound account book (bahi-khata) used by Indian businesses. The sidebar is its cover and the grey area holds its pages. Net income sits under a double rule, as in a ledger.

- **Main visual:** the budget rail. Each department's spending is drawn against marks for the alert levels, and overspending is striped past the 100% line.
- **First question first:** the dashboard opens with how much budget is left. Everything else explains that number.
- **Warn before, not after:** the expense form shows the budget level an expense would reach before it is saved.
- **Links:** selecting a department opens the transactions behind its figure.
- **Colour:** kept for budget status and charts. Status always has an icon and a word too. Chart colours were checked for colour blindness in both themes.
- **Type:** Anek Latin, by the Indian foundry Ek Type.
- **Layout:** sidebar above 800 px. Below it, a bar at the bottom holds the four main pages and a menu button holds the rest. Tables drop columns on small screens.
- **Every page** has an empty state, visible keyboard focus and plain labels.

Colours and sizes are set at the top of `css/styles.css`.
