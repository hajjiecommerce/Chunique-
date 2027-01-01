import { GoogleGenAI } from '@google/genai';
import { useSettingsStore } from '@/lib/settings-store';

export interface GeneratedProductDescription {
  name: string;
  shortDescription: string;
  description: string;
  categorySuggestion?: string;
}

async function imageUrlToBase64(url: string): Promise<string> {
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    throw new Error('تعذر قراءة أو تحميل الصورة للتحليل بالذكاء الاصطناعي.');
  }
}

export async function analyzeProductImageWithGemini(
  imageUrlOrData: string
): Promise<GeneratedProductDescription> {
  const apiKey = useSettingsStore.getState().geminiApiKey?.trim();
  if (!apiKey) {
    throw new Error('يرجى إدخال مفتاح Gemini API في إعدادات الذكاء الاصطناعي أولاً (من قائمة لوحة التحكم).');
  }

  const dataUrl = await imageUrlToBase64(imageUrlOrData);
  const match = dataUrl.match(/^data:(image\/[a-zA-Z+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('صيغة صورة غير صالحة للتحليل.');
  }

  const mimeType = match[1];
  const base64Data = match[2];

  const ai = new GoogleGenAI({ apiKey });

  const prompt = `
Analyze this product image carefully. Provide a JSON response (strictly valid JSON with no markdown wrapping or code blocks) with the following exact keys:
{
  "name": "Arabic product name (catchy and professional, 3-8 words)",
  "shortDescription": "Concise summary in Arabic (one line, 10-25 words)",
  "description": "Detailed description in Arabic explaining features, materials, and benefits (30-80 words)",
  "categorySuggestion": "electronics"
}
Ensure categorySuggestion is one of: electronics, apparel, home, coffee, lifestyle.
لا تضف أي نص أو رموز خارج كائن JSON.
`.trim();

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        { text: prompt },
      ],
    });

    const text = response.text ? response.text.trim() : '';
    const cleanJsonText = text
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/, '')
      .replace(/\s*```$/, '')
      .trim();

    const parsed = JSON.parse(cleanJsonText) as GeneratedProductDescription;
    return {
      name: parsed.name || 'منتج جديد',
      shortDescription: parsed.shortDescription || '',
      description: parsed.description || '',
      categorySuggestion: parsed.categorySuggestion || 'electronics',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`خطأ في تحليل الصورة عبر Gemini API: ${msg}`);
  }
}
