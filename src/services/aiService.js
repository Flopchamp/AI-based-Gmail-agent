const { GoogleGenerativeAI } = require('@google/generative-ai');
const OpenAI = require('openai');
const Anthropic = require('@anthropic-ai/sdk');
const { config } = require('../config/config');
const logger = require('../utils/logger');

class AIService {
  /**
   * Classify email into categories (introduction, meeting, follow-up, etc.)
   */
  async classifyEmail(subject, body) {
    try {
      const prompt = `Analyze the following email and classify it into one of these categories:\n- Introduction\n- Meeting Request\n- Follow-up\n- Business Opportunity\n- Event Invitation\n- Document Sharing\n- General Communication\n\nEmail Subject: ${subject}\n\nEmail Body:\n${body}\n\nRespond with ONLY a JSON object in this exact format:\n{\n  \"category\": \"CategoryName\",\n  \"confidence\": 0.0 to 1.0,\n  \"reasoning\": \"brief explanation\"\n}`;

      let response;
      if (this.service === 'gemini') {
        const fullPrompt = `You are an expert at classifying emails. Always respond with valid JSON only.\n\n${prompt}`;
        const result = await this.model.generateContent(fullPrompt);
        const text = result.response.text();
        const parsed = JSON.parse(text);
        logger.debug(`Email classification result: ${JSON.stringify(parsed)}`);
        return parsed;
      } else if (this.service === 'openai') {
        response = await this.client.chat.completions.create({
          model: config.ai.openai.model,
          messages: [
            {
              role: 'system',
              content: 'You are an expert at classifying emails. Always respond with valid JSON only.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.3,
          response_format: { type: 'json_object' },
        });
        const result = JSON.parse(response.choices[0].message.content);
        logger.debug(`Email classification result: ${JSON.stringify(result)}`);
        return result;
      } else if (this.service === 'claude') {
        response = await this.client.messages.create({
          model: config.ai.claude.model,
          max_tokens: 1024,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.3,
        });
        const result = JSON.parse(response.content[0].text);
        logger.debug(`Email classification result: ${JSON.stringify(result)}`);
        return result;
      }
    } catch (error) {
      logger.error('Failed to classify email', error);
      throw error;
    }
  }
  constructor() {
    this.service = config.ai.service;
    this.client = null;
    this.initialize();
  }

  /**
   * Initialize AI client based on configuration
   */
  initialize() {
    try {
      if (this.service === 'gemini') {
        this.client = new GoogleGenerativeAI(config.ai.gemini.apiKey);
        this.model = this.client.getGenerativeModel({ 
          model: config.ai.gemini.model,
          generationConfig: {
            temperature: 0.3,
          }
        });
        logger.info('Gemini client initialized');
      } else if (this.service === 'openai') {
        this.client = new OpenAI({
          apiKey: config.ai.openai.apiKey,
        });
        logger.info('OpenAI client initialized');
      } else if (this.service === 'claude') {
        this.client = new Anthropic({
          apiKey: config.ai.claude.apiKey,
        });
        logger.info('Claude client initialized');
      } else {
        throw new Error(`Unsupported AI service: ${this.service}`);
      }
    } catch (error) {
      logger.error('Failed to initialize AI service', error);
      throw error;
    }
  }

  /**
   * Check if an email is an introduction email
   */
  async isIntroductionEmail(subject, body) {
    try {
      const prompt = `Analyze the following email and determine if it is an introduction email where someone is introducing another person/contact to the recipient.

Email Subject: ${subject}

Email Body:
${body}

Respond with ONLY a JSON object in this exact format:
{
  "isIntroduction": true or false,
  "confidence": 0.0 to 1.0,
  "reasoning": "brief explanation"
}`;

      let response;
      if (this.service === 'gemini') {
        const fullPrompt = `You are an expert at analyzing emails and identifying introduction emails. Always respond with valid JSON only.\n\n${prompt}`;
        const result = await this.model.generateContent(fullPrompt);
        const text = result.response.text();
        const parsed = JSON.parse(text);
        logger.debug(`Introduction check result: ${JSON.stringify(parsed)}`);
        return parsed;
      } else if (this.service === 'openai') {
        response = await this.client.chat.completions.create({
          model: config.ai.openai.model,
          messages: [
            {
              role: 'system',
              content: 'You are an expert at analyzing emails and identifying introduction emails. Always respond with valid JSON only.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.3,
          response_format: { type: 'json_object' },
        });

        const result = JSON.parse(response.choices[0].message.content);
        logger.debug(`Introduction check result: ${JSON.stringify(result)}`);
        return result;
      } else if (this.service === 'claude') {
        response = await this.client.messages.create({
          model: config.ai.claude.model,
          max_tokens: 1024,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.3,
        });

        const result = JSON.parse(response.content[0].text);
        logger.debug(`Introduction check result: ${JSON.stringify(result)}`);
        return result;
      }
    } catch (error) {
      logger.error('Failed to check if email is introduction', error);
      throw error;
    }
  }

  /**
   * Extract contact information from email
   */
  async extractContactInfo(subject, body) {
    try {
      const prompt = `Extract contact information from the following introduction email. Look for the person being introduced (NOT the sender).

Email Subject: ${subject}

Email Body:
${body}

Extract the following information about the person being introduced:
- Full name
- Email address
- Phone number (if mentioned)
- A brief one-sentence description about the person

Respond with ONLY a JSON object in this exact format:
{
  "name": "Full Name",
  "email": "email@example.com",
  "phone": "phone number or empty string if not found",
  "description": "One sentence description about the person"
}`;

      let response;
      if (this.service === 'gemini') {
        const fullPrompt = `You are an expert at extracting contact information from emails. Always respond with valid JSON only. If information is not found, use empty strings.\n\n${prompt}`;
        const geminiModel = this.client.getGenerativeModel({ 
          model: config.ai.gemini.model,
          generationConfig: { temperature: 0.2 }
        });
        const result = await geminiModel.generateContent(fullPrompt);
        const text = result.response.text();
        const parsed = JSON.parse(text);
        logger.debug(`Extracted contact info: ${JSON.stringify(parsed)}`);
        return parsed;
      } else if (this.service === 'openai') {
        response = await this.client.chat.completions.create({
          model: config.ai.openai.model,
          messages: [
            {
              role: 'system',
              content: 'You are an expert at extracting contact information from emails. Always respond with valid JSON only. If information is not found, use empty strings.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.2,
          response_format: { type: 'json_object' },
        });

        const result = JSON.parse(response.choices[0].message.content);
        logger.debug(`Extracted contact info: ${JSON.stringify(result)}`);
        return result;
      } else if (this.service === 'claude') {
        response = await this.client.messages.create({
          model: config.ai.claude.model,
          max_tokens: 2048,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.2,
        });

        const result = JSON.parse(response.content[0].text);
        logger.debug(`Extracted contact info: ${JSON.stringify(result)}`);
        return result;
      }
    } catch (error) {
      logger.error('Failed to extract contact information', error);
      throw error;
    }
  }

  /**
   * Improve contact description by combining old and new information
   */
  async improveDescription(oldDescription, newEmailContext) {
    try {
      const prompt = `You have an existing description of a contact and new information from a recent introduction email. Create an improved, comprehensive one-sentence description that combines both sources of information.

Existing Description: ${oldDescription}

New Email Context:
${newEmailContext}

Create a single, comprehensive sentence that captures the most important and relevant information about this person. Focus on their role, expertise, or what they do.

Respond with ONLY a JSON object in this exact format:
{
  "improvedDescription": "The improved one-sentence description"
}`;

      let response;
      if (this.service === 'gemini') {
        const fullPrompt = `You are an expert at synthesizing information and creating concise, informative descriptions. Always respond with valid JSON only.\n\n${prompt}`;
        const geminiModel = this.client.getGenerativeModel({ 
          model: config.ai.gemini.model,
          generationConfig: { temperature: 0.4 }
        });
        const result = await geminiModel.generateContent(fullPrompt);
        const text = result.response.text();
        const parsed = JSON.parse(text);
        logger.debug(`Improved description: ${parsed.improvedDescription}`);
        return parsed.improvedDescription;
      } else if (this.service === 'openai') {
        response = await this.client.chat.completions.create({
          model: config.ai.openai.model,
          messages: [
            {
              role: 'system',
              content: 'You are an expert at synthesizing information and creating concise, informative descriptions. Always respond with valid JSON only.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.4,
          response_format: { type: 'json_object' },
        });

        const result = JSON.parse(response.choices[0].message.content);
        logger.debug(`Improved description: ${result.improvedDescription}`);
        return result.improvedDescription;
      } else if (this.service === 'claude') {
        response = await this.client.messages.create({
          model: config.ai.claude.model,
          max_tokens: 1024,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
          temperature: 0.4,
        });

        const result = JSON.parse(response.content[0].text);
        logger.debug(`Improved description: ${result.improvedDescription}`);
        return result.improvedDescription;
      }
    } catch (error) {
      logger.error('Failed to improve description', error);
      throw error;
    }
  }

  /**
   * Batch analyze multiple emails (for efficiency)
   */
  async batchAnalyzeEmails(emails) {
    const results = [];
    
    for (const email of emails) {
      try {
        const isIntro = await this.isIntroductionEmail(email.subject, email.body);
        results.push({
          messageId: email.messageId,
          isIntroduction: isIntro.isIntroduction,
          confidence: isIntro.confidence,
        });
      } catch (error) {
        logger.error(`Failed to analyze email ${email.messageId}`, error);
        results.push({
          messageId: email.messageId,
          isIntroduction: false,
          confidence: 0,
          error: error.message,
        });
      }
    }

    return results;
  }
}

module.exports = AIService;
