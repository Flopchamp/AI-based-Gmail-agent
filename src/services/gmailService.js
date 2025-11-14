const { google } = require('googleapis');
const { config } = require('../config/config');
const logger = require('../utils/logger');
const fs = require('fs').promises;
const path = require('path');

class GmailService {
  constructor() {
    this.oauth2Client = null;
    this.gmail = null;
    this.watchExpiration = null;
  }

  /**
   * Initialize Gmail API client with OAuth2
   */
  async initialize() {
    try {
      this.oauth2Client = new google.auth.OAuth2(
        config.gmail.clientId,
        config.gmail.clientSecret,
        config.gmail.redirectUri
      );

      // Set credentials if refresh token exists
      if (config.gmail.refreshToken) {
        this.oauth2Client.setCredentials({
          refresh_token: config.gmail.refreshToken,
        });
      }

      this.gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });
      logger.info('Gmail API initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Gmail API', error);
      throw error;
    }
  }

  /**
   * Get authorization URL for OAuth2
   */
  getAuthUrl() {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: config.gmail.scopes,
      prompt: 'consent',
    });
  }

  /**
   * Exchange authorization code for tokens
   */
  async getTokensFromCode(code) {
    try {
      const { tokens } = await this.oauth2Client.getToken(code);
      this.oauth2Client.setCredentials(tokens);
      logger.info('OAuth tokens obtained successfully');
      return tokens;
    } catch (error) {
      logger.error('Failed to get tokens from code', error);
      throw error;
    }
  }

  /**
   * Setup Gmail watch for real-time notifications
   */
  async setupWatch() {
    try {
      const response = await this.gmail.users.watch({
        userId: 'me',
        requestBody: {
          topicName: 'projects/YOUR_PROJECT_ID/topics/gmail',
          labelIds: ['INBOX'],
        },
      });

      this.watchExpiration = response.data.expiration;
      logger.info(`Gmail watch setup successful. Expires at: ${new Date(parseInt(this.watchExpiration))}`);
      return response.data;
    } catch (error) {
      logger.error('Failed to setup Gmail watch', error);
      throw error;
    }
  }

  /**
   * Stop Gmail watch
   */
  async stopWatch() {
    try {
      await this.gmail.users.stop({ userId: 'me' });
      logger.info('Gmail watch stopped successfully');
    } catch (error) {
      logger.error('Failed to stop Gmail watch', error);
      throw error;
    }
  }

  /**
   * Get list of messages from specific sender
   */
  async getMessagesFromSender(senderEmail, maxResults = 100) {
    try {
      const query = `from:${senderEmail}`;
      const response = await this.gmail.users.messages.list({
        userId: 'me',
        q: query,
        maxResults: maxResults,
      });

      return response.data.messages || [];
    } catch (error) {
      logger.error(`Failed to get messages from ${senderEmail}`, error);
      throw error;
    }
  }

  /**
   * Get messages received after a specific date
   */
  async getNewMessagesFromSender(senderEmail, afterDate) {
    try {
      const dateStr = Math.floor(afterDate.getTime() / 1000);
      const query = `from:${senderEmail} after:${dateStr}`;
      
      const response = await this.gmail.users.messages.list({
        userId: 'me',
        q: query,
        maxResults: 50,
      });

      return response.data.messages || [];
    } catch (error) {
      logger.error(`Failed to get new messages from ${senderEmail}`, error);
      throw error;
    }
  }

  /**
   * Get full message details
   */
  async getMessage(messageId) {
    try {
      const response = await this.gmail.users.messages.get({
        userId: 'me',
        id: messageId,
        format: 'full',
      });

      return response.data;
    } catch (error) {
      logger.error(`Failed to get message ${messageId}`, error);
      throw error;
    }
  }

  /**
   * Extract email body from message
   */
  getEmailBody(message) {
    try {
      let body = '';

      if (message.payload.parts) {
        // Multi-part message
        for (const part of message.payload.parts) {
          if (part.mimeType === 'text/plain' && part.body.data) {
            body += Buffer.from(part.body.data, 'base64').toString('utf-8');
          } else if (part.mimeType === 'text/html' && part.body.data && !body) {
            body += Buffer.from(part.body.data, 'base64').toString('utf-8');
          }
        }
      } else if (message.payload.body && message.payload.body.data) {
        // Single part message
        body = Buffer.from(message.payload.body.data, 'base64').toString('utf-8');
      }

      return body;
    } catch (error) {
      logger.error('Failed to extract email body', error);
      return '';
    }
  }

  /**
   * Get email subject from message
   */
  getEmailSubject(message) {
    const headers = message.payload.headers;
    const subjectHeader = headers.find(h => h.name.toLowerCase() === 'subject');
    return subjectHeader ? subjectHeader.value : '';
  }

  /**
   * Get sender email from message
   */
  getSenderEmail(message) {
    const headers = message.payload.headers;
    const fromHeader = headers.find(h => h.name.toLowerCase() === 'from');
    if (fromHeader) {
      const match = fromHeader.value.match(/<(.+?)>/);
      return match ? match[1] : fromHeader.value;
    }
    return '';
  }

  /**
   * Get email date from message
   */
  getEmailDate(message) {
    const headers = message.payload.headers;
    const dateHeader = headers.find(h => h.name.toLowerCase() === 'date');
    return dateHeader ? new Date(dateHeader.value) : new Date(parseInt(message.internalDate));
  }

  /**
   * Mark message as read
   */
  async markAsRead(messageId) {
    try {
      await this.gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          removeLabelIds: ['UNREAD'],
        },
      });
      logger.debug(`Message ${messageId} marked as read`);
    } catch (error) {
      logger.error(`Failed to mark message ${messageId} as read`, error);
    }
  }

  /**
   * Add label to message
   */
  async addLabel(messageId, labelName) {
    try {
      // First, find or create the label
      const labels = await this.gmail.users.labels.list({ userId: 'me' });
      let label = labels.data.labels.find(l => l.name === labelName);

      if (!label) {
        const createResponse = await this.gmail.users.labels.create({
          userId: 'me',
          requestBody: {
            name: labelName,
            labelListVisibility: 'labelShow',
            messageListVisibility: 'show',
          },
        });
        label = createResponse.data;
      }

      await this.gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          addLabelIds: [label.id],
        },
      });
      logger.debug(`Label '${labelName}' added to message ${messageId}`);
    } catch (error) {
      logger.error(`Failed to add label to message ${messageId}`, error);
    }
  }
}

module.exports = GmailService;
