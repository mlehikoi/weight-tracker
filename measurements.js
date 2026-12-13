import { readFile } from 'node:fs/promises';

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
    meastype: '1,2,5,6,8,9,10,11,12,54',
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
  2: 'height',
  5: 'fatFreeMass',
  6: 'bodyFatPercentage',
  8: 'fatMass',
  9: 'diastolicPressure',
  10: 'systolicPressure',
  11: 'heartRate',
  12: 'temperature',
  54: 'oxygenSaturation'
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
  .slice(-10);

// Display results
console.table(measurements);
