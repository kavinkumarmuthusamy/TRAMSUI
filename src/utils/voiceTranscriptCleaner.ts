/**
 * Domain-aware speech-recognition alternative selector and Indian-English / Tanglish
 * fleet transcript cleaner for sharper voice-to-text accuracy in TRAMS.
 */

export interface SpeechAlternativeLike {
  transcript: string;
  confidence?: number;
}

const DOMAIN_HINTS = [
  'vehicle',
  'vehicles',
  'tractor',
  'lorry',
  'truck',
  'tipper',
  'harvester',
  'implement',
  'implements',
  'kalappai',
  'rotavator',
  'rotator',
  'cultivator',
  'swaraj',
  'mahindra',
  'ashok leyland',
  'john deere',
  'kubota',
  'sonalika',
  'eicher',
  'diesel',
  'petrol',
  'electric',
  'expense',
  'expenses',
  'salary',
  'bata',
  'wage',
  'payout',
  'payment',
  'balance',
  'unpaid',
  'driver',
  'client',
  'customer',
  'loader',
  'maintenance',
  'service',
  'oil change',
  'rate card',
  'hour meter',
  'odometer',
  'meter',
  'reading',
  'additional document',
  'document',
  'license',
  'hours',
  'km',
  'acre',
  'trip',
  'weather',
  'distance',
  'pincode',
  'holiday',
  'brand',
  'brands',
  'category',
  'report',
];

const PHRASE_FIXES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:we\s+call|we\s+cal|v\s+call|vi\s+cal|vehical|vehicel|vevical|vechicle|vevhicel|vevicel|vahicle|vhicle|veichle|vechical|vehcle|vehicl)\b/gi, 'vehicle'],
  [/\b(?:vehicals|vehicels|vevicals|vevicels|vechicles|vevhicels|vahicles|vhicles|veichles)\b/gi, 'vehicles'],
  [/\b(?:tracter|traktor|trctor|tracor|tactor|tracher)\b/gi, 'tractor'],
  [/\b(?:lory|laari|lorri|lori)\b/gi, 'lorry'],
  [/\b(?:implemantation|implementation|implimentation|impliment|implemnt|implmnt|impelment|imlement)\b/gi, 'implement'],
  [/\b(?:implemantations|implementations|implimentations|impliments|implemnts)\b/gi, 'implements'],
  [/\b(?:adtional|aditional|additonal|addtional|aditonal)\s+(?:acument|acuments|documant|documnt|documet|dokment|docment|document|documents)\b/gi, 'additional document'],
  [/\b(?:acument|documant|documnt|documet|dokment|docment)\b/gi, 'document'],
  [/\b(?:acuments|documants|documnts|documets|dokments|docments)\b/gi, 'documents'],
  [/\b(?:red|rait|rat)\s+(?:cart|card|kaard|kard)\b/gi, 'rate card'],
  [/\brate\s+cart\b/gi, 'rate card'],
  [/\b(?:our|ar|ower)\s+(?:meter|miter|meater|metr)\b/gi, 'hour meter'],
  [/\b(?:auto|oddo)\s*(?:meter|miter|meater|metr)\b/gi, 'odometer'],
  [/\b(?:all|oyal|oyl)\s+change\b/gi, 'oil change'],
  [/\b(?:color\s+pie|call\s+a\s+pie|kala\s+pai|kal\s+appai|kalapai|kalapi|kalappi|kalapay)\b/gi, 'kalappai'],
  [/\b(?:rota\s+vator|rotor\s+vator|rotter\s+vator|rotta\s+vator|rotavater|rotawator|rottavator)\b/gi, 'rotavator'],
  [/\b(?:rotater|rotetor)\b/gi, 'rotator'],
  [/\b(?:cultivater|caltivator|cultivetor)\b/gi, 'cultivator'],
  [/\b(?:desiel|disel|deisel|diesal|dizel)\b/gi, 'diesel'],
  [/\b(?:petrl|petorl|ptrol)\b/gi, 'petrol'],
  [/\b(?:maintance|maintnance|maintainance|maintaince|maintanence|maintenace)\b/gi, 'maintenance'],
  [/\b(?:servce|servis|servise)\b/gi, 'service'],
  [/\b(?:expence|expanse|expns|expens)\b/gi, 'expense'],
  [/\b(?:expences|expanses|expnss)\b/gi, 'expenses'],
  [/\b(?:salry|sallry|salery|salaray|salari|sallery)\b/gi, 'salary'],
  [/\b(?:paymnt|pyment|pament|paymet|payemnt)\b/gi, 'payment'],
  [/\b(?:balence|balnce|blnce|balace)\b/gi, 'balance'],
  [/\b(?:clint|cleint|clent|cliant)\b/gi, 'client'],
  [/\b(?:custmer|customr|coustmer|coustomer|costumer)\b/gi, 'customer'],
  [/\b(?:drivr|driwer|dirver|drver|drvr)\b/gi, 'driver'],
  [/\b(?:brnd|barnd|brnad)\b/gi, 'brand'],
  [/\b(?:brnds|barnds|brnads)\b/gi, 'brands'],
  [/\b(?:catgory|catagory|catagery|catacary|categry)\b/gi, 'category'],
  [/\b(?:detials|dtails|deails|detais|detils|detailes)\b/gi, 'details'],
  [/\b(?:lsit|lst|listt|liist)\b/gi, 'list'],
  [/\b(?:swarj|swraj|sawraj|swarraj|saraj|swaraz|swraaj|sawaraaj)\b/gi, 'Swaraj'],
  [/\b(?:mahidra|mahendra|mahindr|mhindra)\b/gi, 'Mahindra'],
  [/\b(?:ashok\s+leland|ashok\s+layland)\b/gi, 'Ashok Leyland'],
  [/\b(?:john\s+dear|john\s+deer|jon\s+deere)\b/gi, 'John Deere'],
  [/\b(?:sonalica|sonlika)\b/gi, 'Sonalika'],
  [/\b(?:kuboto|kubuta|kobota)\b/gi, 'Kubota'],
  [/\b(?:eichar|icher)\b/gi, 'Eicher'],
  [/\b(?:meater|miter|metar)\b/gi, 'meter'],
  [/\b(?:reding|readng|reeding)\b/gi, 'reading'],
  [/\b(?:weathr|wether|waether|wheather)\b/gi, 'weather'],
  [/\b(?:distnce|distanc|distace)\b/gi, 'distance'],
  [/\b(?:pincde|pincod|pin\s+cod)\b/gi, 'pincode'],
  [/\b(?:not\s+payed|un\s+payed)\b/gi, 'unpaid'],
];

const PLATE_JOIN_RE = /\b([A-Za-z]{2})\s+(\d{1,2})\s+([A-Za-z]{1,2})\s+(\d{3,4})\b/g;

function scoreAlternative(alt: SpeechAlternativeLike): number {
  const txt = (alt.transcript || '').trim().toLowerCase();
  if (!txt) return -1;
  const conf = typeof alt.confidence === 'number' && alt.confidence > 0 ? alt.confidence : 0.5;
  let bonus = 0;
  for (const hint of DOMAIN_HINTS) {
    if (txt.includes(hint)) {
      bonus += hint.includes(' ') ? 0.22 : 0.14;
    }
  }
  // Reward Indian registration plate patterns spoken letter-by-letter
  if (/\b[a-z]{2}\s*\d{1,2}\s*[a-z]{1,2}\s*\d{3,4}\b/i.test(txt)) {
    bonus += 0.25;
  }
  return conf + Math.min(bonus, 0.45);
}

/**
 * Picks the best candidate transcript from Web Speech API's `maxAlternatives` list,
 * boosting TRAMS fleet vocabulary and Indian plate formats over generic mishears.
 */
export function pickBestSpeechAlternative(alternatives: ArrayLike<SpeechAlternativeLike>): string {
  const count = alternatives?.length ?? 0;
  if (count === 0) return '';
  let bestText = (alternatives[0]?.transcript || '').trim();
  let bestScore = scoreAlternative(alternatives[0] || { transcript: '' });
  for (let i = 1; i < count; i += 1) {
    const candidate = alternatives[i];
    if (!candidate?.transcript) continue;
    const sc = scoreAlternative(candidate);
    if (sc > bestScore) {
      bestScore = sc;
      bestText = candidate.transcript.trim();
    }
  }
  return bestText;
}

/**
 * Repairs common Indian-English / Tanglish speech-to-text mishears and collapses
 * spaced registration plates (e.g. "TN 36 AT 4609" -> "TN36AT4609").
 */
export function cleanVoiceTranscript(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  // Skip rewriting pure numeric / phone / currency inputs
  if (/^[\d\s.,₹+\-:/]+$/.test(trimmed)) return trimmed;

  let text = trimmed;
  for (const [pattern, replacement] of PHRASE_FIXES) {
    text = text.replace(pattern, replacement);
  }
  text = text.replace(PLATE_JOIN_RE, (_, s, r, l, n) => `${String(s).toUpperCase()}${r}${String(l).toUpperCase()}${n}`);
  return text.replace(/\s+/g, ' ').trim();
}
