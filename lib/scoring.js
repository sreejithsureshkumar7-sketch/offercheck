'use strict';

// OfferCheck risk scoring — transparent, explainable, fair.
// It scores SIGNALS in a message, never a company. No "scam" verdicts.

const { translate, normalizeLang } = require('../public/i18n');

// Signal points/flags only. All user-visible text (title/why/verify) comes
// from the shared English/Tamil dictionary in public/i18n.js.
const SIGNALS = {
  fee_before_joining: { points: 30 },
  personal_payment: { points: 20 },
  mandatory_selected: { points: 15 },
  urgency_pressure: { points: 12 },
  guaranteed_high_stipend: { points: 12 },
  unofficial_contact: { points: 12 },
  no_official_presence: { points: 10 },
  vague_role: { points: 8 },
  college_name_claim: { points: 8 },
  sensitive_details_asked: { points: 30, critical: true },
  install_app_asked: { points: 25, critical: true },
  // Positive (risk-reducing) signals
  official_domain: { points: -10, positive: true },
  college_confirmed: { points: -15, positive: true },
  no_fee_stated: { points: -5, positive: true },
};

const BASE_CHECKLIST_KEYS = [
  'checklist.base1', 'checklist.base2', 'checklist.base3',
  'checklist.base4', 'checklist.base5',
];

const has = (text, patterns) => patterns.some((p) => p.test(text));

function detectFromText(rawText) {
  const text = ' ' + String(rawText || '').toLowerCase() + ' ';
  const found = new Set();

  const noFee = has(text, [/no (registration |training |hidden )?fee/, /fee (illa|kedayadhu|kidayaadhu)/, /free internship/, /no charges/, /zero fee/, /கட்டணம் இல்லை/, /கட்டணம் எதுவும் இல்லை/, /இலவசப் பயிற்சி/]);
  if (noFee) found.add('no_fee_stated');

  const feeMention = has(text, [
    /(registration|training|certificate|kit|security|processing|admission|enrol+ment|slot[- ]?booking) (fee|charge|cost|amount)/,
    /fee (of|is|:|rs|₹)/, /pay (rs\.?|₹|inr)? ?\d/, /payment of (rs\.?|₹)? ?\d/,
    /refundable (deposit|fee|amount)/, /deposit of (rs\.?|₹)? ?\d/, /charges? (of|rs|₹)/,
    /கட்டணம் (ரூ\.?|₹)? ?\d/, /(பதிவு|பயிற்சி|சான்றிதழ்)க?்? கட்டணம்/, /ரூ\.? ?\d+.*கட்டணம்/,
  ]);
  if (feeMention && !noFee) found.add('fee_before_joining');

  if (has(text, [/\bupi\b/, /gpay|google pay|phonepe|paytm/, /qr code/, /scan (and|&) pay/]) &&
      has(text, [/pay|payment|fee|deposit|amount|₹|rs\.? ?\d|செலுத்த|கட்டணம்/])) {
    found.add('personal_payment');
  }

  if (has(text, [/mandatory/, /compulsory/, /you (are|have been) selected/, /shortlisted/, /selected for/, /congratulations.*selected/, /கட்டாய/, /தேர்வு செய்யப்பட்ட/, /வாழ்த்துகள்.*தேர்வு/])) {
    found.add('mandatory_selected');
  }

  if (has(text, [/final day/, /last date (is )?today/, /pay (now|today|immediately|within)/, /only \d+ (seats|slots) left/, /hours left/, /urgent/, /offer expires/, /register today itself/, /இறுதி நாள்/, /கடைசி நாள்/, /இப்போதே செலுத்த/, /இன்றே செலுத்த/])) {
    found.add('urgency_pressure');
  }

  if (has(text, [/guaranteed (job|placement|stipend|income)/, /100% placement/, /stipend (of )?(rs\.?|₹) ?[3-9]\d,?\d{3}/, /earn (rs\.?|₹) ?\d{2,},?\d{3}.*(month|per month)/, /உறுதியான வேலை/, /உறுதியான வேலைவாய்ப்பு/])) {
    found.add('guaranteed_high_stipend');
  }

  if (has(text, [/@(gmail|yahoo|outlook|hotmail)\.com/, /whatsapp (only|me|us|number)/, /telegram/, /wa\.me\//, /whatsapp மட்டும்/, /whatsapp மட்டுமே/])) {
    found.add('unofficial_contact');
  }

  if (has(text, [/through (your|the) college/, /college (has )?(selected|shortlisted|approved)/, /\bmsme\b/, /\bmca\b.*approved/, /aicte approved/, /government approved/, /iit [a-z]+ (approved|certified|associated)/, /கல்லூரி வழியாக/, /அரசு அங்கீகரித்த/, /கல்லூரி.*தேர்வு செய்த/])) {
    found.add('college_name_claim');
  }

  if (has(text, [/\botp\b/, /share your password/, /\baadhaar\b/, /\bpan card\b/, /bank (account|details)/, /account number.*ifsc/, /cvv/, /ஆதார்/, /கடவுச்சொல்லைப் பகிர/, /வங்கி விவரங்கள்/])) {
    found.add('sensitive_details_asked');
  }

  if (has(text, [/download (the )?apk/, /install (the|this) app/, /anydesk/, /teamviewer/, /remote access/, /\.apk\b/, /apk.*நிறுவ/, /செயலியை நிறுவ/, /anydesk நிறுவ/])) {
    found.add('install_app_asked');
  }

  return found;
}

const ANSWER_MAP = {
  feeAsked: 'fee_before_joining',
  personalPayment: 'personal_payment',
  mandatoryOrSelected: 'mandatory_selected',
  urgency: 'urgency_pressure',
  guaranteedOrHighStipend: 'guaranteed_high_stipend',
  unofficialContact: 'unofficial_contact',
  noOfficialPresence: 'no_official_presence',
  vagueRole: 'vague_role',
  collegeNameClaim: 'college_name_claim',
  sensitiveDetailsAsked: 'sensitive_details_asked',
  installAppAsked: 'install_app_asked',
  officialDomain: 'official_domain',
  collegeConfirmed: 'college_confirmed',
  noFeeStated: 'no_fee_stated',
};

function levelFor(score, hasCritical) {
  let id;
  if (score >= 65) id = 'very_high';
  else if (score >= 40) id = 'high';
  else if (score >= 20) id = 'verify';
  else id = 'fewer';
  if (hasCritical && (id === 'fewer' || id === 'verify')) id = 'high';
  return id;
}

function scoreOffer({ message = '', answers = {}, lang = 'en' } = {}) {
  const language = normalizeLang(lang) || 'en';
  const t = (key) => translate(language, key);
  const found = detectFromText(message);
  for (const [key, signalId] of Object.entries(ANSWER_MAP)) {
    if (answers && answers[key] === true) found.add(signalId);
  }
  // "No fee" stated + fee also detected/answered = fee wins, drop the positive.
  if (found.has('fee_before_joining')) found.delete('no_fee_stated');

  const signals = [...found].map((id) => ({
    id,
    points: SIGNALS[id].points,
    title: t('signal.' + id + '.title'),
    why: t('signal.' + id + '.why'),
    verify: t('signal.' + id + '.verify'),
    critical: !!SIGNALS[id].critical,
    positive: !!SIGNALS[id].positive,
  }));
  signals.sort((a, b) => b.points - a.points);

  const rawScore = signals.reduce((sum, s) => sum + s.points, 0);
  const score = Math.max(0, Math.min(100, rawScore));
  const hasCritical = signals.some((s) => s.critical);
  const level = levelFor(score, hasCritical);

  const checklist = [];
  for (const s of signals) {
    if (!s.positive && s.verify && !checklist.includes(s.verify)) checklist.push(s.verify);
  }
  for (const key of BASE_CHECKLIST_KEYS) {
    const item = t(key);
    if (!checklist.includes(item)) checklist.push(item);
  }

  return {
    score,
    level,
    levelLabel: t('level.' + level + '.label'),
    lang: language,
    hasCritical,
    signals,
    checklist,
    disclaimer: t('disclaimer'),
  };
}

module.exports = { scoreOffer, detectFromText, SIGNALS, ANSWER_MAP };
