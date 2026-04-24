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

      logger.info(`翻译成功: ${sourceLang} -> ${targetLang}`);
      return result;
    } catch (error) {
      logger.error(`翻译失败: ${error.message}`);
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
      throw new Error('OpenAI API Key 未配置');
    }

    const prompt = this.buildTranslationPrompt(text, targetLanguage, sourceLanguage);

    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: '你是一个专业的翻译官。请准确翻译以下文本，保持原意和语气。只返回翻译结果，不要添加任何其他内容。',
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
      throw new Error('Google Translate API Key 未配置');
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
      zh: '中文',
      en: '英语',
      ja: '日语',
      ko: '韩语',
      fr: '法语',
      de: '德语',
      es: '西班牙语',
      pt: '葡萄牙语',
      ru: '俄语',
      ar: '阿拉伯语',
    };

    const sourceLangName = languageNames[sourceLanguage] || sourceLanguage;
    const targetLangName = languageNames[targetLanguage] || targetLanguage;

    return `请将以下${sourceLangName}文本翻译成${targetLangName}：\n\n${text}`;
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
            logger.warn(`翻译产品 ${product.sku} 的 ${field} 失败: ${result.error}`);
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
        error: '没有字段需要翻译或全部翻译失败',
        sku: product.sku,
      };
    } catch (error) {
      logger.error(`翻译产品失败: ${error.message}`);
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
        { code: 'en', name: '英语', nameEn: 'English' },
        { code: 'zh', name: '中文', nameEn: 'Chinese' },
        { code: 'ja', name: '日语', nameEn: 'Japanese' },
        { code: 'ko', name: '韩语', nameEn: 'Korean' },
        { code: 'fr', name: '法语', nameEn: 'French' },
        { code: 'de', name: '德语', nameEn: 'German' },
        { code: 'es', name: '西班牙语', nameEn: 'Spanish' },
        { code: 'pt', name: '葡萄牙语', nameEn: 'Portuguese' },
        { code: 'ru', name: '俄语', nameEn: 'Russian' },
        { code: 'ar', name: '阿拉伯语', nameEn: 'Arabic' },
      ],
      provider: this.provider,
    };
  }
}

module.exports = new TranslationService();
