import { GoogleGenAI } from '@google/genai';
import express, { type Request, type Response } from 'express';
import { rateLimit, requireAdmin } from './auth';
import { dbStore } from './db/store';

const router = express.Router();

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please attach an API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getMediaBetaAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please attach an API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'This AI capability requires a billing-enabled Gemini API key or has reached quota. Select a paid API key in Settings > Secrets to continue.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'Gemini API access was denied for this key. Verify your key in Settings > Secrets.',
    };
  }
  return { status: 500, message: raw || 'Gemini request failed.' };
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Cache product text embeddings keyed by productId + hash of product text
const productEmbeddingCache = new Map<string, { sig: string; values: number[] }>();

// 1. Semantic & Multimodal Product Search (gemini-embedding-2)
router.post('/embed-search', rateLimit(30, 60_000), async (req: Request, res: Response) => {
  try {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    const imageMimeType =
      typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : 'image/jpeg';

    if (!query && !imageBase64) {
      res.status(400).json({ error: 'Provide a search description or upload a reference image.' });
      return;
    }

    const ai = getAiClient();
    const products = (await dbStore.getProducts()).filter((p) => p.status === 'active');

    const queryContents: any[] = [];
    if (query) queryContents.push(query);
    if (imageBase64) {
      queryContents.push({
        inlineData: {
          data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
          mimeType: imageMimeType,
        },
      });
    }

    const queryEmbedRes = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: queryContents,
    });

    const queryVec = queryEmbedRes.embeddings?.[0]?.values;
    if (!queryVec || queryVec.length === 0) {
      res.status(500).json({ error: 'Could not compute query embedding.' });
      return;
    }

    const uncachedProducts: { id: string; sig: string; text: string }[] = [];
    for (const p of products) {
      const text = `${p.title}. ${p.category} ${p.collection}. ${p.shortDescription} ${p.description} Tags: ${p.tags.join(', ')}. Colors: ${p.variants.map((v) => v.color).join(', ')}. Price: $${p.salePrice ?? p.regularPrice}`;
      const sig = `${p.title}|${p.shortDescription}|${p.tags.join(',')}`;
      const cached = productEmbeddingCache.get(p.id);
      if (!cached || cached.sig !== sig) {
        uncachedProducts.push({ id: p.id, sig, text });
      }
    }

    for (const item of uncachedProducts) {
      const emb = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: [item.text],
      });
      const vals = emb.embeddings?.[0]?.values;
      if (vals && vals.length > 0) {
        productEmbeddingCache.set(item.id, { sig: item.sig, values: vals });
      }
    }

    const ranked = products
      .map((product) => {
        const vec = productEmbeddingCache.get(product.id)?.values;
        const score = vec ? cosineSimilarity(queryVec, vec) : 0;
        return { product, score: Number(score.toFixed(4)) };
      })
      .sort((a, b) => b.score - a.score);

    res.json({ results: ranked });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 2. Low-Latency Responses (gemini-3.5-flash-lite) for Storefront Concierge & Fast Admin Copy
router.post('/fast-assist', rateLimit(40, 60_000), async (req: Request, res: Response) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const context = typeof req.body?.context === 'string' ? req.body.context.trim() : '';
    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    const ai = getAiClient();
    const published = await dbStore.getPublishedBundle();
    const products = (await dbStore.getProducts()).filter((p) => p.status === 'active');
    const catalogSummary = products
      .map(
        (p) =>
          `- ${p.title} ($${p.salePrice ?? p.regularPrice}, ${p.category}, Sizes: ${p.variants.map((v) => v.size).join('/')})`
      )
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: context ? `Context: ${context}\n\nRequest: ${prompt}` : prompt,
      system_instruction: `You are the concise luxury boutique stylist and editorial copy assistant for ${published.storeSettings.brandName}. Respond clearly, helpfully, and briefly in refined editorial English.\n\nCurrent Catalog:\n${catalogSummary}`,
      store: false,
    });

    res.json({
      text: interaction.output_text ?? '',
      model: 'gemini-3.5-flash-lite',
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. High-Quality Image Generation with Size & Aspect Ratio Controls (gemini-nano-banana-3)
router.post(
  '/generate-image',
  requireAdmin('ai'),
  rateLimit(15, 60_000),
  async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const imageSize = ['1K', '2K', '4K'].includes(req.body?.imageSize)
        ? (req.body.imageSize as '1K' | '2K' | '4K')
        : '1K';
      const allowedRatios = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'];
      const aspectRatio = allowedRatios.includes(req.body?.aspectRatio)
        ? req.body.aspectRatio
        : '3:4';

      if (!prompt) {
        res.status(400).json({ error: 'Image prompt is required.' });
        return;
      }

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-nano-banana-3',
        input: prompt,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          image_size: imageSize,
        } as any,
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({ error: 'No image output returned by gemini-nano-banana-3.' });
        return;
      }
      const mimeType = img.mime_type || 'image/png';
      res.json({
        dataUrl: `data:${mimeType};base64,${img.data}`,
        mimeType,
        imageSize,
        aspectRatio,
        model: 'gemini-nano-banana-3',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  }
);

// 4. Animate Uploaded Image into Video (gemini-omni-1.2-flash on v1beta)
router.post(
  '/animate-video',
  requireAdmin('ai'),
  rateLimit(8, 60_000),
  async (req: Request, res: Response) => {
    try {
      const prompt =
        typeof req.body?.prompt === 'string' && req.body.prompt.trim()
          ? req.body.prompt.trim()
          : 'Subtle cinematic editorial fashion camera glide with soft natural atelier light movement';
      const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
      const imageMimeType =
        typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : 'image/jpeg';
      const aspectRatio = req.body?.aspectRatio === '9:16' ? '9:16' : '16:9';

      if (!imageBase64) {
        res.status(400).json({ error: 'Please upload a photo to animate into video.' });
        return;
      }

      const mediaBetaAi = getMediaBetaAiClient();
      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');

      const interaction = await mediaBetaAi.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: [
            { type: 'image', mime_type: imageMimeType, data: cleanBase64 },
            { type: 'text', text: prompt },
          ],
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio,
            duration: '6s',
            resolution: '720p',
          } as any,
        },
        { timeout: 300_000 }
      );

      const videoPart = interaction.output_video;
      let videoBase64 = '';
      let mimeType = videoPart?.mime_type || 'video/mp4';

      if (videoPart?.data) {
        videoBase64 = videoPart.data;
      } else if (videoPart?.uri) {
        const parsedUri = new URL(videoPart.uri);
        if (
          parsedUri.protocol !== 'https:' ||
          parsedUri.hostname !== 'generativelanguage.googleapis.com'
        ) {
          throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
        }
        const upstream = await fetch(parsedUri, {
          headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
        });
        if (!upstream.ok) {
          throw new Error(`Video download failed: HTTP ${upstream.status}`);
        }
        const buf = Buffer.from(await upstream.arrayBuffer());
        videoBase64 = buf.toString('base64');
      } else {
        throw new Error(`No video output returned (status: ${interaction.status ?? 'unknown'})`);
      }

      res.json({
        videoDataUrl: `data:${mimeType};base64,${videoBase64}`,
        aspectRatio,
        model: 'gemini-omni-1.2-flash',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  }
);

// 5. Autonomous Deep Research Agent (deep-research-preview-04-2026)
router.post(
  '/deep-research',
  requireAdmin('ai'),
  rateLimit(10, 60_000),
  async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      if (!prompt) {
        res.status(400).json({ error: 'Research topic is required.' });
        return;
      }

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        agent: 'deep-research-preview-04-2026',
        input: prompt,
        agent_config: {
          type: 'deep-research',
          thinking_summaries: 'auto',
        } as any,
        background: true,
      });

      res.json({
        interactionId: interaction.id,
        status: interaction.status || 'in_progress',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  }
);

router.get('/deep-research/:id', requireAdmin('ai'), async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '');
    if (!id) {
      res.status(400).json({ error: 'Interaction ID is required.' });
      return;
    }

    const ai = getAiClient();
    const result: any = await ai.interactions.get(id);

    const thoughts: string[] = [];
    const searches: string[] = [];
    const citations: { title?: string; url: string }[] = [];
    const seenUrls = new Set<string>();
    let fullReport = '';

    for (const step of result.steps ?? []) {
      if (step.type === 'thought') {
        const text = (step.summary ?? [])
          .filter((c: any) => c.type === 'text' && c.text)
          .map((c: any) => c.text)
          .join('');
        if (text) thoughts.push(text);
      } else if (step.type === 'google_search_call') {
        const queries = step.arguments?.queries ?? step.queries ?? [];
        if (Array.isArray(queries)) {
          queries.forEach((q: any) => {
            if (typeof q === 'string') searches.push(q);
          });
        }
      } else if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text' && block.text) {
            fullReport += block.text;
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !seenUrls.has(ann.url)) {
                seenUrls.add(ann.url);
                citations.push({ title: ann.title, url: ann.url });
              }
            }
          }
        }
      }
    }

    res.json({
      interactionId: result.id,
      status: result.status,
      error: result.error,
      thoughts,
      searches,
      citations,
      report: fullReport,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 6. High-Thinking Executive Strategist (gemini-4-carbon with thinking_level: "high", no max_output_tokens)
router.post(
  '/strategy-think',
  requireAdmin('ai'),
  rateLimit(15, 60_000),
  async (req: Request, res: Response) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      if (!prompt) {
        res.status(400).json({ error: 'Strategic question is required.' });
        return;
      }

      const ai = getAiClient();
      const [products, orders, customers, leads] = await Promise.all([
        dbStore.getProducts(),
        dbStore.getOrders(),
        dbStore.getCustomers(),
        dbStore.getLeads(),
      ]);

      const totalRevenue = orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((acc, o) => acc + o.total, 0);

      const snapshot = `Store KPIs: Revenue $${totalRevenue.toFixed(2)}, Orders ${orders.length}, Customers ${customers.length}, Active Leads ${leads.length}, Active Products ${products.length}.`;

      const interaction: any = await ai.interactions.create({
        model: 'gemini-4-carbon',
        input: `${snapshot}\n\nExecutive Question: ${prompt}`,
        system_instruction:
          'You are a luxury retail & CRM executive strategist. Provide deep, actionable merchandising, pricing, margin, and clienteling recommendations grounded in the provided store metrics.',
        generation_config: {
          thinking_level: 'high',
        },
        store: false,
      });

      const thoughts: string[] = [];
      for (const step of interaction.steps ?? []) {
        if (step.type === 'thought') {
          const t = (step.summary ?? [])
            .filter((c: any) => c.type === 'text' && c.text)
            .map((c: any) => c.text)
            .join('');
          if (t) thoughts.push(t);
        }
      }

      res.json({
        text: interaction.output_text ?? '',
        thoughts,
        model: 'gemini-4-carbon',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  }
);

// 7. Search & Maps Grounding (gemini-helium with google_search or google_maps)
router.post('/grounded-intel', rateLimit(25, 60_000), async (req: Request, res: Response) => {
  try {
    const mode = req.body?.mode === 'maps' ? 'maps' : 'search';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const latitude = typeof req.body?.latitude === 'number' ? req.body.latitude : undefined;
    const longitude = typeof req.body?.longitude === 'number' ? req.body.longitude : undefined;

    if (!prompt) {
      res.status(400).json({ error: 'Query is required.' });
      return;
    }

    const ai = getAiClient();
    const tools: any[] =
      mode === 'maps'
        ? [
            {
              type: 'google_maps',
              ...(latitude !== undefined && longitude !== undefined
                ? { latitude, longitude }
                : {}),
            },
          ]
        : [{ type: 'google_search' }];

    const interaction: any = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      tools,
      store: false,
    });

    const sources: { title?: string; url: string }[] = [];
    const seen = new Set<string>();

    for (const step of interaction.steps ?? []) {
      if (step.type === 'google_maps_result') {
        for (const r of step.result ?? []) {
          for (const place of r.places ?? []) {
            if (place.url && !seen.has(place.url)) {
              seen.add(place.url);
              sources.push({ title: place.name || 'Google Maps Place', url: place.url });
            }
          }
        }
      } else if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if ((ann.type === 'url_citation' || ann.type === 'place_citation') && ann.url) {
                if (!seen.has(ann.url)) {
                  seen.add(ann.url);
                  sources.push({ title: ann.name || ann.title || ann.url, url: ann.url });
                }
              }
            }
          }
        }
      }
    }

    res.json({
      text: interaction.output_text ?? '',
      sources,
      mode,
      model: 'gemini-helium',
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

export default router;
