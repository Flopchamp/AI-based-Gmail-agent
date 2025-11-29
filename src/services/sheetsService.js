const { google } = require('googleapis');
const { config } = require('../config/config');
const logger = require('../utils/logger');

class SheetsService {
  constructor() {
    this.oauth2Client = null;
    this.sheets = null;
    this.spreadsheetId = config.sheets.spreadsheetId;
    this.sheetName = config.sheets.sheetName;
  }

  /**
   * Initialize Google Sheets API client
   */
  async initialize(oauth2Client) {
    try {
      this.oauth2Client = oauth2Client;
      this.sheets = google.sheets({ version: 'v4', auth: this.oauth2Client });
      
      // Ensure the sheet exists and has headers
      await this.ensureSheetSetup();
      
      logger.info('Google Sheets API initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Sheets API', error);
      throw error;
    }
  }

  /**
   * Ensure the sheet exists and has proper headers
   */
  async ensureSheetSetup() {
    try {
      // Get spreadsheet metadata
      const spreadsheet = await this.sheets.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
      });

      // Check if our sheet exists
      const sheet = spreadsheet.data.sheets.find(
        s => s.properties.title === this.sheetName
      );

      if (!sheet) {
        // Create the sheet
        await this.sheets.spreadsheets.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          requestBody: {
            requests: [{
              addSheet: {
                properties: {
                  title: this.sheetName,
                },
              },
            }],
          },
        });
        logger.info(`Created sheet: ${this.sheetName}`);
      }

      // Check if headers exist
  const range = `${this.sheetName}!A1:F1`;
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: range,
      });

      if (!response.data.values || response.data.values.length === 0) {
        // Add headers
        await this.sheets.spreadsheets.values.update({
          spreadsheetId: this.spreadsheetId,
          range: range,
          valueInputOption: 'RAW',
          requestBody: {
            values: [config.sheets.headers],
          },
        });
        logger.info('Added headers to sheet');
      }
    } catch (error) {
      logger.error('Failed to ensure sheet setup', error);
      throw error;
    }
  }

  /**
   * Get all contacts from the sheet
   */
  async getAllContacts() {
    try {
  const range = `${this.sheetName}!A2:F`;
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: range,
      });

      const rows = response.data.values || [];
      return rows.map((row, index) => ({
        rowNumber: index + 2, // +2 because row 1 is headers, and index is 0-based
        name: row[0] || '',
        email: row[1] || '',
        phone: row[2] || '',
        description: row[3] || '',
        category: row[4] || '',
        dateAdded: row[5] || '',
      }));
    } catch (error) {
      logger.error('Failed to get all contacts', error);
      throw error;
    }
  }

  /**
   * Find contact by email
   */
  async findContactByEmail(email) {
    try {
      const contacts = await this.getAllContacts();
      return contacts.find(contact => 
        contact.email.toLowerCase() === email.toLowerCase()
      );
    } catch (error) {
      logger.error(`Failed to find contact by email: ${email}`, error);
      throw error;
    }
  }

  /**
   * Add new contact to sheet
   */
  async addContact(contact) {
    try {
      const { name, email, phone, description, category } = contact;
      const dateAdded = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

      const range = `${this.sheetName}!A:F`;
      const response = await this.sheets.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: range,
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: {
          values: [[name, email, phone, description, category || '', dateAdded]],
        },
      });

      logger.info(`Added new contact: ${name} (${email})`);
      return response.data;
    } catch (error) {
      logger.error('Failed to add contact', error);
      throw error;
    }
  }

  /**
   * Update contact description
   */
  async updateContactDescription(rowNumber, newDescription) {
    try {
      const range = `${this.sheetName}!D${rowNumber}`;
      await this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: range,
        valueInputOption: 'RAW',
        requestBody: {
          values: [[newDescription]],
        },
      });

      logger.info(`Updated description for row ${rowNumber}`);
    } catch (error) {
      logger.error(`Failed to update description for row ${rowNumber}`, error);
      throw error;
    }
  }

  /**
   * Update entire contact row
   */
  async updateContact(rowNumber, contact) {
    try {
      const { name, email, phone, description } = contact;
      const range = `${this.sheetName}!A${rowNumber}:D${rowNumber}`;
      
      await this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: range,
        valueInputOption: 'RAW',
        requestBody: {
          values: [[name, email, phone, description]],
        },
      });

      logger.info(`Updated contact at row ${rowNumber}`);
    } catch (error) {
      logger.error(`Failed to update contact at row ${rowNumber}`, error);
      throw error;
    }
  }

  /**
   * Clear all data from sheet (except headers)
   */
  async clearAllContacts() {
    try {
      const range = `${this.sheetName}!A2:E`;
      await this.sheets.spreadsheets.values.clear({
        spreadsheetId: this.spreadsheetId,
        range: range,
      });

      logger.info('Cleared all contacts from sheet');
    } catch (error) {
      logger.error('Failed to clear contacts', error);
      throw error;
    }
  }
}

module.exports = SheetsService;
