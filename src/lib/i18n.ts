import type { MoodId, ThemeId, UiLanguage } from '../../shared/types';

export const THEME_CONFIG: Record<
  ThemeId,
  {
    name: string;
    nameBn: string;
    bg: string;
    orbA: string;
    orbB: string;
    accentBtn: string;
    accentSoft: string;
    accentText: string;
    bubbleMe: string;
    ring: string;
  }
> = {
  midnight: {
    name: 'Midnight Dhaka',
    nameBn: 'মিডনাইট ঢাকা',
    bg: 'bg-[#07090f]',
    orbA: 'bg-emerald-500/15',
    orbB: 'bg-cyan-500/12',
    accentBtn: 'from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950',
    accentSoft: 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300',
    accentText: 'text-emerald-400',
    bubbleMe: 'from-emerald-600/90 to-teal-600/90 text-white border-emerald-400/25',
    ring: 'focus:ring-emerald-500/40',
  },
  emerald: {
    name: 'Emerald Pulse',
    nameBn: 'এমেরাল্ড পালস',
    bg: 'bg-[#040b09]',
    orbA: 'bg-green-500/18',
    orbB: 'bg-lime-500/10',
    accentBtn: 'from-green-500 to-emerald-400 hover:from-green-400 hover:to-emerald-300 text-slate-950',
    accentSoft: 'bg-green-500/12 border-green-500/30 text-green-300',
    accentText: 'text-green-400',
    bubbleMe: 'from-green-600/90 to-emerald-600/90 text-white border-green-400/25',
    ring: 'focus:ring-green-500/40',
  },
  chai: {
    name: 'Rainy Chai',
    nameBn: 'বৃষ্টি ও চা',
    bg: 'bg-[#0c0807]',
    orbA: 'bg-amber-500/15',
    orbB: 'bg-rose-500/12',
    accentBtn: 'from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950',
    accentSoft: 'bg-amber-500/12 border-amber-500/30 text-amber-300',
    accentText: 'text-amber-400',
    bubbleMe: 'from-amber-600/90 to-orange-600/90 text-white border-amber-400/25',
    ring: 'focus:ring-amber-500/40',
  },
  neon: {
    name: 'Neon Cyber',
    nameBn: 'নিয়ন সাইবার',
    bg: 'bg-[#080712]',
    orbA: 'bg-fuchsia-500/16',
    orbB: 'bg-indigo-500/16',
    accentBtn: 'from-fuchsia-500 to-violet-500 hover:from-fuchsia-400 hover:to-violet-400 text-white',
    accentSoft: 'bg-fuchsia-500/12 border-fuchsia-500/30 text-fuchsia-300',
    accentText: 'text-fuchsia-400',
    bubbleMe: 'from-fuchsia-600/90 to-violet-600/90 text-white border-fuchsia-400/25',
    ring: 'focus:ring-fuchsia-500/40',
  },
};

export const MOODS: Array<{
  id: MoodId;
  emoji: string;
  en: string;
  bn: string;
}> = [
  { id: 'chill', emoji: '☕', en: 'Chill Adda', bn: 'চিল আড্ডা' },
  { id: 'deep', emoji: '🌙', en: 'Deep Talk', bn: 'গভীর গল্প' },
  { id: 'funny', emoji: '😂', en: 'Memes & Fun', bn: 'হাসি-ঠাট্টা' },
  { id: 'vent', emoji: '🎧', en: 'Vent / Listen', bn: 'মন হালকা' },
  { id: 'debate', emoji: '⚡', en: 'Hot Takes', bn: 'তর্ক-বিতর্ক' },
];

export const TEXT = {
  en: {
    tagline: "Bangladesh's Anonymous Real-Time Chat",
    heroTitle: 'Talk Freely. Stay Traceless.',
    heroSub:
      'Instant 1-on-1 anonymous chats with zero sign-up and zero saved history. Match in Bangla or English and unlock friends only when it clicks.',
    onlineNow: 'online',
    inChat: 'chatting',
    inQueue: 'waiting',
    startChatting: 'Start Chatting',
    step2Title: 'Match Preferences',
    step2Sub: 'Choose your vibe & language before connecting.',
    findStranger: 'Find a Stranger',
    backBtn: 'Back',
    pickMood: 'Your Vibe',
    pickLang: 'Language',
    langAny: 'Both (BN + EN)',
    langBn: 'Bangla / Banglish',
    langEn: 'English',
    pickInterests: 'Interests (optional)',
    addCustomTag: 'Add custom tag...',
    ageConfirmLabel: 'I confirm I am 18+ years old and agree to the community safety rules.',
    ageMustConfirm: 'Please confirm you are 18+ to continue.',
    trustPills: ['Zero Sign-up', 'Auto-Deleted Chats', '18+ Safe & Moderated'],
    searchingTitle: 'Looking for someone online...',
    searchingSub: 'Matching shared interests & language first. Hang tight!',
    searchingQuiet: 'Your session is temporarily in the Quiet Zone queue due to recent flags.',
    editPrefs: 'Edit Preferences',
    cancelSearch: 'Cancel',
    connectedBanner: 'Anonymous Stranger',
    connectedFriendBanner: 'Reconnected Friend',
    sharedWithYou: 'Shared:',
    typing: 'Stranger is typing...',
    sentLabel: 'Sent',
    seenLabel: 'Seen',
    nextBtn: 'Next',
    nextConfirm: 'Sure?',
    newMatch: 'Find New Stranger',
    backHome: 'Home',
    reportBtn: 'Report',
    sendPlaceholder: 'Type a message...',
    endedPartner: 'Stranger left the chat. All messages were permanently erased.',
    endedYou: 'You ended the chat. All messages were erased from server memory.',
    endedReported: 'Report submitted and chat terminated. Thank you for keeping the community safe.',
    friendProgress: 'Friend Unlock',
    friendUnlocked: 'Friends!',
    friendAddBtn: 'Add Friend',
    friendPending: 'Requested',
    friendPartnerWaiting: 'Accept Friend?',
    friendBecame: 'You are now friends! Find them anytime in your Friends drawer.',
    friendsTitle: 'Friends (Not Strangers)',
    friendsEmpty: 'No friends saved yet. Exchange 10+ messages in a chat to unlock mutual friend requests!',
    inviteBtn: 'Re-Invite',
    privacyShieldOn: 'Privacy Shield ON (Alt+B)',
    privacyShieldOff: 'Privacy Blur',
    icebreakerTip: 'Icebreaker',
    cardsLabel: 'Cards:',
  },
  bn: {
    tagline: 'বাংলাদেশের অ্যানোনিমাস রিয়েল-টাইম চ্যাট',
    heroTitle: 'মন খুলে বলুন। পরিচয় গোপন রাখুন।',
    heroSub:
      'কোনো অ্যাকাউন্ট ছাড়াই তাৎক্ষণিক ১-অন-১ অ্যানোনিমাস চ্যাট। বাংলা বা ইংরেজিতে কথা বলুন, চ্যাট শেষ হলেই সব মুছে যাবে।',
    onlineNow: 'অনলাইন',
    inChat: 'চ্যাটিং',
    inQueue: 'অপেক্ষমাণ',
    startChatting: 'চ্যাট শুরু করুন',
    step2Title: 'ম্যাচ সেটআপ',
    step2Sub: 'সংযুক্ত হওয়ার আগে ভাষা ও মুড বেছে নিন।',
    findStranger: 'স্ট্রেঞ্জার খুঁজুন',
    backBtn: 'পিছনে',
    pickMood: 'আপনার মুড',
    pickLang: 'ভাষা',
    langAny: 'উভয় (বাংলা + EN)',
    langBn: 'বাংলা / বাংলিশ',
    langEn: 'English',
    pickInterests: 'পছন্দের টপিক (ঐচ্ছিক)',
    addCustomTag: 'নিজের ট্যাগ লিখুন...',
    ageConfirmLabel: 'আমি নিশ্চিত করছি আমার বয়স ১৮+ এবং আমি কমিউনিটি নিয়ম মেনে চলব।',
    ageMustConfirm: 'এগিয়ে যেতে অনুগ্রহ করে ১৮+ বয়স কনফার্ম করুন।',
    trustPills: ['জিরো সাইন-আপ', 'চ্যাট অটো-ডিলিট', '১৮+ সেফটি ও মডারেশন'],
    searchingTitle: 'অনলাইনে স্ট্রেঞ্জার খোঁজা হচ্ছে...',
    searchingSub: 'পছন্দের টপিক ও ভাষা মিলিয়ে ম্যাচ করা হচ্ছে, একটু অপেক্ষা করুন।',
    searchingQuiet: 'সাম্প্রতিক রিপোর্টের কারণে আপনি সাময়িকভাবে কোয়াইট জোনে আছেন।',
    editPrefs: 'পছন্দ বদলান',
    cancelSearch: 'বাতিল করুন',
    connectedBanner: 'অ্যানোনিমাস স্ট্রেঞ্জার',
    connectedFriendBanner: 'আপনার ফ্রেন্ড',
    sharedWithYou: 'কমন:',
    typing: 'স্ট্রেঞ্জার লিখছেন...',
    sentLabel: 'পাঠানো হয়েছে',
    seenLabel: 'দেখেছেন',
    nextBtn: 'নেক্সট',
    nextConfirm: 'নিশ্চিত?',
    newMatch: 'নতুন স্ট্রেঞ্জার খুঁজুন',
    backHome: 'হোম',
    reportBtn: 'রিপোর্ট',
    sendPlaceholder: 'মেসেজ লিখুন...',
    endedPartner: 'স্ট্রেঞ্জার চ্যাট ছেড়ে দিয়েছেন। সব মেসেজ স্থায়ীভাবে মুছে ফেলা হয়েছে।',
    endedYou: 'আপনি চ্যাট শেষ করেছেন। সার্ভার থেকে সব মেসেজ মুছে ফেলা হয়েছে।',
    endedReported: 'রিপোর্ট জমা হয়েছে এবং চ্যাট বন্ধ করা হয়েছে।',
    friendProgress: 'ফ্রেন্ড আনলক',
    friendUnlocked: 'ফ্রেন্ডস!',
    friendAddBtn: 'ফ্রেন্ড অ্যাড',
    friendPending: 'রিকোয়েস্ট পাঠানো হয়েছে',
    friendPartnerWaiting: 'অ্যাকসেপ্ট করবেন?',
    friendBecame: 'আপনারা এখন ফ্রেন্ড! ফ্রেন্ড লিস্ট থেকে যেকোনো সময় ইনভাইট করতে পারবেন।',
    friendsTitle: 'ফ্রেন্ড লিস্ট',
    friendsEmpty: 'এখনো কোনো ফ্রেন্ড নেই। চ্যাটে ১০+ মেসেজ হলে দুজনে মিলে ফ্রেন্ড হতে পারবেন!',
    inviteBtn: 'ইনভাইট',
    privacyShieldOn: 'প্রাইভেসি শিল্ড চালু (Alt+B)',
    privacyShieldOff: 'স্ক্রিন ব্লার',
    icebreakerTip: 'আইসব্রেকার',
    cardsLabel: 'কার্ড:',
  },
} as const;

export function getCopy(lang: UiLanguage) {
  return TEXT[lang];
}
