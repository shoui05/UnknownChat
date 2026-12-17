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
  { id: 'vent', emoji: '🎧', en: 'Vent / Listen', bn: 'মন হালকা করা' },
  { id: 'debate', emoji: '⚡', en: 'Hot Takes', bn: 'তর্ক-বিতর্ক' },
];

export const TEXT = {
  en: {
    tagline: "Bangladesh's Next-Gen Anonymous Chat",
    heroTitle: 'Talk Freely. Stay Traceless.',
    heroSub:
      'Zero accounts, zero history stored. Match by mood, shared interests, and Bangla/English vibe—unlock friends only when the conversation clicks.',
    onlineNow: 'online',
    inChat: 'chatting',
    startChatting: 'Start Anonymous Chat',
    pickMood: 'Pick Your Vibe',
    pickLang: 'Chat Language',
    langAny: 'Both (BN + EN)',
    langBn: 'Bangla / Banglish',
    langEn: 'English',
    pickInterests: 'Interests (optional, speeds up quality matches)',
    addCustomTag: 'Add custom tag +',
    ageConfirmLabel: 'I confirm I am 18+ years old and agree to respectful community rules.',
    ageMustConfirm: 'Please confirm you are 18+ and accept the safety rules first.',
    privacyBadges: [
      { title: 'Zero Sign-up', desc: 'No email, phone, or profile needed' },
      { title: 'Traceless Memory', desc: 'Chats vanish the moment you leave' },
      { title: 'Smart Safety', desc: 'Anti-spam AI filter & Quiet Zone' },
      { title: 'Not Strangers Anymore', desc: 'Mutual friend unlock after 10 msgs' },
    ],
    searchingTitle: 'Finding your vibe match...',
    searchingSub: 'Matching shared interests & language first. Hang tight!',
    searchingQuiet: 'Notice: Your account is temporarily in the Quiet Zone queue due to recent flags.',
    tryDemoBtn: 'Try Instant Demo Stranger',
    cancelSearch: 'Cancel',
    connectedBanner: 'Connected with an anonymous stranger',
    connectedFriendBanner: 'Reconnected with your friend',
    connectedDemoBanner: 'Connected with Demo Stranger (Preview Mode)',
    sharedWithYou: 'Shared interests:',
    typing: 'Stranger is typing...',
    nextBtn: 'Next',
    nextConfirm: 'Sure? Click Next',
    newMatch: 'Find New Stranger',
    backHome: 'Home',
    reportBtn: 'Report',
    sendPlaceholder: 'Type a message in Bangla or English...',
    endedPartner: 'Stranger disconnected. The chat has been permanently erased.',
    endedYou: 'You ended the chat. All messages were wiped from server memory.',
    endedReported: 'Report submitted & chat terminated. Thank you for keeping the community safe.',
    friendProgress: 'Unlock "Add Friend"',
    friendUnlocked: 'Not Strangers Anymore!',
    friendAddBtn: 'Add Friend',
    friendPending: 'Request sent — waiting for stranger',
    friendPartnerWaiting: 'Stranger wants to be friends! Accept?',
    friendBecame: 'Friends! Find them anytime in your Friends drawer.',
    friendsTitle: 'Friends (Not Strangers)',
    friendsEmpty: 'No friends saved yet. Exchange 10+ messages in a chat to unlock mutual friend requests!',
    inviteBtn: 'Re-Invite',
    privacyShieldOn: 'Privacy Shield ON (Alt+B)',
    privacyShieldOff: 'Privacy Blur',
    icebreakerTip: 'Icebreaker',
    cardsLabel: 'Cards:',
  },
  bn: {
    tagline: 'বাংলাদেশের নেক্সট-জেন অ্যানোনিমাস চ্যাট',
    heroTitle: 'মন খুলে বলুন। পরিচয় গোপন রাখুন।',
    heroSub:
      'কোনো অ্যাকাউন্ট বা রেজিস্ট্রেশন নেই, চ্যাট সেভও হয় না। মুড, পছন্দ আর বাংলা/ইংরেজি ভাইব মিলিয়ে চ্যাট করুন—কথা জমে গেলে ফ্রেন্ড হিসেবে অ্যাড করুন।',
    onlineNow: 'অনলাইন',
    inChat: 'চ্যাটিং',
    startChatting: 'চ্যাট শুরু করুন',
    pickMood: 'আপনার মুড বেছে নিন',
    pickLang: 'চ্যাটের ভাষা',
    langAny: 'যেকোনো (বাংলা + EN)',
    langBn: 'বাংলা / বাংলিশ',
    langEn: 'English',
    pickInterests: 'পছন্দের টপিক (ভালো ম্যাচ পেতে সাহায্য করে)',
    addCustomTag: 'নিজের ট্যাগ লিখুন +',
    ageConfirmLabel: 'আমি নিশ্চিত করছি যে আমার বয়স ১৮+ এবং আমি কমিউনিটি নিয়ম মেনে চলব।',
    ageMustConfirm: 'অনুগ্রহ করে ১৮+ বয়স এবং সেফটি নিয়ম কনফার্ম করুন।',
    privacyBadges: [
      { title: 'জিরো সাইন-আপ', desc: 'ইমেইল, ফোন বা প্রোফাইল ছাড়াই চ্যাট' },
      { title: 'ট্রেসলেস প্রাইভেসি', desc: 'চ্যাট শেষ হলেই মেসেজ চিরতরে মুছে যায়' },
      { title: 'স্মার্ট সেফটি', desc: 'অটো স্প্যাম ফিল্টার ও কোয়াইট জোন' },
      { title: 'নট স্ট্রেঞ্জার্স', desc: '১০+ মেসেজে মিউচুয়াল ফ্রেন্ড আনলক' },
    ],
    searchingTitle: 'আপনার জন্য সেরা ম্যাচ খোঁজা হচ্ছে...',
    searchingSub: 'পছন্দের টপিক ও ভাষা মেলানো হচ্ছে, একটু অপেক্ষা করুন!',
    searchingQuiet: 'বিজ্ঞপ্তি: সাম্প্রতিক রিপোর্টের কারণে আপনি সাময়িকভাবে কোয়াইট জোনে আছেন।',
    tryDemoBtn: 'ডেমো স্ট্রেঞ্জারের সাথে টেস্ট করুন',
    cancelSearch: 'বাতিল করুন',
    connectedBanner: 'একজন অজানা মানুষের সাথে সংযুক্ত হয়েছেন',
    connectedFriendBanner: 'আপনার বন্ধুর সাথে আবার সংযুক্ত হয়েছেন',
    connectedDemoBanner: 'ডেমো স্ট্রেঞ্জারের সাথে সংযুক্ত (প্রিভিউ মোড)',
    sharedWithYou: 'কমন টপিক:',
    typing: 'স্ট্রেঞ্জার লিখছেন...',
    nextBtn: 'নেক্সট',
    nextConfirm: 'নিশ্চিত? আবার ক্লিক',
    newMatch: 'নতুন স্ট্রেঞ্জার খুঁজুন',
    backHome: 'হোম',
    reportBtn: 'রিপোর্ট',
    sendPlaceholder: 'বাংলা বা ইংরেজিতে মেসেজ লিখুন...',
    endedPartner: 'স্ট্রেঞ্জার চ্যাট ছেড়ে দিয়েছেন। সব মেসেজ স্থায়ীভাবে মুছে ফেলা হয়েছে।',
    endedYou: 'আপনি চ্যাট শেষ করেছেন। সার্ভার থেকে সব মেসেজ মুছে ফেলা হয়েছে।',
    endedReported: 'রিপোর্ট জমা হয়েছে এবং চ্যাট বন্ধ করা হয়েছে। কমিউনিটি নিরাপদ রাখার জন্য ধন্যবাদ।',
    friendProgress: 'ফ্রেন্ড আনলক',
    friendUnlocked: 'নট স্ট্রেঞ্জার্স এনিমোর!',
    friendAddBtn: 'ফ্রেন্ড অ্যাড',
    friendPending: 'রিকোয়েস্ট পাঠানো হয়েছে — অপেক্ষা করুন',
    friendPartnerWaiting: 'স্ট্রেঞ্জার আপনাকে ফ্রেন্ড করতে চায়! অ্যাকসেপ্ট?',
    friendBecame: 'আপনারা এখন ফ্রেন্ড! ফ্রেন্ড লিস্ট থেকে যেকোনো সময় ইনভাইট করুন।',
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
