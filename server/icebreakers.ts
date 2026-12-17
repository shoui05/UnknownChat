import type { ChatLanguagePref } from '../shared/types';

export interface PromptCardTemplate {
  type: 'icebreaker' | 'would_you_rather' | 'truth_or_dare';
  title: string;
  options?: string[];
}

const ICEBREAKERS_BN = [
  'এই মুহূর্তে কোনো একটা গান লুপে শুনতে হলে কোনটা শুনবেন?',
  'ঢাকার কোন জায়গার চা বা স্ট্রিট ফুড আপনার সবচেয়ে প্রিয়?',
  'রাত ২টার সময় হঠাৎ ক্ষুধা লাগলে কী করেন—ম্যাগি, চা, নাকি ঘুম?',
  'এমন একটা মুভি বা সিরিজের নাম বলুন যেটা সবাইকে রিকমেন্ড করেন।',
  'আজকের দিনটা ১ থেকে ১০-এর মধ্যে কত রেট করবেন, আর কেন?',
  'যদি কাল সকালে যেকোনো দেশে ফ্লাইট নিতে পারতেন, কোথায় যেতেন?',
  'বৃষ্টি হলে আপনার প্রথম কী করতে ইচ্ছা করে—গান, চা, নাকি চুপচাপ বসে থাকা?',
  'ছোটবেলার কোন জিনিসটা এখনো খুব মিস করেন?',
];

const ICEBREAKERS_EN = [
  'What song has been stuck in your head all week?',
  'If you could teleport anywhere in Bangladesh right now for food, where are you going?',
  'Night owl or early bird—and what usually keeps you up past midnight?',
  'What is one unpopular opinion you strongly defend?',
  'If your current mood were a weather forecast, what would it be?',
  'What small thing unexpectedly made your week better?',
  'Tea/cha at a roadside tong or iced coffee at a quiet cafe?',
  'Tell me a hobby you want to pick up but keep postponing.',
];

const WOULD_YOU_RATHER_BN = [
  {
    title: 'কোনটা বেছে নেবেন? (Would You Rather)',
    options: ['সারা জীবন শুধু রাতের বেলা জাগা', 'সারা জীবন ভোর ৫টায় ওঠা'],
  },
  {
    title: 'কোনটা বেছে নেবেন? (Would You Rather)',
    options: ['টেলিপাথি (মনের কথা পড়া)', 'টাইম ট্রাভেল (শুধু অতীতে)'],
  },
  {
    title: 'কোনটা বেছে নেবেন? (Would You Rather)',
    options: ['সারাজীবন ফ্রি বিরিয়ানি', 'সারাজীবন ফ্রি চা ও কফি'],
  },
  {
    title: 'কোনটা বেছে নেবেন? (Would You Rather)',
    options: ['পাহাড়ে একটা কটেজ', 'সমুদ্রের পাশে একটা বাড়ি'],
  },
];

const WOULD_YOU_RATHER_EN = [
  {
    title: 'Would You Rather',
    options: ['Read minds for 1 hour a day', 'Become invisible for 1 hour a day'],
  },
  {
    title: 'Would You Rather',
    options: ['Live without music forever', 'Live without movies/shows forever'],
  },
  {
    title: 'Would You Rather',
    options: ['Never get stuck in Dhaka traffic again', 'Always get free flights worldwide'],
  },
  {
    title: 'Would You Rather',
    options: ['Know every language fluently', 'Play every musical instrument fluently'],
  },
];

const TRUTH_OR_DARE_PROMPTS = [
  'Truth: What is something you rarely admit to people you know in real life?',
  'Truth: What was the last thing you overthought at 2 AM?',
  'Truth: What kind of compliment do you secretly remember for years?',
  'Dare: Describe your current vibe using only 3 emojis.',
  'Dare: Share the last meme or screenshot idea you laughed at.',
  'Truth: যদি আজকের এই চ্যাটে সম্পূর্ণ সৎ হতে হয়, এখন মনটা কেমন?',
];

export function pickIcebreaker(lang: ChatLanguagePref): string {
  const pool =
    lang === 'bn'
      ? ICEBREAKERS_BN
      : lang === 'en'
        ? ICEBREAKERS_EN
        : [...ICEBREAKERS_BN, ...ICEBREAKERS_EN];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function pickPromptCard(
  kind: 'icebreaker' | 'would_you_rather' | 'truth_or_dare',
  lang: ChatLanguagePref,
): PromptCardTemplate {
  if (kind === 'would_you_rather') {
    const pool =
      lang === 'bn'
        ? WOULD_YOU_RATHER_BN
        : lang === 'en'
          ? WOULD_YOU_RATHER_EN
          : [...WOULD_YOU_RATHER_BN, ...WOULD_YOU_RATHER_EN];
    const item = pool[Math.floor(Math.random() * pool.length)];
    return {
      type: 'would_you_rather',
      title: item.title,
      options: item.options,
    };
  }

  if (kind === 'truth_or_dare') {
    const prompt = TRUTH_OR_DARE_PROMPTS[Math.floor(Math.random() * TRUTH_OR_DARE_PROMPTS.length)];
    return {
      type: 'truth_or_dare',
      title: prompt,
    };
  }

  return {
    type: 'icebreaker',
    title: pickIcebreaker(lang),
  };
}
