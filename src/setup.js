require('dotenv').config();
const express = require('express');
const { google } = require('googleapis');
const { config } = require('./config/config');
const logger = require('./utils/logger');

/**
 * OAuth Setup Helper
 * This script helps you obtain OAuth tokens for Gmail and Google Sheets API
 */

const app = express();
const PORT = config.app.port;

const oauth2Client = new google.auth.OAuth2(
  config.gmail.clientId,
  config.gmail.clientSecret,
  config.gmail.redirectUri
);

// Combined scopes for Gmail and Sheets
const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/spreadsheets',
];

app.get('/', (req, res) => {
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });

  res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Gmail Contact Agent - OAuth Setup</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            max-width: 800px;
            margin: 50px auto;
            padding: 20px;
            line-height: 1.6;
          }
          h1 { color: #4285f4; }
          .step {
            background: #f0f0f0;
            padding: 20px;
            margin: 20px 0;
            border-radius: 5px;
            border-left: 4px solid #4285f4;
          }
          .button {
            display: inline-block;
            background: #4285f4;
            color: white;
            padding: 12px 24px;
            text-decoration: none;
            border-radius: 5px;
            font-weight: bold;
            margin: 10px 0;
          }
          .button:hover {
            background: #357ae8;
          }
          code {
            background: #f5f5f5;
            padding: 2px 6px;
            border-radius: 3px;
            font-family: monospace;
          }
          .warning {
            background: #fff3cd;
            border-left: 4px solid #ffc107;
            padding: 15px;
            margin: 20px 0;
          }
        </style>
      </head>
      <body>
        <h1>📧 Gmail Contact Agent - OAuth Setup</h1>
        
        <div class="warning">
          <strong>⚠️ Important:</strong> Make sure you have created OAuth 2.0 credentials in Google Cloud Console
          and added the redirect URI: <code>${config.gmail.redirectUri}</code>
        </div>

        <div class="step">
          <h3>Step 1: Authorize Access</h3>
          <p>Click the button below to authorize this application to access your Gmail and Google Sheets:</p>
          <a href="${authUrl}" class="button">🔐 Authorize Gmail & Sheets Access</a>
        </div>

        <div class="step">
          <h3>Step 2: Copy Your Refresh Token</h3>
          <p>After authorization, you'll receive a refresh token. Copy it and add it to your <code>.env</code> file.</p>
        </div>

        <div class="step">
          <h3>Step 3: Update .env File</h3>
          <p>Make sure your <code>.env</code> file contains:</p>
          <ul>
            <li><code>GMAIL_REFRESH_TOKEN</code> - Your refresh token from step 2</li>
            <li><code>GOOGLE_SHEET_ID</code> - Your Google Sheet ID</li>
            <li><code>TARGET_SENDER_EMAIL</code> - The email address to monitor</li>
            <li><code>OPENAI_API_KEY</code> or <code>ANTHROPIC_API_KEY</code> - Your AI service API key</li>
          </ul>
        </div>

        <div class="step">
          <h3>Step 4: Start the Application</h3>
          <p>Run: <code>npm start</code></p>
        </div>
      </body>
    </html>
  `);
});

app.get('/oauth2callback', async (req, res) => {
  const code = req.query.code;
  
  if (!code) {
    return res.status(400).send('No authorization code provided');
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);
    
    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>OAuth Success</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              max-width: 800px;
              margin: 50px auto;
              padding: 20px;
            }
            h1 { color: #4285f4; }
            .success {
              background: #d4edda;
              color: #155724;
              padding: 20px;
              border-radius: 5px;
              margin: 20px 0;
            }
            .token-box {
              background: #f8f9fa;
              padding: 15px;
              border-radius: 5px;
              margin: 20px 0;
              border: 1px solid #dee2e6;
            }
            .token {
              background: white;
              padding: 10px;
              border-radius: 3px;
              overflow-wrap: break-word;
              font-family: monospace;
              font-size: 12px;
              margin: 10px 0;
            }
            .copy-button {
              background: #4285f4;
              color: white;
              border: none;
              padding: 8px 16px;
              border-radius: 3px;
              cursor: pointer;
              margin: 5px 0;
            }
            .copy-button:hover {
              background: #357ae8;
            }
            .instructions {
              background: #fff3cd;
              padding: 20px;
              border-radius: 5px;
              margin: 20px 0;
            }
          </style>
        </head>
        <body>
          <h1>✅ Authorization Successful!</h1>
          
          <div class="success">
            <strong>Success!</strong> OAuth authorization completed.
          </div>

          <div class="instructions">
            <h3>📝 Next Steps:</h3>
            <ol>
              <li>Copy your refresh token below</li>
              <li>Open your <code>.env</code> file</li>
              <li>Set <code>GMAIL_REFRESH_TOKEN=your_token_here</code></li>
              <li>Save the file and restart the application with <code>npm start</code></li>
            </ol>
          </div>

          <div class="token-box">
            <h3>🔑 Your Refresh Token:</h3>
            ${tokens.refresh_token ? `
              <div class="token" id="refreshToken">${tokens.refresh_token}</div>
              <button class="copy-button" onclick="copyToken()">📋 Copy Token</button>
            ` : `
              <p style="color: #856404;">
                ⚠️ No new refresh token generated (you may already have one configured).
                If you need a new token, revoke access in your Google Account settings and try again.
              </p>
            `}
          </div>

          <div class="token-box">
            <h3>ℹ️ Full Token Response (for debugging):</h3>
            <pre style="overflow-x: auto;">${JSON.stringify(tokens, null, 2)}</pre>
          </div>

          <p>✅ You can now close this window and start using the application!</p>

          <script>
            function copyToken() {
              const token = document.getElementById('refreshToken').textContent;
              navigator.clipboard.writeText(token).then(() => {
                alert('Token copied to clipboard!');
              });
            }
          </script>
        </body>
      </html>
    `);

    logger.info('OAuth tokens obtained successfully');
    logger.info('Refresh token:', tokens.refresh_token || 'Already set');
  } catch (error) {
    logger.error('Error getting tokens:', error);
    res.status(500).send(`
      <h1>❌ Error</h1>
      <p>Failed to get tokens: ${error.message}</p>
      <p><a href="/">Try again</a></p>
    `);
  }
});

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║        📧 Gmail Contact Agent - OAuth Setup                ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝

🌐 Setup server running on: http://localhost:${PORT}

📝 Instructions:
   1. Open your browser and visit: http://localhost:${PORT}
   2. Follow the steps to authorize the application
   3. Copy your refresh token
   4. Add it to your .env file
   5. Run 'npm start' to start the main application

⚠️  Make sure you have:
   - Created OAuth 2.0 credentials in Google Cloud Console
   - Enabled Gmail API and Google Sheets API
   - Added http://localhost:${PORT}/oauth2callback as a redirect URI

Press Ctrl+C to stop this setup server.
  `);
});
