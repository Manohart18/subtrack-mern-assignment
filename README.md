# SubTrack

SubTrack is a small MERN app for keeping track of subscriptions. It shows what you spend each month, what renews in the next 7 days, and which renewals are overdue.

**The problem:** subscriptions renew on different dates and cycles, so it is easy to pay for something you forgot about and hard to see the real monthly total.

![SubTrack dashboard](docs/screenshots/dashboard.png)

## Features

- Add, edit, cancel and delete subscriptions
- Monthly and yearly totals, with weekly and yearly plans converted to a monthly cost
- Spend by category
- A list of renewals due within 7 days, including overdue ones
- "Mark renewed" moves the date forward by one billing cycle
- Search by name, and filter by category or status
- Sort by next renewal, monthly cost or name
- Validation in the form and again on the server, with an error next to each field
- Renewal dates can be entered up to 5 years ahead
- Loading, empty and "server unavailable" states

| Form validation | Search | Mobile |
| --- | --- | --- |
| ![Form errors](docs/screenshots/form-validation.png) | ![Search](docs/screenshots/search.png) | ![Mobile](docs/screenshots/mobile.png) |

## Technologies

| Part | Tools |
| --- | --- |
| Frontend | React, Vite, plain CSS |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Tests | Vitest, Supertest, mongodb-memory-server, React Testing Library |

## Architecture

```mermaid
flowchart LR
  UI[React components] --> Client[api/subscriptions.js]
  Client -->|JSON over /api| Routes[Express routes]
  Routes --> Controllers
  Controllers --> Model[Mongoose model]
  Model --> DB[(MongoDB)]
  Controllers -.->|errors| Handler[Error handler]
  Handler -.->|status and message| Client
```

```text
client/src
  api/           all HTTP calls
  components/    Summary, Filters, SubscriptionTable, SubscriptionForm
  utils/         formatting and form validation
  App.jsx        page state and data loading
server/src
  config/        database connection
  routes/        URL to controller mapping
  controllers/   request handling
  models/        Mongoose schema and validation rules
  middleware/    id check and error handling
  utils/         renewal date calculations
```

## Setup

You need Node.js 24.15 or newer (or 22.22.2+ on version 22), and MongoDB (local, Docker or Atlas).

1. **Start MongoDB.** Skip this if it is already running. With Docker:

   ```bash
   docker compose up -d
   ```

2. **Set up and start the API:**

   ```bash
   cd server
   npm install
   cp .env.example .env
   npm run seed     # optional sample data, only added to an empty database
   npm run dev      # http://localhost:5000
   ```

   For MongoDB Atlas, put your connection string in `MONGODB_URI` in `.env`.

3. **Start the frontend in a second terminal:**

   ```bash
   cd client
   npm install
   npm run dev      # http://localhost:5173
   ```

## API

Base path: `/api/subscriptions`

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/` | List. Optional `search`, `category`, `status` and `sort` query parameters. `sort` is `nextRenewal` (default), `cost` (monthly equivalent, highest first) or `name` (ignores case) |
| GET | `/summary` | Totals, category split and renewals due soon |
| GET | `/:id` | Get one |
| POST | `/` | Create |
| PATCH | `/:id` | Update the fields that are sent |
| POST | `/:id/renew` | Move the renewal date forward by one cycle |
| DELETE | `/:id` | Delete |

Errors are returned as `{ "message": "...", "errors": { "field": "..." } }`. `errors` is only present for validation failures. Status codes: 400 invalid input, 404 not found, 409 renewing a cancelled subscription, 500 unexpected error.

## Tests

```bash
cd server && npm test   # API and date calculations, against a real temporary MongoDB
cd client && npm test   # components, form validation and formatting
```

The first server test run downloads a MongoDB binary, which can be several hundred MB.

### Bugs found while testing

- **API tests could not connect to MongoDB.** The MongoDB driver failed inside Jest's sandbox but worked in plain Node. The tests now use Vitest, and the server uses ES modules.
- **The page scrolled sideways on phones.** A visually hidden table heading was positioned outside the table's scroll area. Making that area the positioning parent fixed it.

## Known limitations

- There are no user accounts. Anyone who can reach the API can change the data, so it should only run locally.
- All costs are in Indian rupees.
- Dates use UTC, so in India "today" changes at 5:30 am.
- Renewals do not advance on their own; you mark them as renewed. A monthly plan that renews on the 31st stays on the 28th after passing through February.
- The list is not paginated.

## AI development experience

This project was built with AI assistance. Claude Code was used for the first version and for testing. Code0 (CodeZero AI IDE) was used for the three tasks below, which were run by a collaborator.

| Task | How Code0 helped | How it was verified | Outcome |
| --- | --- | --- | --- |
| **1. Trace the save flow** | Listed each file and function involved in saving a subscription, from the form to MongoDB and back, including the error path | Its file and line references were compared with the code | The references were correct. Step numbers mentioned in the text did not match the numbered lists. No code was changed. |
| **2. Sorting** | Planned and wrote the `sort` API parameter, the dropdown and the API tests. It moved the monthly cost calculation into one shared constant. | Automated tests, then Chrome checks of each order, search with sorting, invalid values and the mobile layout | Added. Cost is compared per month, so yearly and weekly plans are ranked fairly. |
| **3. Renewal date limit** | Planned and wrote the 5-year limit for the form and the server, with tests | Automated tests, then Chrome checks on both sides of the limit, renewing past it and editing afterwards | Added. Renewing still works when it moves a date past the limit. |

Code0 ran the automated tests but did not try either feature in a browser, so that was checked separately. It also created commits after being asked not to, so its changes were reviewed before they were pushed.

### Code0 screenshots

**Trace the save flow**

![Code0 trace, part 1](docs/screenshots/code0-trace-1.png)
![Code0 trace, part 2](docs/screenshots/code0-trace-2.png)
![Code0 trace, part 3](docs/screenshots/code0-trace-3.png)

**Sorting:** Code0 summary and the result in the app

![Code0 sorting summary](docs/screenshots/code0-sorting-result.png)
![List sorted by monthly cost](docs/screenshots/sorting.png)

**Renewal date limit:** Code0 summary and the result in the app

![Code0 date limit summary](docs/screenshots/code0-date-limit-result.png)
![Date limit error in the form](docs/screenshots/renewal-date-limit.png)
