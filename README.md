# Enterprise Budget Tracker & Financial Intelligence Dashboard

IVB Institute web development capstone, Group 01. Mentor: Yugandhar Surya.

**Team:** Devansh, Srinith, Onkar and Anisha.

**Live app:** https://devansh677.github.io/enterprise-budget-tracker/

A browser app that tracks an organisation's income, expenses and department budgets, and warns before a budget is overrun. It is built with HTML, CSS and vanilla JavaScript only. Data is kept in the browser's LocalStorage.

![Dashboard](docs/screenshots/dashboard.png)

## Run it
1. Download or clone this repository.
2. Double-click `index.html`.

There is nothing to install and it works offline. The first run opens with 12 months of sample data. Choose **Start empty** at the top, or **Erase all data** in Settings, to use your own.

## Use it
1. **Departments and budgets:** add a department, then choose **Set budget** for a month or quarter. A new month can copy the budgets of the month before.
2. **Transactions:** add income and expenses. The form shows what an expense will do to the department's budget before you save it. Search, filter, edit, delete, or download them as CSV.
3. **Dashboard:** see how much budget is left, how spending is building up through the month, and which departments need attention. Select a department to see its transactions.
4. **Analytics:** compare departments, months and quarters.
5. **Reports:** choose a report and period, then download a CSV or choose **Save as PDF**.
6. **Change history:** see what was added, edited or deleted, and when.
7. **Settings:** change the theme, alert levels and categories, and back up or restore data.

| Budget used | Status |
|---|---|
| Below 70% | Normal |
| 70% to 90% | Warning |
| Above 90% | Critical |
| Above 100% | Exceeded |

The levels can be changed in Settings.

## Test it
With Node.js 20 or newer:

```bash
npm test
```

No install step is needed. Results are in [docs/TEST_PLAN.md](docs/TEST_PLAN.md).

## Documents
- [Architecture and diagram](docs/ARCHITECTURE.md)
- [Data structures](docs/DATA_STRUCTURES.md)
- [Technology leadership decisions](docs/CTO_DECISIONS.md)
- [Design decisions](docs/DECISIONS.md)
- [Test scenarios and results](docs/TEST_PLAN.md)
- [Presentation and demo guide](docs/PRESENTATION.md)

## Limits
- Data stays in one browser. It is not shared between devices or people, and clearing browser data deletes it.
- There is no login, and LocalStorage is not encrypted. Do not enter real confidential figures.
- PDF export uses the browser's print window.

## Credits
[Chart.js](https://www.chartjs.org/) 4.6.4 (MIT licence). A copy, with its licence, is in `vendor/`.
