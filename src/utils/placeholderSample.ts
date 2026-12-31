const NON_SAMPLE_EXACT = new Set([
  '0',
  '0.0',
  '0.00',
  '000000',
  'search...',
]);

const NON_SAMPLE_PREFIX_RE =
  /^(?:search|enter\b|select\b|choose\b|pick\b|type to\b|min\s+\d|repeat\b|confirm\b|optional\b|leave blank\b|auto-?calculated\b|upload\b|paste\b|all\b|from\s+date\b|to\s+date\b|notes about\b|verified\s+specs)/i;

const GENERIC_NON_SAMPLE_PHRASE_RE =
  /^\s*(?:10-digit mobile|min\s*\d+\s*chars?|\.\.\.|•+)\s*$/i;

function normalizeCandidate(raw: string, inputType?: string): string | null {
  let s = raw.trim().replace(/^['"`]+|['"`]+$/g, '').trim();
  if (!s) return null;

  if (inputType === 'number') {
    const numMatch = s.match(/-?\d+(?:\.\d+)?/);
    if (!numMatch) return null;
    s = numMatch[0];
  } else if (s.includes('(') && s.includes(')') && /\([A-Za-z\s]+\)$/.test(s)) {
    // Strip trailing explanatory tag like "33 (Tractor)" if not full title
    const stripped = s.replace(/\s*\([^)]+\)\s*$/, '').trim();
    if (stripped) s = stripped;
  }

  if (!s || NON_SAMPLE_EXACT.has(s.toLowerCase()) || GENERIC_NON_SAMPLE_PHRASE_RE.test(s)) {
    return null;
  }
  return s;
}

/**
 * Extracts concrete tryable sample value(s) from an explicit sampleValue prop
 * or from an example placeholder such as `"e.g. AB12CD3456 or Express 12674"`.
 * Instructional placeholders (`Search...`, `Enter password`, `Optional...`) return `[]`.
 */
export function extractSampleCandidates(
  placeholder?: string,
  explicitSample?: string | string[],
  inputType?: string
): string[] {
  if (inputType === 'password' || inputType === 'hidden' || inputType === 'file') {
    return [];
  }

  if (explicitSample !== undefined) {
    const rawList = Array.isArray(explicitSample) ? explicitSample : [explicitSample];
    return rawList
      .map((item) => normalizeCandidate(String(item ?? ''), inputType))
      .filter((item): item is string => Boolean(item));
  }

  const raw = (placeholder || '').trim();
  if (!raw || raw.includes('•') || raw.includes('***')) return [];

  // Handle patterns like "Type simple (e.g. Fuel 2500 TRK-104 UPI)..."
  const parenExample = raw.match(/\(\s*(?:e\.g\.?|ex:)\s*([^)]+)\)/i);
  let source = parenExample ? parenExample[1].trim() : raw;

  const hasExplicitEg = /^(?:e\.g\.?|ex:)\b/i.test(source) || Boolean(parenExample);
  if (hasExplicitEg) {
    source = source.replace(/^(?:e\.g\.?|ex:)\s*/i, '').trim();
  } else {
    if (NON_SAMPLE_PREFIX_RE.test(source) || NON_SAMPLE_EXACT.has(source.toLowerCase())) {
      return [];
    }
    if (source.endsWith('...') && !source.includes('/')) {
      return [];
    }
    // Only auto-infer bare non-"e.g." placeholders when they clearly show concrete examples
    const looksConcrete =
      source.includes(' / ') ||
      source.includes(' · ') ||
      /\s+or\s+/i.test(source) ||
      source.includes('@') ||
      /^\d[\d\s.-]{3,}$/.test(source);
    if (!looksConcrete) return [];
  }

  source = source.replace(/\.\.\.$/, '').trim();
  if (!source) return [];

  // Split multi-example strings on " · ", " or ", or comma lists; keep " / " splits only when surrounded by spaces
  let parts: string[] = [source];
  if (source.includes(' · ')) {
    parts = source.split(/\s*·\s*/);
  } else if (/\s+or\s+/i.test(source)) {
    parts = source.split(/\s+or\s+/i);
  } else if (source.includes(', ') && !/^[^,]+,\s*[A-Z][a-z]+$/.test(source)) {
    parts = source.split(/\s*,\s*/);
  } else if (source.includes(' / ') && !source.includes('(')) {
    parts = source.split(/\s+\/\s+/);
  }

  const unique: string[] = [];
  for (const part of parts) {
    const cleaned = normalizeCandidate(part, inputType);
    if (cleaned && !unique.includes(cleaned)) {
      unique.push(cleaned);
    }
  }
  return unique;
}

/**
 * Sets value on an HTMLInputElement or HTMLTextAreaElement in a React-compatible way
 * so controlled React state updates immediately and fires onChange cleanly.
 */
export function applySampleValueToElement(
  el: HTMLInputElement | HTMLTextAreaElement | null,
  value: string
): void {
  if (!el) return;
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus();
}
