import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientItemPayload {
  time?: string;
  endTime?: string;
  location?: string;
  notes?: string;
}

interface ClientDayPayload {
  title?: string;
  items?: ClientItemPayload[];
}

interface SuggestRequestBody {
  tripName?: string;
  startDate?: string;
  days?: ClientDayPayload[];
  focusDayNumber?: number | null;
  preference?: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatDayDateLabel(startDate: string, dayIndex: number): string {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return '';
  const [y, m, d] = startDate.split('-').map(Number);
  const date = new Date(y, m - 1, d + dayIndex);
  if (Number.isNaN(date.getTime())) return '';
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} (週${weekdays[date.getDay()]})`;
}

function buildTripPrompt(body: SuggestRequestBody): string {
  const tripName = String(body.tripName || '未命名旅程').trim().slice(0, 120);
  const startDate = String(body.startDate || '').trim();
  const days = Array.isArray(body.days) ? body.days.slice(0, 30) : [];
  const focusDay =
    typeof body.focusDayNumber === 'number' &&
    body.focusDayNumber >= 1 &&
    body.focusDayNumber <= days.length
      ? body.focusDayNumber
      : null;
  const preference = String(body.preference || '').trim().slice(0, 300);

  const dayLines = days.map((day, idx) => {
    const dayNum = idx + 1;
    const dateLabel = formatDayDateLabel(startDate, idx);
    const title = String(day.title || '').trim() || '未設定主題';
    const items = Array.isArray(day.items) ? day.items : [];
    const header = `Day ${dayNum}${dateLabel ? ` (${dateLabel})` : ''} - 主題：${title}`;

    if (items.length === 0) {
      return `${header}\n  （目前全日空檔，尚無安排任何行程）`;
    }

    const itemLines = items.map((item, i) => {
      const start = String(item.time || '--:--').trim();
      const end = String(item.endTime || '').trim();
      const timeRange = end ? `${start} - ${end}` : start;
      const loc = String(item.location || '未命名地點').trim();
      const notes = String(item.notes || '').trim();
      return `  ${i + 1}. [${timeRange}] ${loc}${notes ? `（備註：${notes}）` : ''}`;
    });

    return `${header}\n${itemLines.join('\n')}`;
  });

  return [
    `旅程名稱：${tripName}`,
    startDate ? `出發日期：${startDate}` : '出發日期：未指定',
    `總天數：${days.length} 天`,
    focusDay ? `使用者希望優先加強：第 ${focusDay} 天 (Day ${focusDay})` : '分析範圍：全趟旅程所有天數',
    preference ? `旅伴偏好或需求：${preference}` : '',
    '',
    '=== 目前完整行程內容 ===',
    dayLines.join('\n\n'),
    '',
    '請完成以下任務（全部使用繁體中文）：',
    '1. 先在 tripSummary 簡潔整理這趟旅行的整體地區動線與節奏觀察（2 到 4 句）。',
    '2. 在 dayOverviews 為每一天（Day 1 到最後一天）整理現有行程摘要，並明確點出該天有哪些時間空檔（例如上午空檔、午餐後空檔、傍晚空檔或全日空檔）。',
    '3. 在 recommendations 針對實際空檔推薦 4 到 8 個具體、真實存在、且與當天前後景點交通順路的景點、餐廳或體驗（若該日已排滿則不要硬塞，優先補足空檔最明顯的天數；若有指定優先天數，請優先針對該天多給建議）。',
    '4. 每個推薦項目的 time 與 endTime 請使用 HH:mm 24 小時制格式（例如 "14:00" 與 "15:30"），並確保時間落在空檔區間內、不與既有行程重疊。',
    '5. notes 請具體說明推薦理由、如何從前一個／下一個行程順路前往，或實用提醒。',
  ]
    .filter(Boolean)
    .join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.post('/api/itinerary/suggest', async (req, res) => {
    try {
      const body = (req.body ?? {}) as SuggestRequestBody;
      if (!Array.isArray(body.days) || body.days.length === 0) {
        res.status(400).json({ error: '請提供至少一天的行程資料再進行分析。' });
        return;
      }

      const ai = getAiClient();
      const prompt = buildTripPrompt(body);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            '你是一位經驗豐富的專業旅遊規劃師，擅長分析多日行程的地理動線、交通時間與空檔時段，並用繁體中文給出順路、節奏舒適、可執行的真實景點與餐廳建議。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tripSummary: {
                type: Type.STRING,
                description: '對整趟旅行所有天數與動線節奏的總結整理（2-4句繁體中文）。',
              },
              dayOverviews: {
                type: Type.ARRAY,
                description: '每一天的現有行程整理與空檔診斷。',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayNumber: {
                      type: Type.INTEGER,
                      description: '第幾天（從 1 開始）。',
                    },
                    daySummary: {
                      type: Type.STRING,
                      description: '該天已排行程的簡明整理。',
                    },
                    gapWindows: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '該天偵測到的空檔時段描述列表，例如 "14:00 – 17:00 午後空檔"。',
                    },
                  },
                  required: ['dayNumber', 'daySummary', 'gapWindows'],
                },
              },
              recommendations: {
                type: Type.ARRAY,
                description: '針對各天行程空檔所推薦的具體景點或活動。',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayNumber: {
                      type: Type.INTEGER,
                      description: '建議加入的天數編號（從 1 開始）。',
                    },
                    gapLabel: {
                      type: Type.STRING,
                      description: '對應填補的空檔描述，例如 "Day 1 13:45 – 15:00 午間空檔"。',
                    },
                    time: {
                      type: Type.STRING,
                      description: '建議開始時間，格式為 HH:mm（例如 "14:00"）。',
                    },
                    endTime: {
                      type: Type.STRING,
                      description: '建議結束時間，格式為 HH:mm（例如 "15:30"）。',
                    },
                    location: {
                      type: Type.STRING,
                      description: '推薦的具體景點、餐廳或體驗名稱。',
                    },
                    notes: {
                      type: Type.STRING,
                      description: '順路交通銜接說明、推薦亮點與實用提醒。',
                    },
                  },
                  required: ['dayNumber', 'gapLabel', 'time', 'endTime', 'location', 'notes'],
                },
              },
            },
            required: ['tripSummary', 'dayOverviews', 'recommendations'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI 未回傳建議內容，請稍後再試。' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('AI suggest error:', message);

      if (message === 'MISSING_API_KEY') {
        res.status(500).json({
          error: '尚未設定 GEMINI_API_KEY，請於 Settings > Secrets 面板確認金鑰設定。',
        });
        return;
      }

      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Gemini API 金鑰無效或權限不足，請於 Settings > Secrets 面板確認設定。',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: '目前 AI 請求次數已達暫時上限，請稍候片刻再試。',
        });
        return;
      }

      res.status(500).json({
        error: '產生 AI 行程建議時發生錯誤，請稍後再試。',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
