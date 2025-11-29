require('dotenv').config();

const config = {
  // Gmail Configuration
  gmail: {
    clientId: process.env.GMAIL_CLIENT_ID,
    clientSecret: process.env.GMAIL_CLIENT_SECRET,
    redirectUri: process.env.GMAIL_REDIRECT_URI || 'http://localhost:3000/oauth2callback',
    refreshToken: process.env.GMAIL_REFRESH_TOKEN,
    scopes: [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.modify',
    ],
  },

  // Google Sheets Configuration
  sheets: {
    spreadsheetId: process.env.GOOGLE_SHEET_ID,
    sheetName: 'Contacts',
  headers: ['Name', 'Email', 'Phone', 'Description', 'Category', 'Date Added'],
  },

  // AI Service Configuration
  ai: {
    service: process.env.AI_SERVICE || 'gemini',
    gemini: {
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || 'gemini-1.5-pro',
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
    },
    claude: {
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-20241022',
    },
  },

  // Email Filter
  targetSenderEmail: process.env.TARGET_SENDER_EMAIL,

  // Application Settings
  app: {
    port: process.env.PORT || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: process.env.LOG_LEVEL || 'info',
  },

  // Polling Configuration
  polling: {
    intervalMinutes: parseInt(process.env.POLL_INTERVAL_MINUTES) || 5,
    useGmailWatch: process.env.USE_GMAIL_WATCH === 'true',
  },
};

// Validation
function validateConfig() {
  const errors = [];

  if (!config.gmail.clientId) errors.push('GMAIL_CLIENT_ID is required');
  if (!config.gmail.clientSecret) errors.push('GMAIL_CLIENT_SECRET is required');
  if (!config.gmail.refreshToken) errors.push('GMAIL_REFRESH_TOKEN is required');
  if (!config.sheets.spreadsheetId) errors.push('GOOGLE_SHEET_ID is required');
  if (!config.targetSenderEmail) errors.push('TARGET_SENDER_EMAIL is required');

  if (config.ai.service === 'gemini' && !config.ai.gemini.apiKey) {
    errors.push('GEMINI_API_KEY is required when AI_SERVICE is gemini');
  }

  if (config.ai.service === 'openai' && !config.ai.openai.apiKey) {
    errors.push('OPENAI_API_KEY is required when AI_SERVICE is openai');
  }

  if (config.ai.service === 'claude' && !config.ai.claude.apiKey) {
    errors.push('ANTHROPIC_API_KEY is required when AI_SERVICE is claude');
  }

  if (errors.length > 0) {
    throw new Error(`Configuration errors:\n${errors.join('\n')}`);
  }
}

module.exports = { config, validateConfig };
