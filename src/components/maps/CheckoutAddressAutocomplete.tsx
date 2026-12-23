import React, { useEffect, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export interface ParsedAddress {
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

interface InnerProps {
  value: string;
  onChange: (v: string) => void;
  onSelectAddress: (parsed: ParsedAddress) => void;
}

const PlacesAutocompleteInner: React.FC<InnerProps> = ({ value, onChange, onSelectAddress }) => {
  const placesLib = useMapsLibrary('places');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const sessionTokenRef = useRef<any>(null);
  const lastFetchedKeyRef = useRef<string>('');

  useEffect(() => {
    if (!placesLib) return;
    if (!sessionTokenRef.current && (placesLib as any).AutocompleteSessionToken) {
      sessionTokenRef.current = new (placesLib as any).AutocompleteSessionToken();
    }
  }, [placesLib]);

  useEffect(() => {
    const trimmed = value.trim();
    if (!placesLib || trimmed.length < 3) {
      setSuggestions([]);
      return;
    }
    if (trimmed === lastFetchedKeyRef.current) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const AutocompleteSuggestion = (placesLib as any).AutocompleteSuggestion;
        if (!AutocompleteSuggestion?.fetchAutocompleteSuggestions) return;
        const { suggestions: rows } =
          await AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current,
          });
        if (!cancelled) {
          lastFetchedKeyRef.current = trimmed;
          setSuggestions(Array.isArray(rows) ? rows.slice(0, 5) : []);
          setOpen(true);
        }
      } catch (err) {
        const msg = String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) {
          lastFetchedKeyRef.current = trimmed;
          setSuggestions([]);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, placesLib]);

  const handleChoose = async (suggestion: any) => {
    setOpen(false);
    setSuggestions([]);
    try {
      const place = suggestion?.placePrediction?.toPlace?.();
      if (!place) return;
      await place.fetchFields({
        fields: ['formattedAddress', 'addressComponents'],
      });
      const comps: any[] = place.addressComponents || [];
      const findComp = (type: string) =>
        comps.find((c) => Array.isArray(c.types) && c.types.includes(type))?.longText || '';

      const streetNum = findComp('street_number');
      const route = findComp('route');
      const line1 =
        [streetNum, route].filter(Boolean).join(' ') ||
        place.formattedAddress?.split(',')[0] ||
        value;

      onSelectAddress({
        line1,
        city: findComp('locality') || findComp('postal_town') || findComp('administrative_area_level_2'),
        state: findComp('administrative_area_level_1'),
        postalCode: findComp('postal_code'),
        country: findComp('country'),
      });
      lastFetchedKeyRef.current = line1;

      if ((placesLib as any)?.AutocompleteSessionToken) {
        sessionTokenRef.current = new (placesLib as any).AutocompleteSessionToken();
      }
    } catch {
      const label = suggestion?.placePrediction?.text?.text || value;
      onChange(label);
    }
  };

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <MapPin
          className="w-4 h-4 absolute left-3 pointer-events-none"
          style={{ color: 'var(--mv-muted)' }}
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder="Start typing street address (Google Places autocomplete)..."
          className="w-full pl-9 pr-3 py-2.5 text-sm border bg-transparent focus:outline-none"
          style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
        />
      </div>
      {open && suggestions.length > 0 && (
        <div
          className="absolute left-0 right-0 top-full mt-1 z-30 border shadow-lg divide-y"
          style={{
            backgroundColor: 'var(--mv-bg)',
            borderColor: 'var(--mv-border)',
          }}
        >
          {suggestions.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleChoose(s)}
              className="w-full text-left px-3.5 py-2.5 text-xs hover:opacity-80 flex items-center gap-2"
              style={{ color: 'var(--mv-text)' }}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--mv-accent)' }} />
              <span className="truncate">
                {s.placePrediction?.text?.text || s.placePrediction?.mainText?.text || 'Address'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const CheckoutAddressAutocomplete: React.FC<InnerProps> = (props) => {
  if (!MAPS_API_KEY) {
    return (
      <input
        type="text"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder="Street address"
        className="w-full px-3 py-2.5 text-sm border bg-transparent focus:outline-none"
        style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
      />
    );
  }
  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en" region="US">
      <PlacesAutocompleteInner {...props} />
    </APIProvider>
  );
};
