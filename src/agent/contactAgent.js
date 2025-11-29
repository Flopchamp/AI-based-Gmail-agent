const GmailService = require('../services/gmailService');
const SheetsService = require('../services/sheetsService');
const AIService = require('../services/aiService');
const logger = require('../utils/logger');
const { config } = require('../config/config');

class ContactAgent {
  constructor() {
    this.gmailService = new GmailService();
    this.sheetsService = new SheetsService();
    this.aiService = new AIService();
    this.processedMessageIds = new Set();
  }

  /**
   * Initialize all services
   */
  async initialize() {
    try {
      await this.gmailService.initialize();
      await this.sheetsService.initialize(this.gmailService.oauth2Client);
      logger.info('Contact Agent initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Contact Agent', error);
      throw error;
    }
  }

  /**
   * Check if email is an introduction email
   */
  async isIntroductionEmail(subject, body) {
    try {
      const result = await this.aiService.isIntroductionEmail(subject, body);
      return result.isIntroduction && result.confidence >= 0.6;
    } catch (error) {
      logger.error('Error checking if email is introduction', error);
      return false;
    }
  }

  /**
   * Extract contact information from email
   */
  async extractContactInfo(subject, body) {
    try {
      const contactInfo = await this.aiService.extractContactInfo(subject, body);
      
      // Validate that we have at least name and email
      if (!contactInfo.name || !contactInfo.email) {
        logger.warn('Extracted contact info missing required fields');
        return null;
      }

      return {
        name: contactInfo.name.trim(),
        email: contactInfo.email.trim().toLowerCase(),
        phone: contactInfo.phone?.trim() || '',
        description: contactInfo.description?.trim() || '',
      };
    } catch (error) {
      logger.error('Error extracting contact info', error);
      return null;
    }
  }

  /**
   * Find contact in Google Sheets by email
   */
  async findContactInSheet(email) {
    try {
      const contact = await this.sheetsService.findContactByEmail(email);
      return contact;
    } catch (error) {
      logger.error(`Error finding contact ${email} in sheet`, error);
      return null;
    }
  }

  /**
   * Add new contact to Google Sheets
   */
  async addContactToSheet(contactInfo) {
    try {
      await this.sheetsService.addContact(contactInfo);
      logger.info(`✅ Added new contact: ${contactInfo.name} (${contactInfo.email})`);
      return true;
    } catch (error) {
      logger.error('Error adding contact to sheet', error);
      return false;
    }
  }

  /**
   * Update contact description in Google Sheets
   */
  async updateContactDescription(rowNumber, newDescription) {
    try {
      await this.sheetsService.updateContactDescription(rowNumber, newDescription);
      logger.info(`✅ Updated description for row ${rowNumber}`);
      return true;
    } catch (error) {
      logger.error(`Error updating description for row ${rowNumber}`, error);
      return false;
    }
  }

  /**
   * Improve existing description with new information
   */
  async improveDescription(oldDescription, newEmailBody) {
    try {
      const improvedDescription = await this.aiService.improveDescription(
        oldDescription,
        newEmailBody
      );
      return improvedDescription;
    } catch (error) {
      logger.error('Error improving description', error);
      return oldDescription; // Return original if improvement fails
    }
  }

  /**
   * Process a single email message
   */
  async processEmail(messageId) {
    try {
      // Skip if already processed
      if (this.processedMessageIds.has(messageId)) {
        logger.debug(`Message ${messageId} already processed, skipping`);
        return;
      }

      logger.info(`📧 Processing message: ${messageId}`);

      // Get full message details
      const message = await this.gmailService.getMessage(messageId);
      
      // Extract email details
      const subject = this.gmailService.getEmailSubject(message);
      const body = this.gmailService.getEmailBody(message);
      const sender = this.gmailService.getSenderEmail(message);

      // Verify sender matches target
      if (sender.toLowerCase() !== config.targetSenderEmail.toLowerCase()) {
        logger.debug(`Email from ${sender} doesn't match target sender, skipping`);
        this.processedMessageIds.add(messageId);
        return;
      }

      logger.info(`📬 Email from target sender: "${subject}"`);

      // Classify the email
      const classification = await this.aiService.classifyEmail(subject, body);
      logger.info(`📂 Email classified as: ${classification.category} (confidence: ${Math.round(classification.confidence * 100)}%)`);
      await this.gmailService.addLabel(messageId, classification.category.replace(/ /g, '-'));

      if (classification.category === 'Introduction') {
        // Extract contact information
        const contactInfo = await this.extractContactInfo(subject, body);
        if (!contactInfo) {
          logger.warn('⚠️  Failed to extract contact information');
          this.processedMessageIds.add(messageId);
          await this.gmailService.addLabel(messageId, 'Extraction-Failed');
          return;
        }
        logger.info(`👤 Extracted contact: ${contactInfo.name} (${contactInfo.email})`);
        // Check if contact already exists
        const existingContact = await this.findContactInSheet(contactInfo.email);
        if (existingContact) {
          logger.info(`📝 Contact already exists at row ${existingContact.rowNumber}`);
          // Improve the description with new information
          const improvedDescription = await this.improveDescription(
            existingContact.description,
            body
          );
          // Update only if description actually improved
          if (improvedDescription !== existingContact.description) {
            await this.updateContactDescription(
              existingContact.rowNumber,
              improvedDescription
            );
            logger.info('🔄 Description updated with new information');
          } else {
            logger.info('ℹ️  Description unchanged');
          }
          await this.gmailService.addLabel(messageId, 'Contact-Updated');
        } else {
          // Add new contact (with category)
          await this.addContactToSheet({ ...contactInfo, category: classification.category });
          await this.gmailService.addLabel(messageId, 'Contact-Added');
        }
      }
      // Mark as processed
      this.processedMessageIds.add(messageId);
      logger.info(`✅ Successfully processed message ${messageId}\n`);
    } catch (error) {
      logger.error(`Failed to process message ${messageId}`, error);
      throw error;
    }
  }

  /**
   * Process all past emails from target sender
   */
  async processHistoricalEmails() {
    try {
      logger.info('🔍 Scanning historical emails...');
      
      const messages = await this.gmailService.getMessagesFromSender(
        config.targetSenderEmail,
        100
      );

      if (!messages || messages.length === 0) {
        logger.info('No historical emails found from target sender');
        return;
      }

      logger.info(`Found ${messages.length} historical emails to process`);

      for (const message of messages) {
        try {
          await this.processEmail(message.id);
          // Small delay to avoid rate limits
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          logger.error(`Error processing historical email ${message.id}`, error);
          // Continue with next message
        }
      }

      logger.info('✅ Finished processing historical emails\n');
    } catch (error) {
      logger.error('Error processing historical emails', error);
      throw error;
    }
  }

  /**
   * Process new emails (for polling mode)
   */
  async processNewEmails(lastCheckDate) {
    try {
      logger.info('🔍 Checking for new emails...');
      
      const messages = await this.gmailService.getNewMessagesFromSender(
        config.targetSenderEmail,
        lastCheckDate
      );

      if (!messages || messages.length === 0) {
        logger.info('No new emails found');
        return;
      }

      logger.info(`Found ${messages.length} new emails to process`);

      for (const message of messages) {
        try {
          await this.processEmail(message.id);
          // Small delay to avoid rate limits
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          logger.error(`Error processing new email ${message.id}`, error);
          // Continue with next message
        }
      }

      logger.info('✅ Finished processing new emails\n');
    } catch (error) {
      logger.error('Error processing new emails', error);
      throw error;
    }
  }

  /**
   * Get processing statistics
   */
  getStats() {
    return {
      totalProcessed: this.processedMessageIds.size,
      processedIds: Array.from(this.processedMessageIds),
    };
  }
}

module.exports = ContactAgent;
