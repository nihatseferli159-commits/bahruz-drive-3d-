import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Dedicated v1beta client for Gemini 3.8 TTS speechConfig & speechMetadata
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ANNOUNCEMENTS: Record<
  string,
  { text: string; style: string; voiceName: 'Charon' | 'Puck' | 'Kore' | 'Fenrir' | 'Zephyr' }
> = {
  welcome: {
    text: 'Bəhruzun oyununa xoş gəlmisiniz! Sükan arxasına keçin və macəraya başlayın!',
    style:
      'Warm, confident, charismatic male voice speaking natural fluent Azerbaijani with welcoming cinematic energy',
    voiceName: 'Charon',
  },
  nitro: {
    text: 'Nitro dolduruldu! İrəli!',
    style:
      'Confident, energetic male motorsport announcer speaking natural Azerbaijani',
    voiceName: 'Charon',
  },
  fast: {
    text: 'Əla sürət! Belə davam edin!',
    style:
      'Warm, encouraging male motorsport co-driver speaking natural Azerbaijani',
    voiceName: 'Charon',
  },
  flirt: {
    text: 'Gözəl qız, tanış olmaq olar?',
    style:
      'Playful, confident, slightly cheeky young Azerbaijani man speaking natural fluent Azerbaijani with a warm smile',
    voiceName: 'Puck',
  },
  reject: {
    text: 'Cəhənnəm ol, ala!',
    style:
      'Sharp, sassy, comedic annoyed young Azerbaijani woman snapping back firmly in natural fluent Azerbaijani',
    voiceName: 'Kore',
  },
  male_confront_0: {
    text: 'Nə baxsan ə, dünbələy?',
    style:
      'Gruff, comical street-smart Azerbaijani man confronting someone playfully in natural Azerbaijani',
    voiceName: 'Fenrir',
  },
  male_confront_1: {
    text: 'Nə baxsan ə, dünbələy? Maşın görməmisən?',
    style:
      'Brash, funny, confident adult Azerbaijani guy teasing a driver in natural Azerbaijani',
    voiceName: 'Charon',
  },
  male_confront_2: {
    text: 'Ə, nə baxsan ə, dünbələy?!',
    style:
      'Dramatic, comedic grumpy adult Azerbaijani man barking a funny question in natural Azerbaijani',
    voiceName: 'Fenrir',
  },
  driver_sorry_0: {
    text: 'Üzürlü sayın.',
    style:
      'Polite, slightly flustered young Azerbaijani male driver apologizing quickly in natural Azerbaijani',
    voiceName: 'Puck',
  },
  driver_sorry_1: {
    text: 'Üzürlü sayın, qardaş.',
    style:
      'Respectful, calm young Azerbaijani male driver apologizing warmly in natural Azerbaijani',
    voiceName: 'Puck',
  },
  driver_sorry_2: {
    text: 'Üzürlü sayın, təsadüf oldu.',
    style:
      'Polite, apologetic young Azerbaijani male driver speaking quickly in natural Azerbaijani',
    voiceName: 'Puck',
  },
  male_laugh_0: {
    text: 'Hahaha! Yaxşı, sür get!',
    style:
      'Jovial adult Azerbaijani man bursting into warm hearty laughter and joking in natural Azerbaijani',
    voiceName: 'Charon',
  },
  male_laugh_1: {
    text: 'Hahaha! Qorxma ə, zarafat elədik!',
    style:
      'Cheerful adult Azerbaijani man laughing heartily and reassuring the driver in natural Azerbaijani',
    voiceName: 'Fenrir',
  },
  male_laugh_2: {
    text: 'Haha, əla maşındır, yolun açıq olsun!',
    style:
      'Friendly adult Azerbaijani man chuckling warmly and complimenting the car in natural Azerbaijani',
    voiceName: 'Charon',
  },
  police_ask: {
    text: 'Vətəndaş Bəhruz Səfərli, sənədlərinizi təqdim edin!',
    style:
      'Authoritative yet slightly comical Azerbaijani traffic police officer speaking firmly and clearly in natural fluent Azerbaijani',
    voiceName: 'Charon',
  },
  player_hand_docs: {
    text: 'Buyurun, cənab polis!',
    style:
      'Polite, respectful young Azerbaijani male driver responding cheerfully in natural fluent Azerbaijani',
    voiceName: 'Puck',
  },
  police_approve: {
    text: 'Yaxşı yol, Bəhruz müəllim!',
    style:
      'Warm, friendly, smiling Azerbaijani police officer wishing a safe journey in natural fluent Azerbaijani',
    voiceName: 'Charon',
  },
  ped_admire_0: {
    text: 'Bəh-bəh! Əla maşındır, sağlığına qismət!',
    style: 'Warm, impressed young Azerbaijani pedestrian complimenting a sleek car naturally',
    voiceName: 'Charon',
  },
  ped_admire_1: {
    text: 'Maşallah, bu BMW şəhərə rəng qatır!',
    style: 'Enthusiastic, cheerful Azerbaijani guy admiring a sports car on a Baku street',
    voiceName: 'Puck',
  },
  ped_admire_2: {
    text: 'Super görünür! Yolun açıq olsun, qardaş!',
    style: 'Friendly, bright Azerbaijani woman waving and smiling naturally',
    voiceName: 'Kore',
  },
  ped_admire_3: {
    text: 'Əsl Bakı üslubu! Rəngi də bombadır!',
    style: 'Playful, upbeat Azerbaijani woman praising a stylish car',
    voiceName: 'Zephyr',
  },
  ped_danger_0: {
    text: 'Aya ehtiyatlı ol! Az qaldı vurasan!',
    style: 'Startled, urgent Azerbaijani pedestrian shouting a warning',
    voiceName: 'Fenrir',
  },
  ped_danger_1: {
    text: 'Hara belə şütüyürsən?! Yavaş sür!',
    style: 'Shocked, indignant Azerbaijani woman yelling at a speeding car',
    voiceName: 'Kore',
  },
  ped_danger_2: {
    text: 'Dayan, qardaş! Burada piyada yolu var!',
    style: 'Alert Azerbaijani pedestrian warning a fast driver',
    voiceName: 'Charon',
  },
  ped_chat_0: {
    text: 'Bu gün Bulvarda hava lap gözəldir!',
    style: 'Relaxed, conversational Azerbaijani woman chatting at an outdoor cafe',
    voiceName: 'Zephyr',
  },
  ped_chat_1: {
    text: 'Axşam çayxanada görüşərik, qardaş!',
    style: 'Warm, casual Azerbaijani man talking with a friend',
    voiceName: 'Charon',
  },
  ped_chat_2: {
    text: 'Bax gör necə gözəl maşın keçir!',
    style: 'Pleasantly surprised Azerbaijani woman chatting with her friend',
    voiceName: 'Kore',
  },
};

const speechCache = new Map<string, Buffer>();
const pendingSynthesis = new Map<string, Promise<Buffer>>();
const diskCacheDir = path.join(os.tmpdir(), 'bahruz-drive-tts-cache');
let ttsQueue: Promise<void> = Promise.resolve();
let ttsQuotaCooldownUntil = 0;

function findSiblingCachedWav(id: string): Buffer | null {
  const match = /^(male_confront|driver_sorry|male_laugh)_\d+$/.exec(id);
  if (!match) return null;
  const prefix = match[1];
  for (const idx of [0, 1, 2]) {
    const siblingId = `${prefix}_${idx}`;
    const mem = speechCache.get(siblingId);
    if (mem) return mem;
    const diskPath = path.join(diskCacheDir, `${siblingId}.wav`);
    if (fs.existsSync(diskPath)) {
      const buf = fs.readFileSync(diskPath);
      if (buf.length > 44) {
        speechCache.set(siblingId, buf);
        return buf;
      }
    }
  }
  return null;
}

async function synthesizeAzerbaijaniSpeech(id: string): Promise<Buffer> {
  const cached = speechCache.get(id);
  if (cached) return cached;

  const diskPath = path.join(diskCacheDir, `${id}.wav`);
  if (fs.existsSync(diskPath)) {
    const fileBuf = fs.readFileSync(diskPath);
    if (fileBuf.length > 44) {
      speechCache.set(id, fileBuf);
      return fileBuf;
    }
  }

  const inflight = pendingSynthesis.get(id);
  if (inflight) return inflight;

  const entry = ANNOUNCEMENTS[id];
  if (!entry) {
    throw new Error(`Unknown announcement id: ${id}`);
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  if (Date.now() < ttsQuotaCooldownUntil) {
    const sibling = findSiblingCachedWav(id);
    if (sibling) return sibling;
    throw new Error('RESOURCE_EXHAUSTED_COOLDOWN');
  }

  const task = (async () => {
    // Serialize upstream TTS calls to avoid concurrency/RPM bursts
    let releaseQueue!: () => void;
    const prevQueue = ttsQueue;
    ttsQueue = new Promise<void>((resolve) => {
      releaseQueue = resolve;
    });
    await prevQueue;

    try {
      if (Date.now() < ttsQuotaCooldownUntil) {
        const sibling = findSiblingCachedWav(id);
        if (sibling) return sibling;
        throw new Error('RESOURCE_EXHAUSTED_COOLDOWN');
      }

      const modelsToTry = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
      let lastError: unknown = null;

      for (const model of modelsToTry) {
        try {
          const response = await ttsAi.models.generateContent({
            model,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: entry.text,
                    speechMetadata: {
                      style: entry.style,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: entry.voiceName },
                },
              },
            },
          });

          const base64Audio =
            response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

          if (!base64Audio) {
            throw new Error('TTS response did not contain audio data.');
          }

          const wavBuffer = Buffer.from(base64Audio, 'base64');
          speechCache.set(id, wavBuffer);
          try {
            fs.mkdirSync(diskCacheDir, { recursive: true });
            fs.writeFileSync(diskPath, wavBuffer);
          } catch {
            // Non-fatal if disk cache dir cannot be written
          }
          return wavBuffer;
        } catch (err) {
          lastError = err;
        }
      }

      const rawErr =
        lastError instanceof Error ? lastError.message : 'Failed to synthesize Azerbaijani speech.';
      if (rawErr.includes('429') || rawErr.includes('RESOURCE_EXHAUSTED')) {
        ttsQuotaCooldownUntil = Date.now() + 120_000;
        const sibling = findSiblingCachedWav(id);
        if (sibling) {
          return sibling;
        }
      }

      throw lastError instanceof Error
        ? lastError
        : new Error('Failed to synthesize Azerbaijani speech.');
    } finally {
      releaseQueue();
    }
  })();

  pendingSynthesis.set(id, task);
  try {
    return await task;
  } finally {
    pendingSynthesis.delete(id);
  }
}

const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectSafeProjectFiles(rootDir: string): Array<{ relPath: string; absPath: string }> {
  const normalizedRoot = path.resolve(rootDir);
  const results: Array<{ relPath: string; absPath: string }> = [];

  const rootAllowlist = [
    'index.html',
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'capacitor.config.json',
    'server.ts',
    '.env.example',
    'metadata.json',
    'README.md',
    'ANDROID_APK_BUILD.md',
  ];

  const tryAddFile = (relPath: string) => {
    const absPath = path.resolve(normalizedRoot, relPath);
    if (!absPath.startsWith(normalizedRoot + path.sep)) return;
    if (!fs.existsSync(absPath)) return;
    const stat = fs.lstatSync(absPath);
    if (!stat.isFile() || stat.isSymbolicLink()) return;
    results.push({ relPath: relPath.replace(/\\/g, '/'), absPath });
  };

  for (const rel of rootAllowlist) {
    tryAddFile(rel);
  }

  const walkDir = (dirRel: string) => {
    const absDir = path.resolve(normalizedRoot, dirRel);
    if (!absDir.startsWith(normalizedRoot + path.sep)) return;
    if (!fs.existsSync(absDir)) return;
    const entries = fs.readdirSync(absDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
      if (
        entry.name === 'node_modules' ||
        entry.name === 'dist' ||
        entry.name === 'build' ||
        entry.name.endsWith('.keystore') ||
        entry.name.endsWith('.jks')
      ) {
        continue;
      }
      const nextRel = path.posix.join(dirRel.replace(/\\/g, '/'), entry.name);
      if (entry.isDirectory()) {
        walkDir(nextRel);
      } else if (entry.isFile()) {
        tryAddFile(nextRel);
      }
    }
  };

  walkDir('src');
  walkDir('android');
  return results;
}

function buildProjectZipArchive(rootDir: string): Buffer {
  const files = collectSafeProjectFiles(rootDir);
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const raw = fs.readFileSync(file.absPath);
    const compressed = zlib.deflateRawSync(raw, { level: 6 });
    const nameBuf = Buffer.from(`bahruz-drive-3d/${file.relPath}`, 'utf8');
    const crc = crc32(raw);

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // DEFLATE
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/audio/speech/:id', async (req, res) => {
    const id = req.params.id;
    if (!Object.prototype.hasOwnProperty.call(ANNOUNCEMENTS, id)) {
      res.status(400).json({ error: 'Invalid announcement identifier.' });
      return;
    }

    try {
      const wavBuffer = await synthesizeAzerbaijaniSpeech(id);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.status(200).send(wavBuffer);
    } catch (err) {
      const rawMessage =
        err instanceof Error ? err.message : 'Failed to synthesize Azerbaijani speech.';
      const isQuota =
        rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED');
      const status = isQuota ? 429 : 502;
      const cleanMessage = isQuota
        ? 'Voice TTS free-tier quota exceeded. Select a billing-enabled API key in Settings > Secrets to increase quota.'
        : rawMessage;
      if (isQuota) {
        console.warn(`[TTS Quota] (${id})`, cleanMessage);
      } else {
        console.error(`[TTS Error] (${id})`, cleanMessage);
      }
      res.status(status).json({ error: cleanMessage });
    }
  });

  app.get('/api/export-zip', (_req, res) => {
    try {
      const zipBuffer = buildProjectZipArchive(__dirname);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="bahruz-drive-3d.zip"');
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(zipBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to package project ZIP.';
      console.error('[ZIP Export Error]', msg);
      res.status(500).json({ error: 'Unable to package project archive.' });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BAHRUZ DRIVE 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
