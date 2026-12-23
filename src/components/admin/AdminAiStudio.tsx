import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  ExternalLink,
  Film,
  Globe,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Save,
  Search,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { apiRequest } from '../../lib/api';

const ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;
const IMAGE_SIZES = ['1K', '2K', '4K'] as const;

interface AdminAiStudioProps {
  brandName: string;
  onMediaSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const AdminAiStudio: React.FC<AdminAiStudioProps> = ({
  brandName,
  onMediaSaved,
  onToast,
}) => {
  const [tab, setTab] = useState<'image' | 'video' | 'research' | 'strategy' | 'grounded' | 'fast'>('image');

  // 1. Editorial Image Generator (gemini-nano-banana-3)
  const [imgPrompt, setImgPrompt] = useState(
    'Minimalist luxury fashion editorial photograph of an ivory mulberry silk trench coat draped on travertine stone in soft sunlit Parisian limestone studio, 50mm lens, natural shadows'
  );
  const [imgSize, setImgSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [imgRatio, setImgRatio] = useState<string>('3:4');
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState('');
  const [generatedImg, setGeneratedImg] = useState<string>('');

  // 2. Lookbook Video Animator (gemini-omni-1.2-flash)
  const [vidSrcDataUrl, setVidSrcDataUrl] = useState('');
  const [vidSrcMime, setVidSrcMime] = useState('image/jpeg');
  const [vidPrompt, setVidPrompt] = useState(
    'Slow editorial fashion camera push-in with subtle breeze moving the silk fabric and soft afternoon sunbeams'
  );
  const [vidRatio, setVidRatio] = useState<'16:9' | '9:16'>('16:9');
  const [vidLoading, setVidLoading] = useState(false);
  const [vidError, setVidError] = useState('');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState('');

  // 3. Autonomous Deep Research Agent (deep-research-preview-04-2026)
  const [researchTopic, setResearchTopic] = useState(
    'Analyze 2026 quiet luxury European ready-to-wear pricing, cashmere sourcing trends, and private clienteling benchmarks'
  );
  const [researchId, setResearchId] = useState('');
  const [researchStatus, setResearchStatus] = useState('');
  const [researchThoughts, setResearchThoughts] = useState<string[]>([]);
  const [researchSearches, setResearchSearches] = useState<string[]>([]);
  const [researchReport, setResearchReport] = useState('');
  const [researchCitations, setResearchCitations] = useState<{ title?: string; url: string }[]>([]);
  const [researchError, setResearchError] = useState('');
  const pollTimerRef = useRef<number | null>(null);

  // 4. High-Thinking Executive Strategist (gemini-4-carbon)
  const [stratPrompt, setStratPrompt] = useState(
    'Based on our live store revenue, orders, and client base, design a 90-day Q4 VIP merchandising, bundling, and margin expansion plan.'
  );
  const [stratLoading, setStratLoading] = useState(false);
  const [stratError, setStratError] = useState('');
  const [stratOutput, setStratOutput] = useState('');
  const [stratThoughts, setStratThoughts] = useState<string[]>([]);
  const [showThoughts, setShowThoughts] = useState(false);

  // 5. Search & Maps Grounding (gemini-helium)
  const [groundMode, setGroundMode] = useState<'search' | 'maps'>('search');
  const [groundPrompt, setGroundPrompt] = useState('Latest Paris Fashion Week luxury outerwear color palettes and fabric innovations');
  const [groundLoading, setGroundLoading] = useState(false);
  const [groundError, setGroundError] = useState('');
  const [groundResult, setGroundResult] = useState<{ text: string; sources: { title?: string; url: string }[] } | null>(null);

  // 6. Fast Copy & CRM Writer (gemini-3.5-flash-lite)
  const [fastPrompt, setFastPrompt] = useState(
    'Write a luxury editorial product description and 3 SEO meta titles for a hand-finished double-faced camel cashmere coat.'
  );
  const [fastLoading, setFastLoading] = useState(false);
  const [fastError, setFastError] = useState('');
  const [fastOutput, setFastOutput] = useState('');

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    };
  }, []);

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    setImgLoading(true);
    setImgError('');
    try {
      const res = await apiRequest<{ dataUrl: string }>('/api/ai/generate-image', {
        method: 'POST',
        authKind: 'admin',
        body: { prompt: imgPrompt, imageSize: imgSize, aspectRatio: imgRatio },
      });
      setGeneratedImg(res.dataUrl);
    } catch (err) {
      setImgError((err as Error).message);
    } finally {
      setImgLoading(false);
    }
  };

  const saveGeneratedImageToLibrary = async () => {
    if (!generatedImg) return;
    await apiRequest('/api/admin/media', {
      method: 'POST',
      authKind: 'admin',
      body: {
        name: `AI Campaign (${imgRatio} ${imgSize})`,
        url: generatedImg,
        type: 'image',
        folder: 'AI Studio',
        altText: imgPrompt.slice(0, 120),
      },
    });
    await onMediaSaved();
    onToast('Saved generated campaign image to Media Library.');
  };

  const handleAnimateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidSrcDataUrl) return;
    setVidLoading(true);
    setVidError('');
    setGeneratedVideoUrl('');
    try {
      const res = await apiRequest<{ videoDataUrl: string }>('/api/ai/animate-video', {
        method: 'POST',
        authKind: 'admin',
        body: {
          prompt: vidPrompt,
          imageBase64: vidSrcDataUrl,
          imageMimeType: vidSrcMime,
          aspectRatio: vidRatio,
        },
      });
      setGeneratedVideoUrl(res.videoDataUrl);
    } catch (err) {
      setVidError((err as Error).message);
    } finally {
      setVidLoading(false);
    }
  };

  const pollDeepResearch = async (id: string) => {
    try {
      const res = await apiRequest<{
        status: string;
        thoughts: string[];
        searches: string[];
        citations: { title?: string; url: string }[];
        report: string;
        error?: any;
      }>(`/api/ai/deep-research/${id}`, { authKind: 'admin' });

      setResearchStatus(res.status);
      setResearchThoughts(res.thoughts || []);
      setResearchSearches(res.searches || []);
      setResearchCitations(res.citations || []);
      if (res.report) setResearchReport(res.report);

      if (res.status === 'completed' || res.status === 'failed' || res.status === 'cancelled') {
        if (res.status === 'failed') {
          setResearchError(res.error?.message || 'Deep Research failed.');
        }
        return;
      }
      pollTimerRef.current = window.setTimeout(() => pollDeepResearch(id), 4000);
    } catch (err) {
      setResearchError((err as Error).message);
    }
  };

  const startDeepResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    setResearchError('');
    setResearchReport('');
    setResearchThoughts([]);
    setResearchSearches([]);
    setResearchCitations([]);
    setResearchStatus('starting');
    try {
      const res = await apiRequest<{ interactionId: string; status: string }>('/api/ai/deep-research', {
        method: 'POST',
        authKind: 'admin',
        body: { prompt: researchTopic },
      });
      setResearchId(res.interactionId);
      setResearchStatus(res.status);
      pollTimerRef.current = window.setTimeout(() => pollDeepResearch(res.interactionId), 3000);
    } catch (err) {
      setResearchStatus('');
      setResearchError((err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-4 space-y-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#A68A5B]">
            {brandName} · Server-Side Gemini Creative & Intelligence Suite
          </p>
          <h2 className="font-display text-2xl mt-0.5">Admin AI Studio</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['image', ImageIcon, 'Editorial Image Studio'],
              ['video', Film, 'Lookbook Video Animator'],
              ['research', Search, 'Deep Market Research'],
              ['strategy', Brain, 'Executive Strategist'],
              ['grounded', Globe, 'Search & Maps Intel'],
              ['fast', Zap, 'Fast Copy & CRM'],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-2 text-xs inline-flex items-center gap-1.5 border cursor-pointer ${
                tab === id
                  ? 'bg-[#141210] text-white border-[#141210]'
                  : 'border-[#E5DFD3] text-[#57534E] hover:bg-[#F3EFE7]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: EDITORIAL IMAGE STUDIO */}
      {tab === 'image' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleGenerateImage} className="lg:col-span-5 bg-white border border-[#E5DFD3] p-5 space-y-4 text-xs">
            <h3 className="font-display text-2xl">Generate Editorial Campaign Art</h3>
            <div>
              <label className="block text-[#6B655E] mb-1">Creative Direction Prompt</label>
              <textarea
                rows={4}
                required
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5DFD3]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#6B655E] mb-1">Resolution Size</label>
                <div className="flex gap-1.5">
                  {IMAGE_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setImgSize(sz)}
                      className={`flex-1 py-1.5 border font-data cursor-pointer ${
                        imgSize === sz ? 'bg-[#141210] text-white border-[#141210]' : 'border-[#E5DFD3]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[#6B655E] mb-1">Aspect Ratio</label>
                <select
                  value={imgRatio}
                  onChange={(e) => setImgRatio(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-[#E5DFD3] font-data"
                >
                  {ASPECT_RATIOS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {imgError && <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900">{imgError}</div>}

            <button
              type="submit"
              disabled={imgLoading}
              className="w-full py-3 bg-[#141210] text-white uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {imgLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {imgLoading ? 'Generating Artwork...' : 'Generate Image'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E5DFD3] p-5 flex flex-col items-center justify-center min-h-[380px]">
            {generatedImg ? (
              <div className="w-full space-y-4">
                <img src={generatedImg} alt="AI generated editorial" className="w-full max-h-[480px] object-contain bg-[#F3EFE7]" />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={saveGeneratedImageToLibrary}
                    className="px-4 py-2 text-xs bg-[#141210] text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save to Media Library
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#6B655E]">Generated editorial photography will appear here.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LOOKBOOK VIDEO ANIMATOR */}
      {tab === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAnimateVideo} className="lg:col-span-5 bg-white border border-[#E5DFD3] p-5 space-y-4 text-xs">
            <h3 className="font-display text-2xl">Animate Photo into Lookbook Film</h3>
            <label className="block border border-dashed border-[#A68A5B] p-5 text-center cursor-pointer hover:bg-[#FBF9F5]">
              <Upload className="w-5 h-5 mx-auto mb-1.5 text-[#A68A5B]" />
              <span>{vidSrcDataUrl ? 'Replace Uploaded Lookbook Photo' : 'Upload Starting Lookbook Photo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setVidSrcMime(file.type || 'image/jpeg');
                  const r = new FileReader();
                  r.onload = () => typeof r.result === 'string' && setVidSrcDataUrl(r.result);
                  r.readAsDataURL(file);
                }}
              />
            </label>
            {vidSrcDataUrl && (
              <img src={vidSrcDataUrl} alt="Upload preview" className="w-full h-36 object-cover border border-[#E5DFD3]" />
            )}

            <div>
              <label className="block text-[#6B655E] mb-1">Camera & Motion Prompt</label>
              <textarea
                rows={3}
                value={vidPrompt}
                onChange={(e) => setVidPrompt(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5DFD3]"
              />
            </div>

            <div>
              <label className="block text-[#6B655E] mb-1">Video Aspect Ratio</label>
              <div className="flex gap-2">
                {(['16:9', '9:16'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setVidRatio(r)}
                    className={`flex-1 py-2 border font-data cursor-pointer ${
                      vidRatio === r ? 'bg-[#141210] text-white border-[#141210]' : 'border-[#E5DFD3]'
                    }`}
                  >
                    {r === '16:9' ? '16:9 Landscape' : '9:16 Portrait Reel'}
                  </button>
                ))}
              </div>
            </div>

            {vidError && <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900">{vidError}</div>}

            <button
              type="submit"
              disabled={vidLoading || !vidSrcDataUrl}
              className="w-full py-3 bg-[#141210] text-white uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
            >
              {vidLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
              {vidLoading ? 'Rendering 6s Video (1-3 min)...' : 'Animate into Video'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#E5DFD3] p-5 flex items-center justify-center min-h-[380px]">
            {generatedVideoUrl ? (
              <video src={generatedVideoUrl} controls autoPlay loop className="w-full max-h-[480px]" />
            ) : (
              <p className="text-xs text-[#6B655E]">Uploaded lookbook motion clip will render here.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DEEP MARKET RESEARCH */}
      {tab === 'research' && (
        <div className="bg-white border border-[#E5DFD3] p-5 space-y-4 text-xs">
          <form onSubmit={startDeepResearch} className="space-y-3">
            <h3 className="font-display text-2xl">Autonomous Luxury Market Deep Research</h3>
            <textarea
              rows={3}
              required
              value={researchTopic}
              onChange={(e) => setResearchTopic(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5DFD3]"
            />
            <button
              type="submit"
              disabled={researchStatus === 'starting' || researchStatus === 'in_progress'}
              className="px-5 py-2.5 bg-[#141210] text-white uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {researchStatus === 'starting' || researchStatus === 'in_progress' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              Launch Deep Research Agent
            </button>
          </form>

          {researchError && <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900">{researchError}</div>}

          {researchId && (
            <div className="p-4 bg-[#FBF9F5] border border-[#E5DFD3] space-y-2">
              <div className="font-data">
                Status: <strong className="uppercase">{researchStatus}</strong> · Task {researchId}
              </div>
              {researchSearches.length > 0 && (
                <div>
                  <div className="text-[#6B655E] uppercase text-[10px]">Queries Executed:</div>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {researchSearches.map((q, i) => (
                      <span key={i} className="px-2 py-0.5 bg-white border border-[#E5DFD3]">
                        {q}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {researchThoughts.length > 0 && (
                <div className="text-[#57534E] italic">
                  Latest reasoning: {researchThoughts[researchThoughts.length - 1]}
                </div>
              )}
            </div>
          )}

          {researchReport && (
            <div className="p-5 border border-[#E5DFD3] space-y-4">
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown>{researchReport}</ReactMarkdown>
              </div>
              {researchCitations.length > 0 && (
                <div className="pt-4 border-t border-[#E5DFD3] space-y-1">
                  <div className="uppercase tracking-wider text-[10px] text-[#6B655E]">Verified Sources</div>
                  <div className="flex flex-wrap gap-2">
                    {researchCitations.map((c, i) => (
                      <a
                        key={i}
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E5DFD3] hover:bg-[#F3EFE7]"
                      >
                        <span>{c.title || c.url}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: EXECUTIVE STRATEGIST (HIGH THINKING) */}
      {tab === 'strategy' && (
        <div className="bg-white border border-[#E5DFD3] p-5 space-y-4 text-xs">
          <h3 className="font-display text-2xl">Executive Retail & Margin Strategist</h3>
          <textarea
            rows={3}
            value={stratPrompt}
            onChange={(e) => setStratPrompt(e.target.value)}
            className="w-full px-3 py-2 border border-[#E5DFD3]"
          />
          <button
            type="button"
            disabled={stratLoading}
            onClick={async () => {
              setStratLoading(true);
              setStratError('');
              try {
                const res = await apiRequest<{ text: string; thoughts: string[] }>(
                  '/api/ai/strategy-think',
                  { method: 'POST', authKind: 'admin', body: { prompt: stratPrompt } }
                );
                setStratOutput(res.text);
                setStratThoughts(res.thoughts || []);
              } catch (err) {
                setStratError((err as Error).message);
              } finally {
                setStratLoading(false);
              }
            }}
            className="px-5 py-2.5 bg-[#141210] text-white uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {stratLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
            Run Deep Strategic Analysis
          </button>

          {stratError && <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900">{stratError}</div>}

          {stratThoughts.length > 0 && (
            <div className="p-3 bg-[#FBF9F5] border border-[#E5DFD3]">
              <button
                type="button"
                onClick={() => setShowThoughts((v) => !v)}
                className="underline font-medium cursor-pointer"
              >
                {showThoughts ? 'Hide Reasoning Steps' : `Inspect Reasoning Steps (${stratThoughts.length})`}
              </button>
              {showThoughts && (
                <div className="mt-2 space-y-1.5 text-[#57534E]">
                  {stratThoughts.map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {stratOutput && (
            <div className="p-5 border border-[#E5DFD3] prose prose-sm max-w-none">
              <ReactMarkdown>{stratOutput}</ReactMarkdown>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: SEARCH & MAPS GROUNDED INTEL */}
      {tab === 'grounded' && (
        <div className="bg-white border border-[#E5DFD3] p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-2xl">Real-Time Web & Maps Grounded Intelligence</h3>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setGroundMode('search')}
                className={`px-3 py-1.5 border inline-flex items-center gap-1 cursor-pointer ${
                  groundMode === 'search' ? 'bg-[#141210] text-white border-[#141210]' : 'border-[#E5DFD3]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> Google Search
              </button>
              <button
                type="button"
                onClick={() => setGroundMode('maps')}
                className={`px-3 py-1.5 border inline-flex items-center gap-1 cursor-pointer ${
                  groundMode === 'maps' ? 'bg-[#141210] text-white border-[#141210]' : 'border-[#E5DFD3]'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" /> Google Maps
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={groundPrompt}
              onChange={(e) => setGroundPrompt(e.target.value)}
              className="flex-1 px-3 py-2 border border-[#E5DFD3]"
            />
            <button
              type="button"
              disabled={groundLoading}
              onClick={async () => {
                setGroundLoading(true);
                setGroundError('');
                try {
                  const res = await apiRequest<{ text: string; sources: { title?: string; url: string }[] }>(
                    '/api/ai/grounded-intel',
                    {
                      method: 'POST',
                      authKind: 'admin',
                      body: {
                        mode: groundMode,
                        prompt: groundPrompt,
                        ...(groundMode === 'maps' ? { latitude: 48.8669, longitude: 2.3292 } : {}),
                      },
                    }
                  );
                  setGroundResult(res);
                } catch (err) {
                  setGroundError((err as Error).message);
                } finally {
                  setGroundLoading(false);
                }
              }}
              className="px-5 py-2 bg-[#141210] text-white uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {groundLoading ? 'Querying...' : 'Run Grounded Query'}
            </button>
          </div>
          {groundError && <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900">{groundError}</div>}
          {groundResult && (
            <div className="p-5 border border-[#E5DFD3] space-y-3">
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown>{groundResult.text}</ReactMarkdown>
              </div>
              {groundResult.sources.length > 0 && (
                <div className="pt-3 border-t border-[#E5DFD3] flex flex-wrap gap-2">
                  {groundResult.sources.map((s, i) => (
                    <a
                      key={i}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E5DFD3] hover:bg-[#F3EFE7]"
                    >
                      <span>{s.title || s.url}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: FAST COPY & CRM WRITER */}
      {tab === 'fast' && (
        <div className="bg-white border border-[#E5DFD3] p-5 space-y-4 text-xs">
          <h3 className="font-display text-2xl">Instant Copy, SEO & Clienteling Writer</h3>
          <textarea
            rows={3}
            value={fastPrompt}
            onChange={(e) => setFastPrompt(e.target.value)}
            className="w-full px-3 py-2 border border-[#E5DFD3]"
          />
          <button
            type="button"
            disabled={fastLoading}
            onClick={async () => {
              setFastLoading(true);
              setFastError('');
              try {
                const res = await apiRequest<{ text: string }>('/api/ai/fast-assist', {
                  method: 'POST',
                  authKind: 'admin',
                  body: { prompt: fastPrompt, context: `Admin editorial assistant for ${brandName}` },
                });
                setFastOutput(res.text);
              } catch (err) {
                setFastError((err as Error).message);
              } finally {
                setFastLoading(false);
              }
            }}
            className="px-5 py-2.5 bg-[#141210] text-white uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {fastLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            Generate Instantly
          </button>
          {fastError && <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900">{fastError}</div>}
          {fastOutput && (
            <div className="p-5 border border-[#E5DFD3] prose prose-sm max-w-none">
              <ReactMarkdown>{fastOutput}</ReactMarkdown>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
