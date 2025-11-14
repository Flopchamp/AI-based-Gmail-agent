require('dotenv').config();
const express = require('express');
const cron = require('node-cron');
const ContactAgent = require('./agent/contactAgent');
const logger = require('./utils/logger');
const { config, validateConfig } = require('./config/config');
const fs = require('fs').promises;
const path = require('path');

class Application {
  constructor() {
    this.app = express();
    this.agent = null;
    this.cronJob = null;
    this.lastCheckDate = new Date();
    this.isProcessing = false;
  }

  /**
   * Initialize the application
   */
  async initialize() {
    try {
      logger.info('🚀 Starting Gmail Contact Agent...');
      logger.info(`Environment: ${config.app.nodeEnv}`);
      logger.info(`AI Service: ${config.ai.service}`);
      logger.info(`Target Sender: ${config.targetSenderEmail}`);

      // Validate configuration
      validateConfig();

      // Initialize agent
      this.agent = new ContactAgent();
      await this.agent.initialize();

      // Setup Express routes
      this.setupRoutes();

      logger.info('✅ Application initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize application', error);
      throw error;
    }
  }

  /**
   * Setup Express routes for OAuth callback and status
   */
  setupRoutes() {
    this.app.get('/', (req, res) => {
      res.send(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Gmail Contact Agent</title>
            <style>
              body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; }
              h1 { color: #4285f4; }
              .status { background: #f0f0f0; padding: 15px; border-radius: 5px; margin: 20px 0; }
              .stat { margin: 10px 0; }
              .label { font-weight: bold; }
            </style>
          </head>
          <body>
            <h1>📧 Gmail Contact Agent</h1>
            <div class="status">
              <div class="stat"><span class="label">Status:</span> Running</div>
              <div class="stat"><span class="label">Target Sender:</span> ${config.targetSenderEmail}</div>
              <div class="stat"><span class="label">AI Service:</span> ${config.ai.service}</div>
              <div class="stat"><span class="label">Mode:</span> ${config.polling.useGmailWatch ? 'Gmail Watch API' : 'Polling'}</div>
              <div class="stat"><span class="label">Poll Interval:</span> ${config.polling.intervalMinutes} minutes</div>
            </div>
            <p><a href="/status">View Status</a></p>
          </body>
        </html>
      `);
    });

    this.app.get('/health', (req, res) => {
      res.json({ 
        status: 'healthy', 
        timestamp: new Date(),
        uptime: process.uptime()
      });
    });

    this.app.get('/status', async (req, res) => {
      try {
        const stats = this.agent.getStats();
        const contacts = await this.agent.sheetsService.getAllContacts();
        
        res.json({
          status: 'running',
          lastCheck: this.lastCheckDate,
          isProcessing: this.isProcessing,
          stats: {
            totalEmailsProcessed: stats.totalProcessed,
            totalContactsInSheet: contacts.length,
          },
          config: {
            targetSender: config.targetSenderEmail,
            aiService: config.ai.service,
            pollInterval: config.polling.intervalMinutes,
          },
        });
      } catch (error) {
        logger.error('Error getting status', error);
        res.status(500).json({ error: 'Failed to get status' });
      }
    });

    this.app.get('/oauth2callback', async (req, res) => {
      const code = req.query.code;
      if (!code) {
        return res.status(400).send('No authorization code provided');
      }

      try {
        const tokens = await this.agent.gmailService.getTokensFromCode(code);
        
        res.send(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>OAuth Success</title>
              <style>
                body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; }
                h1 { color: #4285f4; }
                .success { background: #d4edda; color: #155724; padding: 15px; border-radius: 5px; margin: 20px 0; }
                .token { background: #f8f9fa; padding: 10px; border-radius: 3px; overflow-wrap: break-word; margin: 10px 0; }
                .instructions { background: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; }
              </style>
            </head>
            <body>
              <h1>✅ OAuth Authorization Successful!</h1>
              <div class="success">
                Gmail API authorization completed successfully.
              </div>
              <div class="instructions">
                <h3>Next Steps:</h3>
                <ol>
                  <li>Copy your refresh token below</li>
                  <li>Add it to your .env file as GMAIL_REFRESH_TOKEN</li>
                  <li>Restart the application</li>
                </ol>
              </div>
              <h3>Refresh Token:</h3>
              <div class="token">${tokens.refresh_token || 'No refresh token (may already be set)'}</div>
              <p>You can now close this window.</p>
            </body>
          </html>
        `);
      } catch (error) {
        logger.error('OAuth callback error', error);
        res.status(500).send('OAuth authorization failed: ' + error.message);
      }
    });

    this.app.get('/process-now', async (req, res) => {
      if (this.isProcessing) {
        return res.json({ message: 'Already processing emails' });
      }

      res.json({ message: 'Started processing emails' });
      this.processEmails();
    });
  }

  /**
   * Process emails (called by cron or manually)
   */
  async processEmails() {
    if (this.isProcessing) {
      logger.warn('Already processing emails, skipping this cycle');
      return;
    }

    this.isProcessing = true;
    const startTime = Date.now();

    try {
      logger.info('⏰ Starting scheduled email processing...');
      
      await this.agent.processNewEmails(this.lastCheckDate);
      this.lastCheckDate = new Date();

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      logger.info(`✅ Email processing completed in ${duration}s\n`);
    } catch (error) {
      logger.error('Error during scheduled email processing', error);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Start the scheduler
   */
  startScheduler() {
    const intervalMinutes = config.polling.intervalMinutes;
    const cronExpression = `*/${intervalMinutes} * * * *`;

    logger.info(`📅 Starting scheduler: every ${intervalMinutes} minutes`);

    this.cronJob = cron.schedule(cronExpression, async () => {
      await this.processEmails();
    });

    logger.info('✅ Scheduler started');
  }

  /**
   * Stop the scheduler
   */
  stopScheduler() {
    if (this.cronJob) {
      this.cronJob.stop();
      logger.info('Scheduler stopped');
    }
  }

  /**
   * Process historical emails on first run
   */
  async processHistorical() {
    try {
      // Check if this is first run
      const processedFile = path.join(__dirname, '../.processed');
      let isFirstRun = false;

      try {
        await fs.access(processedFile);
      } catch {
        isFirstRun = true;
      }

      if (isFirstRun) {
        logger.info('🔍 First run detected - processing historical emails...');
        await this.agent.processHistoricalEmails();
        
        // Mark as processed
        await fs.writeFile(processedFile, new Date().toISOString());
        logger.info('✅ Historical processing complete');
      } else {
        logger.info('ℹ️  Not first run - skipping historical processing');
        logger.info('💡 To reprocess all emails, delete the .processed file');
      }
    } catch (error) {
      logger.error('Error processing historical emails', error);
    }
  }

  /**
   * Start the application
   */
  async start() {
    try {
      await this.initialize();

      // Start Express server
      this.app.listen(config.app.port, () => {
        logger.info(`🌐 Server listening on port ${config.app.port}`);
        logger.info(`🔗 Visit http://localhost:${config.app.port} for status`);
      });

      // Process historical emails if first run
      await this.processHistorical();

      // Start scheduler
      this.startScheduler();

      // Do initial check
      await this.processEmails();

      logger.info('\n✨ Gmail Contact Agent is now running!\n');
    } catch (error) {
      logger.error('Failed to start application', error);
      process.exit(1);
    }
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    logger.info('Shutting down gracefully...');
    
    this.stopScheduler();
    
    process.exit(0);
  }
}

// Handle shutdown signals
const app = new Application();

process.on('SIGINT', () => app.shutdown());
process.on('SIGTERM', () => app.shutdown());

// Start the application
app.start().catch(error => {
  logger.error('Fatal error starting application', error);
  process.exit(1);
});
