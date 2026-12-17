import type { ChatLanguagePref } from '../shared/types';

export function generateDemoReply(userText: string, lang: ChatLanguagePref, msgCount: number): string {
  const lower = userText.toLowerCase();

  const isBanglaScript = /[\u0980-\u09FF]/.test(userText);
  const useBangla = lang === 'bn' || isBanglaScript;

  if (/^(hi|hello|hey|assalam|salam|হাই|হ্যালো|সালাম|কেমন)/i.test(lower.trim())) {
    if (useBangla) {
      return 'হেই! কেমন আছেন? আজকে দিনটা কেমন যাচ্ছে? 😊 (আমি ডেমো স্ট্রেঞ্জার—সব ফিচার টেস্ট করার জন্য!)';
    }
    return 'Hey there! কেমন চলছে সব? Glad we matched—feel free to test reactions, replies, cards, or anything here!';
  }

  if (/(kemon|কেমন|how are you|ki obostha|কি অবস্থা)/i.test(lower)) {
    return useBangla
      ? 'আলহামদুলিল্লাহ ভালো আছি! একটু রাত জাগা চলছে আর কী। আপনার কী অবস্থা?'
      : 'Doing pretty good! Just chilling with some music and late-night vibes. How about you?';
  }

  if (/(chai|tea|cha|চা|coffee|কফি|biriyani|বিরিয়ানি|food)/i.test(lower)) {
    return useBangla
      ? 'আহা, চা আর আড্ডার কথা বললেই মনটা ভালো হয়ে যায়! আপনার প্রিয় স্পট কোথায়?'
      : 'Nothing beats good cha and a chill adda tbh! Are you team roadside tong cha or iced coffee?';
  }

  if (/(cricket|ক্রিকেট|football|ফুটবল|game|gaming|anime|movie|গান|song|music)/i.test(lower)) {
    return useBangla
      ? 'বাহ, আপনার টেস্ট তো দারুণ! আমিও এগুলো খুব পছন্দ করি। সর্বশেষ কী দেখেছেন বা শুনেছেন?'
      : 'Solid taste! What is your current top recommendation in that?';
  }

  if (/(dhaka|ঢাকা|ctg|chittagong|sylhet|rajshahi|buet|du|nsu|bracu|campus)/i.test(lower)) {
    return useBangla
      ? 'দারুণ! ক্যাম্পাস বা শহরের আড্ডার ভাইবটাই আলাদা। এখন কি ফ্রি আছেন?'
      : 'Nice! Campus & city vibes hit different. Having a chill evening or pulling an all-nighter?';
  }

  const fallbacksBn = [
    'দারুণ বলেছেন! তারপর বলুন, আজকে সারাদিন কী করলেন?',
    'হা হা, একদম ঠিক! আচ্ছা, আমাদের নিচে যে "Cards / Icebreaker" বাটন আছে ওটা ট্রাই করে দেখতে পারেন!',
    'আগ্রহজনক ব্যাপার তো! আর এই মুহূর্তে কোন গান বা মুভির কথা মনে পড়ছে?',
    'বুঝলাম! কোনো মেসেজে হোভার/ট্যাপ করে রিয়্যাকশন বা রিপ্লাই দিয়েও টেস্ট করতে পারেন।',
  ];

  const fallbacksEn = [
    'Haha fair point! So tell me, what keeps you awake around this hour?',
    'Interesting take! Try dropping a "Would You Rather" card from the bar below—I will vote too!',
    'Vibes! Once we exchange a few more messages, the "Not Strangers Anymore" friend unlock lights up at the top.',
    'Wait really? Tell me more about that—also you can react or reply to any message!',
  ];

  const pool = useBangla ? fallbacksBn : fallbacksEn;
  return pool[msgCount % pool.length];
}
