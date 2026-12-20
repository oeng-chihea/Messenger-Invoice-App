export interface ParsedRecipient {
  phone: string | null;
  location: string | null;
  isVet: boolean;
}

interface PhoneCandidate {
  start: number;
  end: number;
  token: string;
  digitCount: number;
}

function isPhoneDigit(char: string): boolean {
  return (char >= '0' && char <= '9') || (char >= '\u17E0' && char <= '\u17E9');
}

function normalizePhoneDigits(value: string): string {
  return value
    .split('')
    .map((char) =>
      char >= '\u17E0' && char <= '\u17E9'
        ? String((char.codePointAt(0) ?? 0) - 0x17e0)
        : char
    )
    .join('');
}

function findPhoneCandidates(data: string): PhoneCandidate[] {
  const results: PhoneCandidate[] = [];
  let i = 0;

  while (i < data.length) {
    const hasPlus = data[i] === '+' && i + 1 < data.length && isPhoneDigit(data[i + 1]);
    if (!isPhoneDigit(data[i]) && !hasPlus) {
      i += 1;
      continue;
    }

    const tokenStart = i;
    const segments: string[] = [];
    let j = hasPlus ? i + 1 : i;

    while (j < data.length) {
      const segStart = j;
      while (j < data.length && (isPhoneDigit(data[j]) || data[j] === '-' || data[j] === '/')) {
        j += 1;
      }
      const seg = data.slice(segStart, j);
      if (seg.length === 0) break;
      segments.push(seg);

      const totalDigits = segments.join('').split('').filter(isPhoneDigit).length;
      if (totalDigits >= 8) break;

      const gapStart = j;
      while (j < data.length && data[j] === ' ') j += 1;
      if (j === gapStart || j >= data.length || !isPhoneDigit(data[j]) || totalDigits < 3) {
        j = gapStart;
        break;
      }
    }

    if (segments.length === 0) {
      i += 1;
      continue;
    }

    const raw = (hasPlus ? '+' : '') + segments.join('');
    const digitCount = raw.split('').filter(isPhoneDigit).length;
    if (digitCount >= 8 && digitCount <= 10) {
      results.push({ start: tokenStart, end: j, token: raw, digitCount });
      i = j;
    } else {
      i = tokenStart + 1;
    }
  }

  return results;
}

export function parseCombinedRecipient(text: string): ParsedRecipient {
  if (!text) return { phone: null, location: null, isVet: false };

  const isVet = /vet\d|\dvet|\bvet\b/i.test(text);
  const normalized = text
    .replace(/vet(?=\d)/gi, '')
    .replace(/(\d)vet/gi, '$1')
    .replace(/\bvet\b/gi, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const candidates = findPhoneCandidates(normalized);
  if (candidates.length === 0) {
    return { phone: null, location: null, isVet };
  }

  const scored = [...candidates]
    .map((candidate) => {
      const before = normalized.slice(0, candidate.start).trim();
      const after = normalized.slice(candidate.end).trim();
      const hasTextNeighbour =
        /[a-zA-Z\u1780-\u17FF]/.test(before.slice(-6)) ||
        /^[a-zA-Z\u1780-\u17FF]/.test(after.slice(0, 6));
      return { ...candidate, hasTextNeighbour };
    })
    .sort((a, b) => {
      if (b.hasTextNeighbour !== a.hasTextNeighbour) return b.hasTextNeighbour ? 1 : -1;
      return a.start - b.start;
    });

  const best = scored[0];
  const allSorted = [...candidates].sort((a, b) => a.start - b.start);
  const parts: string[] = [];
  let pos = 0;

  for (const candidate of allSorted) {
    if (candidate.start > pos) {
      const part = normalized.slice(pos, candidate.start).replace(/[\s.,;:]+$/, '').trim();
      if (part) parts.push(part);
    }
    pos = candidate.end;
  }
  if (pos < normalized.length) {
    const part = normalized.slice(pos).replace(/^[\s.,;:]+/, '').trim();
    if (part) parts.push(part);
  }

  const seen = new Set<string>();
  const phones = [best, ...candidates]
    .map((candidate) => normalizePhoneDigits(candidate.token).replace(/[^0-9\-/+]/g, ''))
    .filter((value) => {
      if (!value || seen.has(value)) return false;
      seen.add(value);
      return true;
    })
    .join(', ');

  const cleanLocation = parts.join(' ').trim() || null;
  const finalLocation = isVet
    ? cleanLocation
      ? `VET ${cleanLocation}`
      : 'VET'
    : cleanLocation;

  return { phone: phones || null, location: finalLocation, isVet };
}
