'use strict';

// OfferCheck risk scoring — transparent, explainable, fair.
// It scores SIGNALS in a message, never a company. No "scam" verdicts.

const SIGNALS = {
  fee_before_joining: {
    points: 30,
    title: 'Fee asked before joining',
    why: 'Genuine internships normally do not charge registration, training, certificate, kit or deposit fees before you join. A paid course can charge, but it must be honestly called a course.',
    verify: 'Ask in writing: "Is this an internship or a paid course? What is the total fee, and what exactly does it cover?" Do not pay until your college placement cell confirms.',
  },
  personal_payment: {
    points: 20,
    title: 'Payment to a personal account / UPI / QR',
    why: 'Money sent to a personal UPI ID or QR code is very hard to recover and leaves no company receipt.',
    verify: 'Ask for payment only to an official company account with a GST invoice/receipt in the company name. If they refuse, do not pay.',
  },
  mandatory_selected: {
    points: 15,
    title: '"Mandatory" / "selected" without applying or interview',
    why: 'Being "selected" for something you never applied to, or calling an outside offer "mandatory", is a common pressure trick.',
    verify: 'Confirm with your HOD / placement cell directly (in person or official college email) whether the college really made this mandatory.',
  },
  urgency_pressure: {
    points: 12,
    title: 'Final-day / pay-now urgency pressure',
    why: '"Final day", "pay within hours" pressure stops you from checking. Genuine offers survive one day of verification.',
    verify: 'Take one day. Verify first, decide next day. If the offer dies because you checked, it was not safe.',
  },
  guaranteed_high_stipend: {
    points: 12,
    title: 'Guaranteed job / unusually high stipend promise',
    why: 'Guaranteed placement or a very high stipend for a fresher internship, with no interview, is often bait.',
    verify: 'Ask for the stipend and job terms in an official offer letter from the company domain, and check the same role on the company website (type the address yourself).',
  },
  unofficial_contact: {
    points: 12,
    title: 'Only WhatsApp / Telegram / free email contact',
    why: 'A real company can email from its own domain. Gmail/Yahoo-only or WhatsApp-only contact is easy to fake.',
    verify: 'Ask them to email you from the official company domain. Then call the number shown on the official website — not the number in the message.',
  },
  no_official_presence: {
    points: 10,
    title: 'No verifiable official website / address',
    why: 'If you cannot find the company, its address and this role on an official website, you cannot verify anything else.',
    verify: 'Search the company name + "official website" yourself. Check the role is listed there and the address is real.',
  },
  vague_role: {
    points: 8,
    title: 'Vague role, work or duration details',
    why: 'Real internships say what work you will do, for how long, and who will guide you.',
    verify: 'Ask for role, duration, work type (online/offline), mentor and certificate details in writing before paying anything.',
  },
  college_name_claim: {
    points: 8,
    title: 'College / government / institute name used in the message',
    why: 'Borrowed names (your college, MSME, MCA, AICTE, an IIT) make a message look official. PIB Fact Check flagged a fake "MSME & MCA approved internship" form in July 2026.',
    verify: 'Check the claim on the official source itself: your college office, AICTE National Internship Portal, or the institute website. A logo in a message is not proof.',
  },
  sensitive_details_asked: {
    points: 30,
    critical: true,
    title: 'OTP / password / bank / Aadhaar / PAN asked early',
    why: 'No genuine internship needs your OTP or password ever. Bank/Aadhaar/PAN before any official joining process is a serious danger signal.',
    verify: 'Never share OTP or password with anyone. Share documents only after you verify the company and only through its official process.',
  },
  install_app_asked: {
    points: 25,
    critical: true,
    title: 'Asked to install an APK / remote-access app',
    why: 'Installing an unknown APK or remote-access app (AnyDesk, TeamViewer etc.) can give strangers control of your phone and bank apps.',
    verify: 'Do not install. Genuine companies use official app stores and never need remote access to your phone.',
  },
  // Positive (risk-reducing) signals
  official_domain: {
    points: -10,
    positive: true,
    title: 'Email from official company domain',
    why: 'The sender domain matches the real company website. This reduces risk, but still verify the role.',
    verify: 'Open the company website yourself and confirm the domain matches exactly, letter by letter.',
  },
  college_confirmed: {
    points: -15,
    positive: true,
    title: 'College staff / placement cell confirmed it',
    why: 'Your own college confirming the offer in writing is a strong safety signal.',
    verify: 'Keep that confirmation (email/notice) saved with the offer message.',
  },
  no_fee_stated: {
    points: -5,
    positive: true,
    title: 'Clearly stated: no fee',
    why: 'The offer clearly says there is no fee. Still watch for a fee appearing later in the process.',
    verify: 'If a fee appears later ("just a small registration charge"), stop and check again before paying.',
  },
};

const BASE_CHECKLIST = [
  'Confirm with your college placement cell / HOD before paying anything.',
  'Type the company website address yourself — do not click links in the message.',
  'Check the sender email domain matches the official website exactly.',
  'Get the fee policy in writing: total amount, what it covers, refund terms.',
  'Never share OTP or password. No genuine company will ask.',
];

const has = (text, patterns) => patterns.some((p) => p.test(text));

function detectFromText(rawText) {
  const text = ' ' + String(rawText || '').toLowerCase() + ' ';
  const found = new Set();

  const noFee = has(text, [/no (registration |training |hidden )?fee/, /fee (illa|kedayadhu|kidayaadhu)/, /free internship/, /no charges/, /zero fee/]);
  if (noFee) found.add('no_fee_stated');

  const feeMention = has(text, [
    /(registration|training|certificate|kit|security|processing|admission|enrol+ment|slot[- ]?booking) (fee|charge|cost|amount)/,
    /fee (of|is|:|rs|₹)/, /pay (rs\.?|₹|inr)? ?\d/, /payment of (rs\.?|₹)? ?\d/,
    /refundable (deposit|fee|amount)/, /deposit of (rs\.?|₹)? ?\d/, /charges? (of|rs|₹)/,
  ]);
  if (feeMention && !noFee) found.add('fee_before_joining');

  if (has(text, [/\bupi\b/, /gpay|google pay|phonepe|paytm/, /qr code/, /scan (and|&) pay/]) &&
      has(text, [/pay|payment|fee|deposit|amount|₹|rs\.? ?\d/])) {
    found.add('personal_payment');
  }

  if (has(text, [/mandatory/, /compulsory/, /you (are|have been) selected/, /shortlisted/, /selected for/, /congratulations.*selected/])) {
    found.add('mandatory_selected');
  }

  if (has(text, [/final day/, /last date (is )?today/, /pay (now|today|immediately|within)/, /only \d+ (seats|slots) left/, /hours left/, /urgent/, /offer expires/, /register today itself/])) {
    found.add('urgency_pressure');
  }

  if (has(text, [/guaranteed (job|placement|stipend|income)/, /100% placement/, /stipend (of )?(rs\.?|₹) ?[3-9]\d,?\d{3}/, /earn (rs\.?|₹) ?\d{2,},?\d{3}.*(month|per month)/])) {
    found.add('guaranteed_high_stipend');
  }

  if (has(text, [/@(gmail|yahoo|outlook|hotmail)\.com/, /whatsapp (only|me|us|number)/, /telegram/, /wa\.me\//])) {
    found.add('unofficial_contact');
  }

  if (has(text, [/through (your|the) college/, /college (has )?(selected|shortlisted|approved)/, /\bmsme\b/, /\bmca\b.*approved/, /aicte approved/, /government approved/, /iit [a-z]+ (approved|certified|associated)/])) {
    found.add('college_name_claim');
  }

  if (has(text, [/\botp\b/, /share your password/, /\baadhaar\b/, /\bpan card\b/, /bank (account|details)/, /account number.*ifsc/, /cvv/])) {
    found.add('sensitive_details_asked');
  }

  if (has(text, [/download (the )?apk/, /install (the|this) app/, /anydesk/, /teamviewer/, /remote access/, /\.apk\b/])) {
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
  let level;
  if (score >= 65) level = { id: 'very_high', label: 'Very high caution — do not pay yet' };
  else if (score >= 40) level = { id: 'high', label: 'High caution — verify before paying' };
  else if (score >= 20) level = { id: 'verify', label: 'Verify carefully before deciding' };
  else level = { id: 'fewer', label: 'Fewer risk signals — still verify normally' };
  if (hasCritical && (level.id === 'fewer' || level.id === 'verify')) {
    level = { id: 'high', label: 'High caution — verify before paying' };
  }
  return level;
}

function scoreOffer({ message = '', answers = {} } = {}) {
  const found = detectFromText(message);
  for (const [key, signalId] of Object.entries(ANSWER_MAP)) {
    if (answers && answers[key] === true) found.add(signalId);
  }
  // "No fee" stated + fee also detected/answered = fee wins, drop the positive.
  if (found.has('fee_before_joining')) found.delete('no_fee_stated');

  const signals = [...found].map((id) => ({ id, ...SIGNALS[id] }));
  signals.sort((a, b) => b.points - a.points);

  const rawScore = signals.reduce((sum, s) => sum + s.points, 0);
  const score = Math.max(0, Math.min(100, rawScore));
  const hasCritical = signals.some((s) => s.critical);
  const level = levelFor(score, hasCritical);

  const checklist = [];
  for (const s of signals) {
    if (!s.positive && s.verify && !checklist.includes(s.verify)) checklist.push(s.verify);
  }
  for (const item of BASE_CHECKLIST) {
    if (!checklist.includes(item)) checklist.push(item);
  }

  return {
    score,
    level: level.id,
    levelLabel: level.label,
    hasCritical,
    signals: signals.map(({ id, points, title, why, verify, critical, positive }) => ({
      id, points, title, why, verify, critical: !!critical, positive: !!positive,
    })),
    checklist,
    disclaimer:
      'This checks risk signals in the message only. It is not a verdict that any company is genuine or a scam. Verify with your college placement cell before paying.',
  };
}

module.exports = { scoreOffer, detectFromText, SIGNALS, ANSWER_MAP };
