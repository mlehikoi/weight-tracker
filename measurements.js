import { readFile } from 'node:fs/promises';
import ExcelJS from 'exceljs';

const args = process.argv.slice(2);
let limit = 0;
let outputFile;
let csvOutput = false;
let afterDate;
let beforeDate;
const usage = 'Usage: node measurements.js [--limit positive-integer] [--after YYYY-MM-DD] [--before YYYY-MM-DD] [--csv | --output file.xlsx]';

const parseDate = (value, option) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) {
    throw new Error(`${option} must be a valid date in YYYY-MM-DD format`);
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (date.toISOString().slice(0, 10) !== value) {
    throw new Error(`${option} must be a valid date in YYYY-MM-DD format`);
  }

  return date.toISOString();
};

for (let i = 0; i < args.length; i += 1) {
  const option = args[i];

  if (option === '--limit') {
    const value = args[++i];
    limit = Number(value);

    if (value === undefined || !Number.isSafeInteger(limit) || limit < 1) {
      throw new Error(usage);
    }
  } else if (option === '--output') {
    outputFile = args[++i];

    if (!outputFile) {
      throw new Error(usage);
    }

    if (!outputFile.toLowerCase().endsWith('.xlsx')) {
      throw new Error('Output file must have a .xlsx extension');
    }
  } else if (option === '--after') {
    afterDate = parseDate(args[++i], option);
  } else if (option === '--before') {
    beforeDate = parseDate(args[++i], option);
  } else if (option === '--csv') {
    csvOutput = true;
  } else {
    throw new Error(usage);
  }
}

if (afterDate && beforeDate && afterDate >= beforeDate) {
  throw new Error('--after must be earlier than --before');
}

if (csvOutput && outputFile) {
  throw new Error('--csv and --output cannot be used together');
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
    meastype: '1,5,6,8',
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
  1: { key: 'weight', header: 'weight (kg)' },
  5: { key: 'fatFreeMass', header: 'fatFreeMass (kg)' },
  6: { key: 'bodyFatPercentage', header: 'bodyFatPercentage (%)' },
  8: { key: 'fatMass', header: 'fatMass (kg)' }
};

const columns = [
  { key: 'date', header: 'date (UTC)' },
  ...Object.values(measurementColumns)
];

const measurements = data.body.measuregrps
  .map(group => {
    const row = {
      date: new Date(group.date * 1000).toISOString()
    };

    for (const measure of group.measures) {
      const column = measurementColumns[measure.type];

      if (column) {
        row[column.key] = Number(
          (measure.value * 10 ** measure.unit).toFixed(2)
        );
      }
    }

    return row;
  })
  // Filter out empty rows
  .filter(
    row =>
      row.weight !== undefined &&
      row.fatMass !== undefined &&
      (!afterDate || row.date > afterDate) &&
      (!beforeDate || row.date < beforeDate)
  )

  // Sort and limit
  .sort((a, b) => a.date.localeCompare(b.date))
  .slice(-limit);

// Display or export results
if (csvOutput) {
  const escapeCsv = value => {
    const text = value === undefined || value === null ? '' : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = measurements.map(measurement =>
    columns.map(column => escapeCsv(measurement[column.key])).join(',')
  );

  process.stdout.write(
    `${[columns.map(column => column.header).map(escapeCsv).join(','), ...rows].join('\r\n')}\r\n`
  );
} else if (outputFile) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Measurements');

  worksheet.columns = columns.map(({ key, header }) => ({
    header,
    key,
    width: key === 'date' ? 22 : 20,
    style: key === 'date' ? { numFmt: 'yyyy-mm-dd hh:mm:ss' } : undefined
  }));
  worksheet.addRows(
    measurements.map(measurement => ({
      ...measurement,
      date: new Date(measurement.date)
    }))
  );

  await workbook.xlsx.writeFile(outputFile);
  console.log(`Saved ${measurements.length} measurements to ${outputFile}`);
} else {
  console.table(
    measurements.map(measurement =>
      Object.fromEntries(
        columns.map(({ key, header }) => [header, measurement[key]])
      )
    )
  );
}
