# Design

**Idea:** a quiet work tool for someone who uses it every day. Surfaces are neutral, type is compact, and colour means something: blue for actions, and green, amber, orange and red for budget status.

- **First question first:** the dashboard opens with the budget remaining, then spending, income and net income.
- **Main chart:** spending added up day by day, against the budget line and the month before. It shows whether money is going out faster than usual.
- **Needs attention:** departments past an alert level, worst first.
- **Warn before, not after:** the expense form shows the budget level an expense would reach before it is saved.
- **Links:** selecting a department opens the transactions behind its figure.
- **Status** always has a word as well as a colour. Chart colours were checked for colour blindness in both themes, and charts have a table or list of the same figures.
- **Amounts:** headline figures are rounded to the rupee. Records and reports show the exact amount.
- **Type:** the device's own system font, so it looks at home on every computer and nothing has to load.
- **Layout:** a sidebar above 800 px. Below it, a bar at the bottom holds the four main pages and a menu button holds the rest. Tables drop columns on small screens.
- **Every page** has an empty state, visible keyboard focus and plain labels.

Colours and sizes are set at the top of `css/styles.css`.

The sample company and its records are made up. `js/data/sample.js` creates them from a fixed seed, so everyone sees the same figures.
