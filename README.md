# 📧 Gmail Contact Agent

An intelligent AI-powered agent that automatically monitors your Gmail inbox, detects introduction emails from a specific sender, extracts contact information, and maintains a structured contact database in Google Sheets.

## 🌟 Features

- **Gmail Integration**: Connects to Gmail using OAuth 2.0
- **Smart Email Detection**: Uses AI (OpenAI GPT-4 or Claude) to identify introduction emails
- **Contact Extraction**: Automatically extracts name, email, phone, and description
- **Google Sheets Integration**: Stores contacts in a structured spreadsheet
- **Duplicate Prevention**: Checks for existing contacts before adding
- **Smart Description Updates**: Improves contact descriptions with new information using AI
- **Continuous Monitoring**: Polls for new emails at configurable intervals
- **Historical Processing**: Scans past emails on first run
- **Production Ready**: Comprehensive error handling, logging, and configuration

## 📋 Prerequisites

- Node.js 16+ installed
- A Google Cloud Project with Gmail API and Google Sheets API enabled
- OAuth 2.0 credentials (Client ID and Secret)
- OpenAI API key OR Anthropic (Claude) API key
- A Google Sheet for storing contacts

## 🚀 Quick Start

### 1. Clone and Install

```bash
cd "c:\Users\alooh\Desktop\AI-based Gmail agent"
npm install
```

### 2. Google Cloud Setup

#### Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Navigate to **APIs & Services** > **Library**
4. Enable the following APIs:
   - Gmail API
   - Google Sheets API

#### Create OAuth 2.0 Credentials

1. Go to **APIs & Services** > **Credentials**
2. Click **Create Credentials** > **OAuth client ID**
3. Choose **Web application**
4. Add authorized redirect URIs:
   ```
   http://localhost:3000/oauth2callback
   ```
5. Save your **Client ID** and **Client Secret**

### 3. Create a Google Sheet

1. Go to [Google Sheets](https://sheets.google.com)
2. Create a new spreadsheet
3. Copy the Sheet ID from the URL:
   ```
   https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit
   ```

### 4. Get AI API Key

#### Option A: OpenAI (GPT-4)
1. Go to [OpenAI Platform](https://platform.openai.com/)
2. Navigate to API Keys
3. Create a new API key

#### Option B: Anthropic (Claude)
1. Go to [Anthropic Console](https://console.anthropic.com/)
2. Navigate to API Keys
3. Create a new API key

### 5. Configure Environment

1. Copy the example environment file:
```bash
copy .env.example .env
```

2. Edit `.env` and fill in your values:

```env
# Gmail API Configuration
GMAIL_CLIENT_ID=your_gmail_client_id_here
GMAIL_CLIENT_SECRET=your_gmail_client_secret_here
GMAIL_REDIRECT_URI=http://localhost:3000/oauth2callback

# Google Sheets Configuration
GOOGLE_SHEET_ID=your_google_sheet_id_here

# AI Service Configuration (Choose ONE)
AI_SERVICE=openai
OPENAI_API_KEY=your_openai_api_key_here

# Email Filter Configuration
TARGET_SENDER_EMAIL=sender@example.com

# Application Configuration
PORT=3000
POLL_INTERVAL_MINUTES=5
```

### 6. Run OAuth Setup

```bash
npm run setup
```

1. Open your browser to `http://localhost:3000`
2. Click "Authorize Gmail & Sheets Access"
3. Sign in with your Google account
4. Grant the requested permissions
5. Copy the refresh token
6. Add it to your `.env` file as `GMAIL_REFRESH_TOKEN`

### 7. Start the Application

```bash
npm start
```

The agent will:
- Process all historical emails on first run
- Start monitoring for new emails
- Display status at `http://localhost:3000`

## 📁 Project Structure

```
AI-based Gmail agent/
├── src/
│   ├── agent/
│   │   └── contactAgent.js      # Main agent logic
│   ├── services/
│   │   ├── gmailService.js      # Gmail API integration
│   │   ├── sheetsService.js     # Google Sheets integration
│   │   └── aiService.js         # OpenAI/Claude integration
│   ├── config/
│   │   └── config.js            # Configuration management
│   ├── utils/
│   │   └── logger.js            # Winston logger setup
│   ├── index.js                 # Main application
│   └── setup.js                 # OAuth setup helper
├── logs/                        # Application logs
├── .env                         # Environment variables (not in git)
├── .env.example                 # Environment template
├── package.json
└── README.md
```

## 🔧 Configuration Options

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GMAIL_CLIENT_ID` | Google OAuth Client ID | Yes |
| `GMAIL_CLIENT_SECRET` | Google OAuth Client Secret | Yes |
| `GMAIL_REFRESH_TOKEN` | OAuth Refresh Token | Yes |
| `GOOGLE_SHEET_ID` | Google Sheet ID for contacts | Yes |
| `TARGET_SENDER_EMAIL` | Email address to monitor | Yes |
| `AI_SERVICE` | AI service to use (`openai` or `claude`) | Yes |
| `OPENAI_API_KEY` | OpenAI API key (if using OpenAI) | Conditional |
| `ANTHROPIC_API_KEY` | Anthropic API key (if using Claude) | Conditional |
| `PORT` | Server port | No (default: 3000) |
| `POLL_INTERVAL_MINUTES` | Minutes between email checks | No (default: 5) |
| `LOG_LEVEL` | Logging level (debug, info, warn, error) | No (default: info) |

### AI Models

#### OpenAI
- Default: `gpt-4-turbo-preview`
- Alternatives: `gpt-4`, `gpt-3.5-turbo`

#### Claude
- Default: `claude-3-sonnet-20240229`
- Alternatives: `claude-3-opus-20240229`, `claude-3-haiku-20240307`

## 📊 Google Sheets Format

The agent will create/use a sheet with these columns:

| Name | Email | Phone | Description | Date Added |
|------|-------|-------|-------------|------------|
| John Doe | john@example.com | +1-555-0123 | Software engineer specializing in AI | 2025-11-14 |

## 🔄 How It Works

### Email Processing Flow

1. **Scan**: Agent fetches emails from the target sender
2. **Detect**: AI analyzes if email is an introduction
3. **Extract**: AI extracts contact information (name, email, phone, description)
4. **Check**: Searches Google Sheets for existing contact by email
5. **Action**:
   - If **new contact**: Add new row to sheet
   - If **existing contact**: Use AI to improve description, then update

### Core Functions

#### `isIntroductionEmail(subject, body)`
- Uses AI to classify if email is an introduction
- Returns: `{ isIntroduction: boolean, confidence: number }`

#### `extractContactInfo(subject, body)`
- Extracts structured contact data using AI
- Returns: `{ name, email, phone, description }`

#### `findContactInSheet(email)`
- Searches sheet for contact by email address
- Returns: Contact object or null

#### `addContactToSheet(contactInfo)`
- Adds new contact row to Google Sheet
- Includes current date as "Date Added"

#### `updateContactDescription(rowNumber, description)`
- Updates description cell for existing contact
- Preserves other fields

#### `improveDescription(oldDescription, newContext)`
- Uses AI to synthesize better description
- Combines old and new information

## 🖥️ API Endpoints

### `GET /`
Home page with status overview

### `GET /status`
JSON status response:
```json
{
  "status": "running",
  "lastCheck": "2025-11-14T10:30:00.000Z",
  "stats": {
    "totalEmailsProcessed": 42,
    "totalContactsInSheet": 15
  }
}
```

### `GET /process-now`
Manually trigger email processing

### `GET /oauth2callback`
OAuth 2.0 callback endpoint (used during setup)

## 📝 Logs

Logs are stored in the `logs/` directory:

- `combined.log`: All logs
- `error.log`: Errors only

Log format:
```
2025-11-14 10:30:45 [INFO]: Processing message: abc123
2025-11-14 10:30:46 [INFO]: ✅ Detected as introduction email
2025-11-14 10:30:47 [INFO]: 👤 Extracted contact: John Doe (john@example.com)
2025-11-14 10:30:48 [INFO]: ✅ Added new contact: John Doe (john@example.com)
```

## 🐛 Troubleshooting

### "Configuration errors: GMAIL_REFRESH_TOKEN is required"
- Run `npm run setup` to get your refresh token
- Make sure it's added to `.env`

### "Failed to initialize Gmail API"
- Check your Client ID and Client Secret
- Verify Gmail API is enabled in Google Cloud Console
- Ensure redirect URI is correctly configured

### "No emails found from target sender"
- Verify `TARGET_SENDER_EMAIL` is correct
- Check that emails exist from this sender in your inbox

### AI extraction returns null
- Check AI API key is valid
- Verify you have sufficient credits/quota
- Check logs for detailed error messages

### "Failed to get all contacts" from Sheets
- Verify Google Sheets API is enabled
- Check `GOOGLE_SHEET_ID` is correct
- Ensure the sheet is accessible by the authenticated account

## 🔒 Security Best Practices

1. **Never commit `.env` file** - It contains sensitive credentials
2. **Rotate tokens regularly** - Refresh OAuth tokens periodically
3. **Use environment variables** - Don't hardcode credentials
4. **Limit API scopes** - Only request necessary permissions
5. **Monitor logs** - Check for unusual activity
6. **Secure your sheet** - Don't make it publicly accessible

## 🚀 Deployment

### Local Development
```bash
npm run dev
```

### Production

#### Option 1: PM2 (Recommended)
```bash
npm install -g pm2
pm2 start src/index.js --name gmail-agent
pm2 save
pm2 startup
```

#### Option 2: Docker
Create `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
CMD ["node", "src/index.js"]
```

Build and run:
```bash
docker build -t gmail-agent .
docker run -d --env-file .env -p 3000:3000 gmail-agent
```

#### Option 3: Cloud Platforms
- **Heroku**: Add `Procfile` with `web: node src/index.js`
- **Google Cloud Run**: Use the Dockerfile above
- **AWS EC2**: Use PM2 or systemd service

### Environment Variables in Production
Set all `.env` variables in your deployment platform's configuration.

## 📈 Performance Optimization

### Reduce API Calls
- Increase `POLL_INTERVAL_MINUTES` (default: 5)
- Use Gmail Watch API instead of polling (advanced)

### Reduce AI Costs
- Use `gpt-3.5-turbo` instead of `gpt-4`
- Use Claude Haiku instead of Sonnet/Opus

### Rate Limiting
- Gmail API: 250 quota units/user/second
- Sheets API: 100 requests/100 seconds/user
- Built-in delays prevent hitting limits

## 🧪 Testing

Test introduction email detection:
```bash
# Send a test email from your target sender with content like:
Subject: Introduction to John Doe

Hi,

I'd like to introduce you to John Doe.

John is a software engineer at TechCorp and specializes in AI/ML.
You can reach him at john.doe@techcorp.com or +1-555-0123.

Best regards
```

Check the logs and Google Sheet for the new contact.

## 🤝 Contributing

Feel free to submit issues, fork the repository, and create pull requests for any improvements.

## 📄 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🆘 Support

For issues or questions:
1. Check the logs in `logs/` directory
2. Review configuration in `.env`
3. Verify all APIs are enabled in Google Cloud Console
4. Check API quotas and billing

## 🎯 Future Enhancements

- [ ] Gmail Watch API for real-time notifications
- [ ] Support for multiple sender emails
- [ ] Web dashboard for contact management
- [ ] Email templates for automatic responses
- [ ] Integration with CRM systems
- [ ] Machine learning model fine-tuning
- [ ] Multi-language support
- [ ] Contact deduplication
- [ ] Export contacts to various formats

---

**Built with ❤️ using Node.js, Google APIs, and AI**
