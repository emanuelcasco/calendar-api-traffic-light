/**
 * One-shot OAuth2 consent flow.
 *
 * Usage:
 *   GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... npm run authorize
 *
 * Opens a consent URL in the terminal, waits for the user to approve in a browser,
 * then exchanges the returned code for a refresh token and prints it to stdout.
 */
import { createServer } from 'node:http';
import { config as loadEnv } from 'dotenv';
import { google } from 'googleapis';

loadEnv();

const REDIRECT_PORT = 53682;
const REDIRECT_PATH = '/oauth2callback';
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}${REDIRECT_PATH}`;
const SCOPES = ['https://www.googleapis.com/auth/calendar.readonly'];

const main = async (): Promise<void> => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error('Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in env / .env file.');
    process.exit(1);
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
  });

  console.log('\n1) Open this URL in your browser:\n');
  console.log(authUrl);
  console.log(`\n2) After granting access you will be redirected to ${REDIRECT_URI}\n   (this script is listening there and will capture the code automatically).\n`);

  const code = await waitForAuthCode();
  const { tokens } = await oauth2Client.getToken(code);

  if (!tokens.refresh_token) {
    console.error('\nNo refresh_token returned. Revoke the app access at https://myaccount.google.com/permissions and try again.');
    process.exit(1);
  }

  console.log('\n✅ Refresh token obtained. Add this to your .env file:\n');
  console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`);
};

const waitForAuthCode = (): Promise<string> =>
  new Promise((resolveCode, rejectCode) => {
    const server = createServer((req, res) => {
      if (!req.url || !req.url.startsWith(REDIRECT_PATH)) {
        res.writeHead(404).end();
        return;
      }
      const url = new URL(req.url, `http://localhost:${REDIRECT_PORT}`);
      const code = url.searchParams.get('code');
      const error = url.searchParams.get('error');

      if (error) {
        res.writeHead(400, { 'Content-Type': 'text/plain' }).end(`OAuth error: ${error}`);
        server.close();
        rejectCode(new Error(`OAuth error: ${error}`));
        return;
      }
      if (!code) {
        res.writeHead(400, { 'Content-Type': 'text/plain' }).end('Missing code parameter');
        return;
      }

      res.writeHead(200, { 'Content-Type': 'text/html' }).end(
        '<html><body style="font-family:sans-serif;padding:40px"><h2>✅ Authorization complete</h2><p>You can close this tab and return to the terminal.</p></body></html>',
      );
      server.close();
      resolveCode(code);
    });

    server.listen(REDIRECT_PORT, 'localhost');
    server.on('error', rejectCode);
  });

main().catch((err) => {
  console.error('Authorization failed:', err);
  process.exit(1);
});
