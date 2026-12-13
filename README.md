# Weight Tracker

This Node.js script retrieves weight and body-composition measurements from the
Withings API. It can print a table or CSV to the terminal, or write an Excel
workbook.

Each output row contains the date (UTC), weight, fat-free mass, body-fat
percentage, and fat mass. Values are rounded to two decimal places. Measurements without
both weight and fat mass are omitted.

## Requirements

- Node.js 18 or newer
- A Withings developer application and a Withings account with measurements

## Setup

Install the dependencies:

```sh
npm ci
```

In the Withings developer portal, register a local callback URL for your
application. For example, use `http://localhost:8080/callback`.

Set the application credentials and API URL in the terminal where you will run
the scripts:

```sh
export WITHINGS_CLIENT_ID="your-client-id"
export WITHINGS_CLIENT_SECRET="your-client-secret"
export WITHINGS_API_URL="https://wbsapi.withings.net"
export WITHINGS_CALLBACK_URL="http://localhost:8080/callback"
```

The callback URL must use local HTTP (`localhost` or `127.0.0.1`) and must
exactly match the URL registered with Withings.

Start authorization:

```sh
node auth.js
```

Open the authorization URL printed in the terminal, sign in to Withings, and
grant access. On success, the script saves the access and refresh tokens to
`tokens.json`. This file is ignored by Git and should be kept private. The
authorization script will not overwrite an existing `tokens.json`; preserve or
remove that file yourself before authorizing again.

The measurement script currently uses the saved access token directly and does
not refresh it. If it expires, move or remove the existing `tokens.json` and
authorize again to obtain a new token.

## Usage

Run commands from the project directory, in the same terminal where the
environment variables are set.

Print all matching measurements as a table:

```sh
node measurements.js
```

By default, all matching rows are returned, sorted oldest to newest. Use
`--limit` to keep only the latest number of rows:

```sh
node measurements.js --limit 20
```

Filter by date using `YYYY-MM-DD` values:

```sh
node measurements.js --after 2026-11-30
node measurements.js --before 2026-12-01
node measurements.js --after 2026-11-30 --before 2026-12-01
```

Date boundaries are interpreted as UTC midnight and are exclusive. For example,
`--after 2026-11-30` includes measurements later than
`2026-11-30T00:00:00Z`, including later measurements on November 30. A
measurement exactly at midnight is excluded. `--before 2026-12-01` excludes
measurements at or after `2026-12-01T00:00:00Z`. Date filters are applied before
`--limit`.

Print comma-separated CSV to standard output:

```sh
node measurements.js --csv
node measurements.js --limit 20 --csv > measurements.csv
```

CSV uses commas as delimiters. Spreadsheet applications may interpret CSV
delimiters according to locale settings; use the Excel output if needed.

Write an Excel workbook:

```sh
node measurements.js --output measurements.xlsx
node measurements.js --after 2026-11-30 --before 2026-12-01 --output november.xlsx
```

`--csv` and `--output` cannot be used together. The output path must end in `.xlsx`.
