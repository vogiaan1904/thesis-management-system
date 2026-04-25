import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../../shared/services/config.service';

export interface AiGenerateOptions {
  /** Optional temperature (0-1). Defaults to 0.2 for deterministic output. */
  temperature?: number;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(private readonly configService: AppConfigService) {}

  get isConfigured(): boolean {
    return !!this.configService.aiConfig.geminiApiKey;
  }

  /**
   * Call Gemini API to generate text content.
   * Returns the generated text, or null if the call fails.
   */
  async generateContent(
    prompt: string,
    options?: AiGenerateOptions,
  ): Promise<string | null> {
    const { geminiApiKey, geminiModel } = this.configService.aiConfig;

    if (!geminiApiKey) {
      this.logger.warn('Gemini API key not configured — skipping AI call');
      return null;
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: options?.temperature ?? 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(
          `Gemini API error (${response.status}): ${errorText}`,
        );
        return null;
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        this.logger.warn('Gemini API returned empty response');
        return null;
      }

      return text;
    } catch (error) {
      this.logger.error('Gemini API call failed:', error);
      return null;
    }
  }
}
