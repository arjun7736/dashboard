# Relay

Relay is an operations dashboard for reviewing daily request volume, error rates, and reporting coverage. It uses Next.js App Router, React, and TypeScript. The server renders the first overview, and the React controls query the same dataset through `/api/usage`.

## Run locally

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open the URL printed by Next.js. Relay tries `http://127.0.0.1:8000` first and picks an available port if 8000 is occupied. Set `PORT` to choose a specific port or `HOST` to change the bind address.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server with hot reload. |
| `npm run build` | Compile the production app and check TypeScript. |
| `npm start` | Serve the production build. Builds the app if one is missing. |
| `npm test` | Compile and run the data-handling tests with Node's test runner. |

## Use the dashboard

- Filter by service and date range, or search by service name. The date picker offers 7-day, 14-day, and full-range presets.
- Review total requests, weighted error rate, and the number of services reporting. The coverage meter tracks reported service-days in the selection.
- Switch the chart between daily requests and error rate. Use the sortable service table or the reliability alert to drill into a service.
- Open **Data quality** to see file-wide cleanup counts and coverage for the current filters.

With the bundled October 1–30, 2026 dataset, the full overview shows **44,133,921 requests**, a **0.38% error rate**, and **238 of 240 service-days covered** across eight services. The alert flags `search` because its error rate rose from **0.84% to 2.70%** between October 17–23 and October 24–30.

## Load a dataset

The default input is [data/service-usage.json](data/service-usage.json). Set `USAGE_DATA_FILE` to point to another `.json` or `.csv` file.

```sh
USAGE_DATA_FILE=/path/to/service-usage.json npm run dev
```

JSON expects an array of records. CSV expects a header with the same four required fields. Each record describes one service on one UTC calendar day.

```json
[
  { "date": "2026-10-01", "service": "auth-api", "requests": 179502, "errors": 263 }
]
```

Dates use `YYYY-MM-DD`. Counts must be nonnegative safe integers, with `errors` at most `requests`. The dashboard calculates its metrics from these four fields.

## Usage API

`GET /api/usage` returns the dataset bounds and cleanup counts, the selected date range, summary metrics, the daily series, the per-service breakdown, and any reliability alert. Query parameters are optional and combine when provided.

| Parameter | Purpose |
| --- | --- |
| `service` | Select a service ID from `dataset.services`, such as `search`. |
| `q` | Match part of a service name, regardless of case. |
| `start` | Inclusive start date. Defaults to the first dataset date. |
| `end` | Inclusive end date. Defaults to the last dataset date. |

```sh
curl 'http://127.0.0.1:8000/api/usage?service=search&start=2026-10-17&end=2026-10-30'
```

Use the printed URL if Relay starts on a different port. Invalid dates, reversed ranges, out-of-range dates, and unknown service IDs return `400`. Unreadable or malformed datasets return `500`. Error rates and rate changes in the JSON response are fractions. For example, `0.01` represents an error rate of 1% or a change of one percentage point.

## Data handling

- Service names match regardless of casing and extra whitespace. The first valid spelling is displayed after whitespace is cleaned up.
- Invalid rows are skipped. Repeated service-day records with identical request and error counts count once. If those counts disagree, the service-day is excluded.
- Missing service-days reduce coverage. Daily totals use the services that reported. Hollow chart points indicate partial coverage, and a day with no reports appears as a gap. A reported zero remains zero.
- Error rate is total errors divided by total requests. The API returns `null` for missing totals and for rates with zero requests.
- The alert compares the final seven days of the selection with the preceding seven. It surfaces the largest increase of at least 0.30 percentage points among services that reported all 14 days and processed at least 1,000 requests in each week.

In the supplied file, Relay removes one duplicate `payments-api` record for October 12. On October 19, two differently cased `payments-api` records disagree, and `web-gateway` has no record. The source preserves the two null latency values and the negative cost.

## Code map

- Server-rendered overview and usage route. [src/app/page.tsx](src/app/page.tsx) · [src/app/api/usage/route.ts](src/app/api/usage/route.ts)
- React dashboard, filters, chart, and service table. [src/components](src/components)
- File loading, cleanup, and aggregation. [src/lib/usage-dataset.ts](src/lib/usage-dataset.ts) · [src/usage.ts](src/usage.ts)
- Data-handling tests. [src/tests/usage.test.ts](src/tests/usage.test.ts)
