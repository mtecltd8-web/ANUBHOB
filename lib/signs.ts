// Hand: [x, y, z, shape, pitch, yaw, roll]. x<0 is the signer's right side.
// shape: curl of thumb,index,middle,ring,pinky (0 open, 1 curved, 2 closed), "s" = spread.
// These are APPROXIMATE ASL poses. A Deaf signer must review them.
export type Hand = [number, number, number, string, number?, number?, number?];
export type Frame = { r: Hand; l?: Hand };
export type SignDef = { id: string; bn: string; words: string[]; frames: Frame[]; custom?: boolean };

const H = (x: number, y: number, s: string, z = .35, p = 0, w = 0, q = 0): Hand => [x, y, z, s, p, w, q];
const f = (r: Hand, l?: Hand): Frame => ({ r, l });
const S = (id: string, bn: string, words: string, ...frames: Frame[]): SignDef => ({ id, bn, words: words.split("|"), frames });
const FLAT = "00000", OPEN = "00000s", FIST = "22222", POINT = "20222", PINCH = "11111", ILY = "00220";
// flat hand lying palm-down (right / left)
const dr = (x: number, y: number, s = FLAT) => H(x, y, s, .4, 0, 1.57, -1.57);
const dl = (x: number, y: number, s = FLAT) => H(x, y, s, .4, 0, -1.57, 1.57);

export const SIGNS: SignDef[] = [
  S("yes","হ্যাঁ","হ্যাঁ|জি|yes", f(H(-.3,1.3,FIST)), f(H(-.3,1.3,FIST,.35,1))),
  S("no","না","না|no", f(H(-.3,1.35,"00022")), f(H(-.3,1.35,PINCH))),
  S("toilet","টয়লেট","টয়লেট|বাথরুম|toilet|bathroom", f(H(-.4,1.3,"12222",.35,0,0,.4)), f(H(-.25,1.3,"12222",.35,0,0,-.4))),
  S("go","যাও","যাও|যান|যাবো|go", f(H(-.25,1.3,POINT)), f(H(-.55,1.3,POINT,.45,1.3))),
  S("eat","খাওয়া","খাবেন|খাবো|খাও|খাবার|eat|food", f(H(-.25,1.35,PINCH,.45)), f(H(-.05,1.5,PINCH,.3))),
  S("drink","পান করা","পান|drink", f(H(-.08,1.4,"01111",.35,0,-1.2)), f(H(-.08,1.48,"01111",.28,-.7,-1.2))),
  S("stop","থামো","থামো|থামুন|stop", f(H(-.1,1.45,FLAT,.4,0,1.57),dl(.15,1.15)), f(H(-.05,1.18,FLAT,.4,0,1.57),dl(.15,1.15))),
  S("done","শেষ","শেষ|all done|finish|done", f(H(-.3,1.3,OPEN,.35,0,3.14),H(.3,1.3,OPEN,.35,0,3.14)), f(H(-.4,1.3,OPEN),H(.4,1.3,OPEN))),
  S("sit","বসো","বসো|বসুন|sit", f(H(-.1,1.35,"21122",.45,1.4),dl(.1,1.15,"20022")), f(H(-.05,1.2,"21122",.45,1.4),dl(.1,1.15,"20022"))),
  S("open","খোলা","খোলো|খুলুন|open", f(H(-.1,1.25,FLAT),H(.1,1.25,FLAT)), f(H(-.35,1.25,FLAT,.35,0,1.4),H(.35,1.25,FLAT,.35,0,-1.4))),
  S("less","কম","কম|less", f(dr(-.1,1.45),dl(.1,1.1)), f(dr(-.1,1.22),dl(.1,1.1))),
  S("more","আরো","আরো|আরও|more", f(H(-.25,1.2,PINCH,.4,0,0,-1.2),H(.25,1.2,PINCH,.4,0,0,1.2)), f(H(-.07,1.2,PINCH,.4,0,0,-1.2),H(.07,1.2,PINCH,.4,0,0,1.2))),
  S("thanks","ধন্যবাদ","ধন্যবাদ|thank you|thanks", f(H(-.08,1.45,FLAT,.3)), f(H(-.2,1.25,FLAT,.55,1))),
  S("water","পানি","পানি|জল|water", f(H(-.12,1.45,"20002s",.33)), f(H(-.08,1.5,"20002s",.26))),
  S("mom","মা","মা|আম্মু|mom|mother", f(H(-.14,1.42,OPEN,.3))),
  S("dad","বাবা","বাবা|আব্বু|dad|father", f(H(-.14,1.72,OPEN,.3))),
  S("please","দয়া করে","দয়া করে|প্লিজ|please", f(H(-.18,1.15,FLAT,.25,0,0,-1.2)), f(H(-.05,1.25,FLAT,.25,0,0,-1.2)), f(H(.08,1.15,FLAT,.25,0,0,-1.2)), f(H(-.05,1.05,FLAT,.25,0,0,-1.2))),
  S("sorry","দুঃখিত","দুঃখিত|সরি|sorry", f(H(-.15,1.15,FIST,.25)), f(H(-.02,1.24,FIST,.25)), f(H(.1,1.15,FIST,.25)), f(H(-.02,1.06,FIST,.25))),
  S("help","সাহায্য","সাহায্য|help", f(H(-.02,1.05,"02222"),dl(.05,.98)), f(H(-.02,1.3,"02222"),dl(.05,1.23))),
  S("question","প্রশ্ন","প্রশ্ন|question", f(H(-.3,1.35,"21222",.4,.4)), f(H(-.3,1.2,"21222",.45,1))),
  S("show","দেখান","দেখান|দেখাও|show me|show", f(H(-.12,1.25,POINT,.35,0,0,-1.4),H(.02,1.22,FLAT,.35,0,-1.57)), f(H(-.25,1.15,POINT,.5,0,0,-1.4),H(-.1,1.12,FLAT,.5,0,-1.57))),
  S("welcome","স্বাগতম","স্বাগতম|welcome", f(H(-.45,1.3,FLAT,.45,.5,-.8)), f(H(-.1,1.05,FLAT,.3,1.2,-.8))),
  S("ily","ভালোবাসি","ভালোবাসি|i love you", f(H(-.32,1.35,ILY))),
  S("clean","পরিষ্কার","পরিষ্কার|clean", f(dr(-.15,1.2),dl(.05,1.12)), f(dr(.2,1.2),dl(.05,1.12))),
  S("hungry","ক্ষুধার্ত","ক্ষুধা|ক্ষুধার্ত|খিদে|hungry", f(H(-.02,1.32,"01111",.25,0,3.14)), f(H(-.02,1,"01111",.25,0,3.14))),
  S("thirsty","তৃষ্ণার্ত","তৃষ্ণা|পিপাসা|thirsty", f(H(-.08,1.48,POINT,.3,-.3,3.14)), f(H(-.08,1.28,POINT,.3,-.3,3.14))),
  S("where","কোথায়","কোথায়|কই|where", f(H(-.35,1.3,POINT,.4,0,0,.35)), f(H(-.35,1.3,POINT,.4,0,0,-.35))),
  S("sick","অসুস্থ","অসুস্থ|sick", f(H(-.08,1.73,"00100s",.28,0,3.14),H(.05,1.1,"00100s",.28,0,3.14))),
  S("name","আপনার নাম কী","নাম|আপনার নাম কী|name|what is your name", f(H(-.05,1.3,"20022",.45,1.4,0,-.8),H(.05,1.18,"20022",.4,1.4,0,.8)), f(H(-.05,1.21,"20022",.45,1.4,0,-.8),H(.05,1.18,"20022",.4,1.4,0,.8))),
  S("how","কেমন আছেন","কেমন আছেন|কেমন আছো|how are you", f(H(-.12,1.15,"01111",.35,1.2,3.14),H(.12,1.15,"01111",.35,1.2,3.14)), f(H(-.2,1.2,FLAT,.4,1.3),H(.2,1.2,FLAT,.4,1.3))),
  S("fine","ভালো আছি","ভালো আছি|ভালো|fine", f(H(-.08,1.15,OPEN,.25,0,1.57)), f(H(-.08,1.15,OPEN,.42,0,1.57))),
  S("come","আসো","আসো|আসুন|আসেন|come", f(H(-.45,1.3,POINT,.55,1.2)), f(H(-.15,1.3,POINT,.3,-.2))),
  S("happy","খুশি","খুশি|happy", f(H(-.08,1.05,FLAT,.25,0,0,-1.3)), f(H(-.08,1.3,FLAT,.3,0,0,-1.3))),
  S("family","পরিবার","পরিবার|family", f(H(-.08,1.25,"11000s"),H(.08,1.25,"11000s")), f(H(-.3,1.25,"11000s",.45,0,-1.5),H(.3,1.25,"11000s",.45,0,1.5)), f(H(-.08,1.25,"11000s",.5,0,3.14),H(.08,1.25,"11000s",.5,0,3.14))),
  S("friend","বন্ধু","বন্ধু|friend", f(H(-.08,1.22,"21222",.4,0,0,-1.4),H(.08,1.18,"21222",.4,3.14,0,1.4)), f(H(-.08,1.18,"21222",.4,3.14,0,-1.4),H(.08,1.22,"21222",.4,0,0,1.4))),
  S("hello","হ্যালো","হ্যালো|হাই|hello|hi", f(H(-.18,1.68,FLAT,.3,0,-.4)), f(H(-.42,1.65,FLAT,.4,0,.3))),
  S("good","উত্তম","good", f(H(-.06,1.47,FLAT,.3),dl(.05,1.08)), f(H(0,1.14,FLAT,.45,1.4),dl(.05,1.08))),
  S("bad","খারাপ","খারাপ|bad", f(H(-.06,1.47,FLAT,.3)), f(H(-.2,1.15,FLAT,.45,1.4,3.14))),
  S("me","আমি","আমি|i|me", f(H(-.06,1.18,POINT,.4,-1.4,3.14)), f(H(-.04,1.18,POINT,.22,-1.4,3.14))),
  S("you","আপনি","আপনি|তুমি|you", f(H(-.15,1.22,POINT,.4,1.5)), f(H(-.12,1.22,POINT,.6,1.5))),
  S("what","কী","কী|কি|what", f(H(-.3,1.15,OPEN,.4,1.4,3.14),H(.3,1.15,OPEN,.4,1.4,3.14)), f(H(-.42,1.15,OPEN,.4,1.4,3.14),H(.42,1.15,OPEN,.4,1.4,3.14))),
  S("school","স্কুল","স্কুল|school", f(dr(-.08,1.32),dl(.08,1.12)), f(dr(-.02,1.17),dl(.08,1.12))),
  S("book","বই","বই|book", f(H(-.03,1.2,FLAT,.4,1.57,0),H(.03,1.2,FLAT,.4,-1.57,0)), f(H(-.14,1.18,FLAT,.4,0,.5),H(.14,1.18,FLAT,.4,0,-.5))),
  S("home","বাড়ি","বাড়ি|বাসা|home", f(H(-.06,1.52,PINCH,.3)), f(H(-.16,1.62,PINCH,.25))),
];

// Fingerspelling
const ABC = "A:02222 B:20000 C:01111 D:10222 E:21111 F:11000s G:00222 H:20022 I:22220 J:22220 K:00022s L:00222 M:22222 N:22222 O:11111 P:00022 Q:00222 R:20022 S:22222 T:12222 U:20022 V:20022s W:20002s X:21222 Y:02220s Z:20222";
for (const item of ABC.split(" ")) {
  const [c, s] = item.split(":");
  const q = "GH".includes(c) ? -1.5 : "PQ".includes(c) ? -2.4 : 0;
  const a = H(-.32, 1.35, s, .35, 0, 0, q);
  const frames = c === "J" ? [f(a), f(H(-.32,1.2,s)), f(H(-.22,1.22,s,.35,0,1.5))]
    : c === "Z" ? [f(H(-.42,1.45,s)), f(H(-.22,1.45,s)), f(H(-.42,1.25,s)), f(H(-.22,1.25,s))] : [f(a)];
  SIGNS.push({ id: `letter-${c.toLowerCase()}`, bn: c, words: [], frames });
}

// Numbers 0-10 (1-5 palm towards the signer)
const NUM: [string, string, string][] = [["11111","শূন্য","zero"],["20222","এক","one"],["20022s","দুই","two"],["00022s","তিন","three"],["20000s","চার","four"],["00000s","পাঁচ","five"],["10001s","ছয়","six"],["10010s","সাত","seven"],["10100s","আট","eight"],["11000s","নয়","nine"],["02222","দশ","ten"]];
NUM.forEach(([shape, bn, en], n) => {
  const a = H(-.32, 1.35, shape, .35, 0, n >= 1 && n <= 5 ? 3.14 : 0);
  const frames = n === 10 ? [f(H(-.36,1.35,shape,.35,0,0,.35)), f(H(-.28,1.35,shape,.35,0,0,-.35))] : [f(a)];
  const digits = String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
  SIGNS.push({ id: `num-${n}`, bn: digits, words: [String(n), digits, bn, en], frames });
});

const tokens = (t: string) => t.toLowerCase().normalize("NFC").split(/[\s।,.?!"'“”]+/).filter(Boolean);
// Longest phrase wins; unknown English words are fingerspelled.
export function translate(text: string, all: SignDef[]) {
  const t = tokens(text), out: string[] = [], missed: string[] = [];
  const list = all.flatMap((s) => s.words.map((w) => ({ id: s.id, w: tokens(w) }))).sort((a, b) => b.w.length - a.w.length);
  for (let i = 0; i < t.length; ) {
    const m = list.find((x) => x.w.length && x.w.every((w, k) => t[i + k] === w));
    if (m) { out.push(m.id); i += m.w.length; continue; }
    if (/^[a-z]{1,12}$/.test(t[i])) out.push(...[...t[i]].map((c) => `letter-${c}`));
    else missed.push(t[i]);
    i++;
  }
  return { ids: out, missed };
}
