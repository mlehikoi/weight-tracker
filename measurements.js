import { readFile } from 'node:fs/promises';

const { access_token: accessToken } = JSON.parse(
  await readFile('tokens.json', 'utf8')
);

const apiUrl = process.env.WITHINGS_API_URL;

const response = await fetch(`${apiUrl}/measure`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/x-www-form-urlencoded'
  },
  body: new URLSearchParams({
    action: 'getmeas',
    meastype: '1',
    category: '1'
  })
});

if (!response.ok) {
  throw new Error(`HTTP ${response.status}`);
}

const data = await response.json();

if (data.status !== 0) {
  throw new Error(`Withings API status: ${data.status}`);
}

const measurements = data.body.measuregrps
  .flatMap(group =>
    group.measures
      .filter(measure => measure.type === 1)
      .map(measure => ({
        date: new Date(group.date * 1000).toISOString(),
        weight: measure.value * 10 ** measure.unit
      }))
  )
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, 10);

console.table(measurements);
