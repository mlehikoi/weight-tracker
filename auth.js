import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';

const {
  WITHINGS_CLIENT_ID: clientId,
  WITHINGS_CLIENT_SECRET: clientSecret,
  WITHINGS_API_URL: apiUrl,
  WITHINGS_CALLBACK_URL: callbackUrl
} = process.env;

if (![clientId, clientSecret, apiUrl, callbackUrl].every(Boolean)) {
  throw new Error('Missing Withings environment variables');
}

const callback = new URL(callbackUrl);

if (
  callback.protocol !== 'http:' ||
  !['localhost', '127.0.0.1'].includes(callback.hostname)
) {
  throw new Error('Callback must use local HTTP');
}

const state = randomBytes(32).toString('hex');

const authorizeUrl = new URL(
  'https://account.withings.com/oauth2_user/authorize2'
);

authorizeUrl.search = new URLSearchParams({
  response_type: 'code',
  client_id: clientId,
  redirect_uri: callbackUrl,
  scope: 'user.metrics',
  state
}).toString();

const server = createServer(async (req, res) => {
  const url = new URL(req.url, callback.origin);

  if (url.pathname !== callback.pathname) {
    res.writeHead(404).end('Not found');
    return;
  }

  if (url.searchParams.get('state') !== state) {
    res.writeHead(403).end('Invalid OAuth state');
    return;
  }

  const code = url.searchParams.get('code');

  if (!code) {
    res.writeHead(400).end('Authorization failed');
    return;
  }

  try {
    const response = await fetch(
      new URL('/v2/oauth2', apiUrl),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          action: 'requesttoken',
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: callbackUrl,
          code
        })
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (
      data.status !== 0 ||
      !data.body?.access_token ||
      !data.body?.refresh_token
    ) {
      throw new Error(`Withings API status: ${data.status}`);
    }

    await writeFile(
      'tokens.json',
      JSON.stringify(data.body, null, 2),
      { mode: 0o600, flag: 'wx' }
    );

    res.writeHead(200, {
      'Content-Type': 'text/plain',
      'Cache-Control': 'no-store'
    });

    res.end('Authorization successful. You can close this tab.');

    console.log('Authorization successful. Tokens saved.');
  } catch (error) {
    console.error('Authorization failed:', error.message);
    res.writeHead(500).end('Authorization failed');
  } finally {
    server.close();
  }
});

server.listen(
  Number(callback.port || 80),
  callback.hostname,
  () => {
    console.log('Open this URL in your browser:');
    console.log(authorizeUrl.toString());
  }
);