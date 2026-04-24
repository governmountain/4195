const config = require('../config');
const logger = require('../utils/logger');
const axios = require('axios');

class TranslationService {
  constructor() {
    this.provider = config.translation.provider;
    this.openaiApiKey = config.translation.openaiApiKey;
    this.googleTranslateApiKey = config.translation.googleTranslateApiKey;
    this.defaultSourceLanguage = config.translation.defaultSourceLanguage;
    this.defaultTargetLanguage = config.translation.defaultTargetLanguage;
  }

  async translate(text, targetLanguage, sourceLanguage = null) {
    const sourceLang = sourceLanguage || this.defaultSourceLanguage;
    const targetLang = targetLanguage || this.defaultTargetLanguage;

    if (sourceLang === targetLang) {
      return {
        success: true,
        originalText: text,
        translatedText: text,
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
      };
    }

    try {
      let result;
      
      switch (this.provider) {
        case 'openai':
          result = await this.translateWithOpenAI(text, targetLang, sourceLang);
          break;
        case 'google':
          result = await this.translateWithGoogle(text, targetLang, sourceLang);
          break;
        default:
          result = await this.translateWithOpenAI(text, targetLang, sourceLang);
      }

      logger.info(`Translation successful: ${sourceLang} -> ${targetLang}`);
      return result;
    } catch (error) {
      logger.error(`Translation failed: ${error.message}`);
      return {
        success: false,
        error: error.message,
        originalText: text,
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
      };
    }
  }

  async translateWithOpenAI(text, targetLanguage, sourceLanguage) {
    if (!this.openaiApiKey) {
      throw new Error('OpenAI API Key not configured');
    }

    const prompt = this.buildTranslationPrompt(text, targetLanguage, sourceLanguage);

    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a professional translator. Please translate the following text accurately, maintaining the original meaning and tone. Return only the translation without any additional content.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 2000,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.openaiApiKey}`,
        },
        timeout: 30000,
      }
    );

    const translatedText = response.data.choices[0].message.content.trim();

    return {
      success: true,
      originalText: text,
      translatedText,
      sourceLanguage,
      targetLanguage,
      provider: 'openai',
    };
  }

  async translateWithGoogle(text, targetLanguage, sourceLanguage) {
    if (!this.googleTranslateApiKey) {
      throw new Error('Google Translate API Key not configured');
    }

    const response = await axios.post(
      `https://translation.googleapis.com/language/translate/v2?key=${this.googleTranslateApiKey}`,
      {
        q: text,
        target: targetLanguage,
        source: sourceLanguage,
        format: 'text',
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }
    );

    const translatedText = response.data.data.translations[0].translatedText;

    return {
      success: true,
      originalText: text,
      translatedText,
      sourceLanguage,
      targetLanguage,
      provider: 'google',
    };
  }

  buildTranslationPrompt(text, targetLanguage, sourceLanguage) {
    const languageNames = {
      zh: 'Chinese',
      en: 'English',
      ja: 'Japanese',
      ko: 'Korean',
      fr: 'French',
      de: 'German',
      es: 'Spanish',
      pt: 'Portuguese',
      ru: 'Russian',
      ar: 'Arabic',
    };

    const sourceLangName = languageNames[sourceLanguage] || sourceLanguage;
    const targetLangName = languageNames[targetLanguage] || targetLanguage;

    return `Please translate the following ${sourceLangName} text to ${targetLangName}:\n\n${text}`;
  }

  async translateProduct(product, targetLanguage) {
    try {
      const sourceLanguage = product.language || this.defaultSourceLanguage;
      
      const fieldsToTranslate = ['name', 'description'];
      const translations = {};

      for (const field of fieldsToTranslate) {
        if (product[field]) {
          const result = await this.translate(
            product[field],
            targetLanguage,
            sourceLanguage
          );
          
          if (result.success) {
            translations[field] = result.translatedText;
          } else {
            logger.warn(`Failed to translate ${field} for product ${product.sku}: ${result.error}`);
          }
        }
      }

      if (Object.keys(translations).length > 0) {
        const existingTranslations = product.translations || {};
        existingTranslations[targetLanguage] = {
          ...translations,
          translatedAt: new Date().toISOString(),
          sourceLanguage,
        };

        return {
          success: true,
          sku: product.sku,
          translations: existingTranslations,
          targetLanguage,
        };
      }

      return {
        success: false,
        error: 'No fields to translate or all translations failed',
        sku: product.sku,
      };
    } catch (error) {
      logger.error(`Product translation failed: ${error.message}`);
      return {
        success: false,
        error: error.message,
        sku: product.sku,
      };
    }
  }

  async translateProducts(products, targetLanguage) {
    const results = [];
    
    for (const product of products) {
      const result = await this.translateProduct(product, targetLanguage);
      results.push(result);
      
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const successCount = results.filter(r => r.success).length;
    const failedCount = results.filter(r => !r.success).length;

    return {
      success: successCount > 0,
      total: results.length,
      successCount,
      failedCount,
      results,
    };
  }

  async getSupportedLanguages() {
    return {
      success: true,
      languages: [
        { code: 'en', name: 'English', nameNative: 'English' },
        { code: 'zh', name: 'Chinese', nameNative: '中文' },
        { code: 'ja', name: 'Japanese', nameNative: '日本語' },
        { code: 'ko', name: 'Korean', nameNative: '한국어' },
        { code: 'fr', name: 'French', nameNative: 'Français' },
        { code: 'de', name: 'German', nameNative: 'Deutsch' },
        { code: 'es', name: 'Spanish', nameNative: 'Español' },
        { code: 'pt', name: 'Portuguese', nameNative: 'Português' },
        { code: 'ru', name: 'Russian', nameNative: 'Русский' },
        { code: 'ar', name: 'Arabic', nameNative: 'العربية' },
      ],
      provider: this.provider,
    };
  }
}

module.exports = new TranslationService();
