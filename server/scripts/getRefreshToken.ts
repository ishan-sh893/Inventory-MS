import readline from 'readline';
import dotenv from 'dotenv';
import { google } from 'googleapis';

dotenv.config();

// Usage: set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in .env, then run:
//   node ./scripts/getRefreshToken.ts

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

async function main() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT || 'urn:ietf:wg:oauth:2.0:oob';

  if (!clientId || !clientSecret) {
    console.error('Please set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in .env');
    process.exit(1);
  }

  const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/gmail.send'],
    prompt: 'consent',
  });

  console.log('\nVisit the following URL in your browser and grant access:\n');
  console.log(authUrl);
  console.log('\nAfter granting access you will be given a code. Paste it here.\n');

  rl.question('Enter code: ', async (code) => {
    try {
      const { tokens } = await oAuth2Client.getToken(code.trim());
      console.log('\nReceived tokens:');
      console.log(JSON.stringify(tokens, null, 2));
      console.log('\nSave the `refresh_token` value into your server .env as GOOGLE_OAUTH_REFRESH_TOKEN');
    } catch (err) {
      console.error('Error exchanging code for tokens', err);
    } finally {
      rl.close();
    }
  });
}

main();
