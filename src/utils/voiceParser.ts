import { PaymentType, TaskCategory } from '../types';
import { calculatePayout } from './format';

export interface ParsedTaskItem {
  text: string;
  category: TaskCategory;
}

export interface DetectedPayment {
  concept: string;
  grossAmount: number;
  type: PaymentType;
  rate: number;
  commission: number;
}

export interface VoiceParseResult {
  tasks: ParsedTaskItem[];
  notes: string[];
  payments: DetectedPayment[];
}

const ACTION_VERBS =
  'hacer|subir|grabar|editar|publicar|llamar|escribir|enviar|mandar|revisar|validar|cerrar|cobrar|pagar|hablar|visitar|configurar|instalar|preparar|armar|organizar|actualizar|terminar|completar|crear|definir|confirmar|firmar|buscar|contactar|agendar|cotizar|seguir|activar|sacar|pedir|comprar|ir|ver|ordenar|pasar';

function capitalizeFirst(str: string): string {
  const s = str.trim();
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function cleanLeadingFillers(raw: string): string {
  let s = raw.trim();
  // Remove leading conversational openers (can repeat up to 3 times)
  const patterns = [
    /^(hola(\s+gemini|\s+vendix)?[\s,.:!-]*)/i,
    /^(buenos\s+d[ií]as|buenas\s+tardes|buenas\s+noches)[\s,.:!-]*/i,
    /^(mira|oye|bueno|entonces|pues|listo|ok|okay|vale)[\s,.:!-]*/i,
    /^(hoy\s+)?(voy\s+a|vamos\s+a|tengo\s+que|debo|necesito|quiero|hay\s+que|me\s+toca|pienso|toca)\s+/i,
    /^(para\s+hoy|el\s+d[ií]a\s+de\s+hoy|hoy\s+har[eé]|lo\s+que\s+har[eé]\s+hoy\s+es)[\s,.:!-]*/i,
    /^(primero|segundo|tercero|luego|despu[eé]s|tambi[eé]n|adem[aás]|por\s+[uú]ltimo|finalmente|y\s+tambi[eé]n|y\s+luego|y\s+despu[eé]s|y\s+adem[aá]s)[\s,.:!-]*/i,
    /^(\d+[\)\.\-]\s*|[-•*]\s*)/,
  ];

  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const rx of patterns) {
      const next = s.replace(rx, '').trim();
      if (next !== s) {
        s = next;
        changed = true;
      }
    }
    if (!changed) break;
  }

  return s.replace(/[\s,.;:-]+$/, '').trim();
}

function inferCategory(text: string): TaskCategory {
  const lower = text.toLowerCase();
  if (
    /(tutorial|video|youtube|autoservicio|redes|editar|publicar|gu[ií]a|plantilla|automatiz|implementador|referid)/.test(
      lower
    )
  ) {
    return 'autonomo';
  }
  if (
    /(target|meta|objetivo|anexo|contrato|orden\s+de\s+servicio|pr[oó]rroga|firma|cerrar|cierre|comisi[oó]n|quickss)/.test(
      lower
    )
  ) {
    return 'meta';
  }
  if (/(visita|presencial|campo|soporte|instalar|local|en\s+sitio|ir\s+a\s+)/.test(lower)) {
    return 'manual';
  }
  return 'tarea';
}

function parseSpanishMoney(text: string): number | null {
  const lower = text.toLowerCase();

  // "1.5 millones" or "2 millones"
  const mill = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:mill[oó]n|millones)/);
  if (mill) {
    const val = Number(mill[1].replace(',', '.'));
    if (!Number.isNaN(val) && val > 0) return Math.round(val * 1_000_000);
  }

  // "350 mil" or "350k"
  const mil = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:mil\b|k\b)/);
  if (mil) {
    const val = Number(mil[1].replace(',', '.'));
    if (!Number.isNaN(val) && val > 0) return Math.round(val * 1_000);
  }

  // "$ 350.000" or "350000" or "350,000"
  const plain = lower.match(/(?:\$\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{5,8})\b/);
  if (plain) {
    const digits = Number(plain[1].replace(/[.,]/g, ''));
    if (!Number.isNaN(digits) && digits >= 1000) return digits;
  }

  return null;
}

function detectPaymentFromSegment(
  segment: string,
  planRate = 10,
  implRate = 25
): DetectedPayment | null {
  const lower = segment.toLowerCase();
  if (!/(pag[oó]|transfiri[oó]|consign[oó]|abon[oó]|cancel[oó]|cobr[eé]|factur[oó])/.test(lower)) {
    return null;
  }
  const amount = parseSpanishMoney(segment);
  if (!amount) return null;

  let type: PaymentType = 'plan_nuevo';
  if (/implementaci[oó]n/.test(lower)) {
    type = /incluida/.test(lower) ? 'incluida_en_plan' : 'implementacion_aparte';
  } else if (/renovaci[oó]n|renov[oó]/.test(lower)) {
    type = 'renovacion';
  }

  // Extract a clean concept/client name before the verb if possible
  const beforeVerb = segment.split(/\b(?:pag[oó]|transfiri[oó]|consign[oó]|abon[oó]|cancel[oó]|cobr[eé]|factur[oó])\b/i)[0]?.trim();
  let concept = cleanLeadingFillers(beforeVerb || '');
  concept = concept.replace(/^(que|el\s+cliente|la\s+tienda|el\s+comercio|de|a)\s+/i, '').trim();
  if (!concept || concept.length < 2) {
    concept = 'Pago registrado por voz';
  } else {
    concept = capitalizeFirst(concept);
  }

  const calc = calculatePayout(amount, false, type, planRate, implRate);
  return {
    concept,
    grossAmount: amount,
    type,
    rate: calc.rate,
    commission: calc.commission,
  };
}

export function parseVoiceInput(
  transcript: string,
  planRate = 10,
  implRate = 25
): VoiceParseResult {
  const clean = transcript.replace(/\s+/g, ' ').trim();
  if (!clean) return { tasks: [], notes: [], payments: [] };

  // Split by explicit sentence separators, line breaks, and Spanish task sequence connectors
  const normalized = clean
    .replace(/\r?\n/g, ' | ')
    .replace(/[;•]+/g, ' | ')
    .replace(/\.(?=\s|$)/g, ' | ')
    .replace(
      /\s+(?:y\s+tambi[eé]n|y\s+luego|y\s+despu[eé]s|y\s+adem[aá]s|por\s+[uú]ltimo|finalmente)\s+/gi,
      ' | '
    )
    .replace(
      new RegExp(
        `\\s*,?\\s+(?:tambi[eé]n|luego|despu[eé]s|adem[aá]s)\\s+(?=(?:voy\\s+a|tengo\\s+que|debo|necesito|hay\\s+que|anota|recuerda|${ACTION_VERBS})\\b)`,
        'gi'
      ),
      ' | '
    )
    .replace(
      new RegExp(
        `\\s*,\\s*(?=(?:y\\s+)?(?:voy\\s+a|tengo\\s+que|debo|necesito|anota|recuerda|${ACTION_VERBS})\\b)`,
        'gi'
      ),
      ' | '
    )
    .replace(
      new RegExp(
        `\\s+y\\s+(?=(?:voy\\s+a|tengo\\s+que|debo|necesito|anota|recuerda|${ACTION_VERBS})\\b)`,
        'gi'
      ),
      ' | '
    )
    .replace(
      /\s+y\s+(?=[^|,.;]{1,35}\b(?:pag[oó]|transfiri[oó]|consign[oó]|abon[oó]|cancel[oó]|cobr[eé]|factur[oó])\b)/gi,
      ' | '
    );

  const rawSegments = normalized
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  const tasks: ParsedTaskItem[] = [];
  const notes: string[] = [];
  const payments: DetectedPayment[] = [];
  const seen = new Set<string>();

  for (const seg of rawSegments) {
    // Check if it's a payment mention
    const payment = detectPaymentFromSegment(seg, planRate, implRate);
    if (payment) {
      payments.push(payment);
    }

    // Check if it's explicitly a note ("anota que...", "recuerda que...", "nota:...")
    const noteMatch = seg.match(/^(?:anota(?:r)?\s+que|recuerda\s+que|nota\s*:?)\s+(.+)/i);
    if (noteMatch && noteMatch[1].trim().length > 2) {
      notes.push(capitalizeFirst(noteMatch[1]));
      continue;
    }

    const cleaned = cleanLeadingFillers(seg);
    if (cleaned.length < 3) continue;

    // If this segment was purely a payment report ("Licores Kai Kai pagó 400 mil"), don't duplicate as a noisy task unless it also has another action
    if (payment && /^(?:[\w\s.'/-]{1,35})\s+(?:pag[oó]|transfiri[oó]|consign[oó]|abon[oó])/i.test(cleaned)) {
      continue;
    }

    const formatted = capitalizeFirst(cleaned);
    const key = formatted.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    tasks.push({
      text: formatted,
      category: inferCategory(formatted),
    });
  }

  return { tasks, notes, payments };
}
