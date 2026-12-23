import React, { useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Loader2, MapPin, Navigation, Phone, Clock, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { apiRequest } from '../../lib/api';
import type { FlagshipLocation } from '../../types/commerce';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export const FlagshipLocatorMap: React.FC<{
  locations: FlagshipLocation[];
  brandName: string;
}> = ({ locations, brandName }) => {
  const [selectedId, setSelectedId] = useState<string>(locations[0]?.id || '');
  const [conciergePrompt, setConciergePrompt] = useState('');
  const [conciergeLoading, setConciergeLoading] = useState(false);
  const [conciergeResult, setConciergeResult] = useState<{
    text: string;
    sources: { title?: string; url: string }[];
  } | null>(null);
  const [conciergeError, setConciergeError] = useState('');

  const selected = locations.find((l) => l.id === selectedId) || locations[0];

  const handleMapsConcierge = async (customQuery?: string) => {
    const query = (customQuery ?? conciergePrompt).trim();
    if (!query || !selected) return;
    setConciergeLoading(true);
    setConciergeError('');
    try {
      const data = await apiRequest<{
        text: string;
        sources: { title?: string; url: string }[];
      }>('/api/ai/grounded-intel', {
        method: 'POST',
        body: {
          mode: 'maps',
          prompt: `Near ${selected.address} (${selected.city}): ${query}`,
          latitude: selected.lat,
          longitude: selected.lng,
        },
      });
      setConciergeResult(data);
    } catch (err) {
      setConciergeError((err as Error).message);
    } finally {
      setConciergeLoading(false);
    }
  };

  if (!selected) {
    return (
      <div className="p-8 border text-center" style={{ borderColor: 'var(--mv-border)' }}>
        <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
          No flagship salon locations configured yet. Add locations in Admin Store Settings.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Salon Selector & Grounded Concierge */}
      <div
        className="lg:col-span-5 flex flex-col justify-between border p-6 gap-6"
        style={{
          borderColor: 'var(--mv-border)',
          backgroundColor: 'var(--mv-surface)',
          borderRadius: 'var(--mv-radius)',
        }}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {locations.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  setSelectedId(loc.id);
                  setConciergeResult(null);
                }}
                className="px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap"
                style={{
                  borderColor: selected.id === loc.id ? 'var(--mv-primary)' : 'var(--mv-border)',
                  backgroundColor: selected.id === loc.id ? 'var(--mv-primary)' : 'transparent',
                  color: selected.id === loc.id ? 'var(--mv-primary-fg)' : 'var(--mv-text)',
                  borderRadius: 'var(--mv-radius)',
                }}
              >
                {loc.city}
              </button>
            ))}
          </div>

          <div className="pt-2 space-y-2.5 border-t" style={{ borderColor: 'var(--mv-border)' }}>
            <h3 className="font-editorial text-2xl font-medium">{selected.name}</h3>
            <div className="space-y-1.5 text-sm" style={{ color: 'var(--mv-muted)' }}>
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--mv-accent)' }} />
                <span>{selected.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--mv-accent)' }} />
                <span>{selected.hours}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="w-4 h-4 shrink-0" style={{ color: 'var(--mv-accent)' }} />
                <span className="font-data text-xs">{selected.phone}</span>
              </p>
            </div>
            <p className="text-xs pt-1" style={{ color: 'var(--mv-muted)' }}>
              {selected.services.join(' · ')}
            </p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                selected.address
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 pt-1"
              style={{ color: 'var(--mv-text)' }}
            >
              <Navigation className="w-3.5 h-3.5" />
              Open Directions in Google Maps
            </a>
          </div>
        </div>

        {/* Maps Grounded Salon Concierge (gemini-helium with google_maps tool) */}
        <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--mv-border)' }}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--mv-accent)' }} />
              Salon Neighborhood Concierge
            </span>
            <span className="text-[11px]" style={{ color: 'var(--mv-muted)' }}>
              Google Maps Grounded
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={conciergePrompt}
              onChange={(e) => setConciergePrompt(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleMapsConcierge()}
              placeholder={`Ask about parking or cafes near ${selected.city}...`}
              className="flex-1 px-3 py-2 text-xs border bg-transparent focus:outline-none"
              style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
            />
            <button
              type="button"
              onClick={() => handleMapsConcierge()}
              disabled={conciergeLoading || !conciergePrompt.trim()}
              className="px-3.5 py-2 text-xs font-medium transition-opacity disabled:opacity-50 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--mv-primary)',
                color: 'var(--mv-primary-fg)',
                borderRadius: 'var(--mv-radius)',
              }}
            >
              {conciergeLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Ask'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {['Valet parking nearby', 'Quiet espresso bar nearby', 'Luxury hotel nearby'].map(
              (quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => {
                    setConciergePrompt(quick);
                    handleMapsConcierge(quick);
                  }}
                  className="text-[11px] underline underline-offset-2 hover:opacity-75"
                  style={{ color: 'var(--mv-muted)' }}
                >
                  {quick}
                </button>
              )
            )}
          </div>

          {conciergeError && <p className="text-xs text-red-700">{conciergeError}</p>}

          {conciergeResult && (
            <div
              className="p-3 border text-xs space-y-2 max-h-48 overflow-y-auto"
              style={{
                borderColor: 'var(--mv-border)',
                backgroundColor: 'var(--mv-bg)',
              }}
            >
              <div className="prose prose-xs max-w-none leading-relaxed">
                <ReactMarkdown>{conciergeResult.text}</ReactMarkdown>
              </div>
              {conciergeResult.sources.length > 0 && (
                <div className="pt-2 border-t flex flex-wrap gap-2" style={{ borderColor: 'var(--mv-border)' }}>
                  {conciergeResult.sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] underline"
                      style={{ color: 'var(--mv-accent)' }}
                    >
                      {src.title || 'View on Google Maps'}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Interactive Google Maps Canvas */}
      <div
        className="lg:col-span-7 min-h-[460px] h-full border relative overflow-hidden"
        style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
      >
        {MAPS_API_KEY ? (
          <APIProvider apiKey={MAPS_API_KEY} language="en" region="US">
            <GoogleMap
              style={{ width: '100%', height: '100%', minHeight: '460px' }}
              defaultCenter={{ lat: selected.lat, lng: selected.lng }}
              center={{ lat: selected.lat, lng: selected.lng }}
              defaultZoom={14}
              mapId="DEMO_MAP_ID"
              gestureHandling="cooperative"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            >
              {locations.map((loc) => (
                <AdvancedMarker
                  key={loc.id}
                  position={{ lat: loc.lat, lng: loc.lng }}
                  onClick={() => setSelectedId(loc.id)}
                  title={loc.name}
                >
                  <Pin
                    background={selected.id === loc.id ? '#141210' : '#A68A5B'}
                    borderColor="#FBF9F5"
                    glyphColor="#FBF9F5"
                  />
                </AdvancedMarker>
              ))}
              <InfoWindow
                position={{ lat: selected.lat, lng: selected.lng }}
                pixelOffset={[0, -34]}
                headerContent={
                  <span className="font-semibold text-xs text-stone-900">{brandName}</span>
                }
              >
                <div className="text-xs text-stone-700 max-w-[210px] space-y-1">
                  <p className="font-medium text-stone-900">{selected.name}</p>
                  <p>{selected.address}</p>
                  <p className="text-stone-500">{selected.hours}</p>
                </div>
              </InfoWindow>
            </GoogleMap>
          </APIProvider>
        ) : (
          <div
            className="w-full h-full min-h-[460px] flex flex-col items-center justify-center p-8 text-center"
            style={{ backgroundColor: 'var(--mv-surface)' }}
          >
            <MapPin className="w-8 h-8 mb-3" style={{ color: 'var(--mv-accent)' }} />
            <p className="font-editorial text-2xl">{selected.name}</p>
            <p className="text-sm mt-1" style={{ color: 'var(--mv-muted)' }}>
              {selected.address}
            </p>
            <p className="text-xs mt-3 max-w-md" style={{ color: 'var(--mv-muted)' }}>
              Google Maps interactive tiles require `VITE_GOOGLE_MAPS_API_KEY`. Use the Google Maps
              setup panel or open directions directly in Google Maps.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
