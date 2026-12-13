import { readFile } from 'node:fs/promises';

const args = process.argv.slice(2);
let limit = 0;

if (args.length > 0) {
  if (args.length !== 2 || args[0] !== '--limit') {
    throw new Error('Usage: node measurements.js [--limit positive-integer]');
  }

  limit = Number(args[1]);

  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new Error('Usage: node measurements.js [--limit positive-integer]');
  }
}

// Load credentials
const { access_token: accessToken } = JSON.parse(
  await readFile('tokens.json', 'utf8')
);

// Call Withings
const apiUrl = process.env.WITHINGS_API_URL;

const response = await fetch(`${apiUrl}/measure`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/x-www-form-urlencoded'
  },
  body: new URLSearchParams({
    action: 'getmeas',
    meastype: '1,5,6,8,11',
    category: '1'
  })
});

// Check for errors
if (!response.ok) {
  throw new Error(`HTTP ${response.status}`);
}

const data = await response.json();

if (data.status !== 0) {
  throw new Error(`Withings API status: ${data.status}`);
}

// Extract measurements
const measurementColumns = {
  1: 'weight',
  5: 'fatFreeMass',
  6: 'bodyFatPercentage',
  8: 'fatMass',
  11: 'heartRate'
};

const measurements = data.body.measuregrps
  .map(group => {
    const row = {
      date: new Date(group.date * 1000).toISOString()
    };

    for (const measure of group.measures) {
      const column = measurementColumns[measure.type];

      if (column) {
        row[column] = measure.value * 10 ** measure.unit;
      }
    }

    return row;
  })
  // Filter out empty rows
  .filter(row => row.weight !== undefined && row.fatMass !== undefined)

  // Sort and limit
  .sort((a, b) => a.date.localeCompare(b.date))
  .slice(-limit);

// Display results
console.table(measurements);
