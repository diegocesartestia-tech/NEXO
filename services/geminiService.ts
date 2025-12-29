
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { SYSTEM_INSTRUCTION } from "../constants";
import { Message } from "../types";

export class GeminiService {
  constructor() {}

  private getClient() {
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  async *sendMessageStream(history: Message[], newMessage: string, aiName: string, userName: string) {
    const ai = this.getClient();
    
    // O sistema agora instrui a IA a gerenciar o nome do usuário via contexto, 
    // mas ainda informamos o nome atual (mesmo que seja 'você')
    const personalizedInstruction = `${SYSTEM_INSTRUCTION}
Atualmente, você se identifica como "${aiName}".
O usuário é referido no contexto como "${userName}".`;

    const contents = [
      ...history.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      })),
      { role: 'user', parts: [{ text: newMessage }] }
    ];

    const result = await ai.models.generateContentStream({
      model: "gemini-3-flash-preview",
      contents: contents,
      config: {
        systemInstruction: personalizedInstruction,
        temperature: 0.8,
        topP: 0.9,
      }
    });

    for await (const chunk of result) {
      const text = chunk.text;
      if (text) yield text;
    }
  }

  async generateInsights(messages: Message[]): Promise<any[]> {
    const ai = this.getClient();
    const textContent = messages.map(m => `${m.role}: ${m.content}`).join('\n');
    
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analise esta conversa e extraia 3 pontos curtos de clareza (insights reflexivos) para a pessoa. Não dê ordens, aponte padrões observados. Use JSON.\n\n${textContent}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              description: { type: Type.STRING },
              sentiment: { type: Type.STRING, enum: ['positive', 'neutral', 'reflective'] }
            },
            required: ["topic", "description", "sentiment"]
          }
        }
      }
    });

    try {
      const text = response.text;
      return text ? JSON.parse(text) : [];
    } catch (e) {
      return [];
    }
  }
}

export const geminiService = new GeminiService();
