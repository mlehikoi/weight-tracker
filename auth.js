import { randomBytes } from 'node:crypto';

const {
  WITHINGS_CLIENT_ID,
  WITHINGS_CALLBACK_URL
} = process.env;

const state = randomBytes(32).toString('hex');

const url = new URL('https://account.withings.com/oauth2_user/authorize2');

url.search = new URLSearchParams({
  response_type: 'code',
  client_id: WITHINGS_CLIENT_ID,
  redirect_uri: WITHINGS_CALLBACK_URL,
  scope: 'user.metrics',
  state
}).toString();

console.log(url.toString());
console.error(`OAuth state: ${state}`);