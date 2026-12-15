/**
 * Little AI Core — DEMO build.
 *
 * Azan's own fast, offline chat engine for Little AI. It does NOT call
 * Gemini or any other outside AI model, needs no API key, and answers
 * instantly on the device.
 *
 * Honest scope: this is a local knowledge + intent + planning engine, not
 * a large language model. It knows Little Nova Studio, answers everyday
 * questions, writes short ready-to-use text and code, makes step-by-step
 * agent-style plans, and routes the user to the right tool inside the app.
 * It cannot browse the live web, see images, or reason like a large model.
 * Those jobs stay on the roadmap for a bigger on-device model later.
 */

export interface LittleCoreContext {
  historyLength?: number;
  memories?: any[];
  preferredLanguage?: string;
}

const URDU_WORDS = [
  "kya", "kaise", "kaisa", "kaisi", "karo", "batao", "samjhao", "shukriya",
  "bohat", "bahut", "haan", "nahi", "nahin", "karna", "kyun", "kyu", "mujhe",
  "aap", "tum", "mera", "meri", "mere", "tera", "teri", "hoga", "hogi",
  "honge", "chahiye", "bolo", "banao", "likho", "madad", "aaj", "kal",
  "kahan", "kab", "kaun", "kitna", "kitni", "acha", "accha", "theek",
  "salam", "assalam", "waalaikum", "zaroor", "bilkul", "phir", "abhi",
  "kabhi", "kuch", "koi", "aur", "bhi", "hai", "hain", "tha", "thi", "kar",
  "raha", "rahi", "rahe", "gaya", "gayi", "gaye", "liye", "saath", "paas",
  "andar", "bahar", "upar", "neeche", "pehle", "baad", "roz", "har",
  "kaam", "kis", "kisko", "kidhar", "udhar", "idhar", "bhai", "yaar",
  "ap", "tu", "hum", "hota", "hoti", "hote", "hun", "hoon", "ho", "toh",
  "sakta", "sakti", "sakte", "kiya", "kia", "hua", "hui", "hue", "naam",
  "baat", "sawal", "jawab", "waqt", "din", "raat", "subah", "shaam",
  "ghar", "dost", "paisa", "pasand", "mohabbat", "pyaar", "dil",
  "zindagi", "dua", "khushi",
];
// Whole-word matching only: without it, English words like "this"
// (contains "thi") or "test" were wrongly detected as Roman Urdu.
const URDU_RE = new RegExp(`\\b(${URDU_WORDS.join("|")})\\b`, "i");

function isRomanUrdu(text: string): boolean {
  if (/[\u0600-\u06FF]/.test(text)) return true;
  return URDU_RE.test(text);
}

function pick<T>(items: T[], seed: string): T {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return items[sum % items.length];
}

const TOPIC_STOP_WORDS = new Set([
  "please", "plz", "batao", "bataein", "batayen", "samjhao", "samjhaen",
  "banao", "banayen", "banado", "kar", "kardo", "karna", "likho", "likhdo",
  "plan", "planning", "mujhe", "mere", "meri", "mera", "ek", "aik", "ka",
  "ki", "ke", "ko", "se", "par", "mein", "me", "kya", "kaisa", "kaise",
  "karo", "tell", "make", "create", "write", "give", "show", "explain",
  "about", "for", "my", "a", "an", "the", "how", "what",
]);

function cleanTopic(message: string): string {
  // Split into whole words first: removing stop-words as substrings
  // used to mangle words ("birthday" became "birthd y").
  return message
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !TOPIC_STOP_WORDS.has(w))
    .join(" ");
}

function formatTime(): string {
  try {
    return new Date().toLocaleString("en-PK", {
      timeZone: "Asia/Karachi",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return new Date().toLocaleString();
  }
}

function safeMath(expression: string): number | null {
  const expr = expression.replace(/\s+/g, "");
  if (!/^[0-9+\-*/().%]+$/.test(expr) || !expr) return null;
  if (/[+\-*/.%]{2,}/.test(expr.replace(/^\-/, ""))) return null;
  try {
    const value = Function(`"use strict"; return (${expr});`)() as unknown;
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    return Math.round(value * 1000000) / 1000000;
  } catch {
    return null;
  }
}

// --- Smart calculator: percentages and unit conversions (offline) ---

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** "20% of 500", "500 ka 20%", "500 ka 20 percent kitna hai" */
function percentAnswer(text: string, urdu: boolean): string | null {
  const ofMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|feesad)\s+(?:of|ka|ki)\s+(\d+(?:\.\d+)?)/);
  const kaMatch = text.match(/(\d+(?:\.\d+)?)\s+(?:ka|ki|of)\s+(\d+(?:\.\d+)?)\s*(?:%|percent|feesad)/);
  let pct: number, base: number;
  if (ofMatch) {
    pct = parseFloat(ofMatch[1]);
    base = parseFloat(ofMatch[2]);
  } else if (kaMatch) {
    base = parseFloat(kaMatch[1]);
    pct = parseFloat(kaMatch[2]);
  } else {
    return null;
  }
  const value = round2((base * pct) / 100);
  return urdu
    ? `${base} ka ${pct}% = ${value}\n\nHisaab: ${base} x ${pct} / 100 = ${value}`
    : `${pct}% of ${base} = ${value}\n\nCalculation: ${base} x ${pct} / 100 = ${value}`;
}

const CONVERSIONS: { from: RegExp; to: RegExp; factor: number; fromName: string; toName: string }[] = [
  { from: /\b(km|kilometres?|kilometers?)\b/, to: /\b(miles?|meel)\b/, factor: 0.621371, fromName: "km", toName: "miles" },
  { from: /\b(miles?|meel)\b/, to: /\b(km|kilometres?|kilometers?)\b/, factor: 1.60934, fromName: "miles", toName: "km" },
  { from: /\b(kg|kilos?|kilograms?)\b/, to: /\b(pounds?|lbs?)\b/, factor: 2.20462, fromName: "kg", toName: "pounds" },
  { from: /\b(pounds?|lbs?)\b/, to: /\b(kg|kilos?|kilograms?)\b/, factor: 0.453592, fromName: "pounds", toName: "kg" },
  { from: /\b(feet|foot|ft)\b/, to: /\b(cm|centimetres?|centimeters?)\b/, factor: 30.48, fromName: "feet", toName: "cm" },
  { from: /\b(cm|centimetres?|centimeters?)\b/, to: /\b(feet|foot|ft)\b/, factor: 0.0328084, fromName: "cm", toName: "feet" },
  { from: /\b(inches|inch)\b/, to: /\b(cm|centimetres?|centimeters?)\b/, factor: 2.54, fromName: "inches", toName: "cm" },
  { from: /\b(cm|centimetres?|centimeters?)\b/, to: /\b(inches|inch)\b/, factor: 0.393701, fromName: "cm", toName: "inches" },
  { from: /\b(litres?|liters?)\b/, to: /\b(gallons?)\b/, factor: 0.264172, fromName: "litres", toName: "gallons" },
  { from: /\b(gallons?)\b/, to: /\b(litres?|liters?)\b/, factor: 3.78541, fromName: "gallons", toName: "litres" },
  { from: /\b(metres?|meters?)\b/, to: /\b(feet|foot|ft)\b/, factor: 3.28084, fromName: "metres", toName: "feet" },
  { from: /\b(feet|foot|ft)\b/, to: /\b(metres?|meters?)\b/, factor: 0.3048, fromName: "feet", toName: "metres" },
  { from: /\b(hours?|ghant[ae])\b/, to: /\b(minutes?|minut)\b/, factor: 60, fromName: "hours", toName: "minutes" },
  { from: /\b(minutes?|minut)\b/, to: /\b(hours?|ghant[ae])\b/, factor: 1 / 60, fromName: "minutes", toName: "hours" },
  { from: /\b(days?|din)\b/, to: /\b(hours?|ghant[ae])\b/, factor: 24, fromName: "days", toName: "hours" },
];

/** "10 km to miles", "5 kg pounds me kitna", "100 fahrenheit to celsius" */
function conversionAnswer(text: string, urdu: boolean): string | null {
  const numMatch = text.match(/(-?\d+(?:\.\d+)?)/);
  if (!numMatch) return null;
  const value = parseFloat(numMatch[1]);
  const wantsConvert = /(to|mein|me|convert|kitna|kitne|barabar|equals?|=)/.test(text);

  // Temperature needs formulas, not a plain factor. Whichever unit is
  // named first is the source, so both directions stay distinct.
  const fIdx = text.search(/(fahrenheit|°f)/);
  const cIdx = text.search(/(celsius|centigrade|°c)/);
  if (fIdx !== -1 && cIdx !== -1 && fIdx < cIdx) {
    const c = round2(((value - 32) * 5) / 9);
    return `${value}°F = ${c}°C`;
  }
  if (fIdx !== -1 && cIdx !== -1 && cIdx < fIdx) {
    const f = round2((value * 9) / 5 + 32);
    return `${value}°C = ${f}°F`;
  }

  if (!wantsConvert) return null;
  for (const c of CONVERSIONS) {
    const fromIdx = text.search(c.from);
    const toIdx = text.search(c.to);
    // The source unit must come before the target unit in the message,
    // so "10 km to miles" and "10 miles to km" stay distinct.
    if (fromIdx !== -1 && toIdx !== -1 && fromIdx < toIdx) {
      const result = round2(value * c.factor);
      return urdu
        ? `${value} ${c.fromName} = ${result} ${c.toName}`
        : `${value} ${c.fromName} = ${result} ${c.toName}`;
    }
  }
  return null;
}

const EN = {
  greeting: [
    "Hello! I am Little AI, built by Little Nova Studio. I work fast and offline, no key needed. What should I do for you today?",
    "Hi there! Little AI here, ready to help. Ask me anything, or tell me a task and I will make a plan for it.",
  ],
  greetingUrdu: [
    "Assalam-o-Alaikum! Main Little AI hun, Little Nova Studio ki banayi hui. Main tez aur offline kaam karti hun, kisi key ki zaroorat nahi. Batao, kya karna hai?",
    "Assalam-o-Alaikum! Little AI hazir hai. Kuch bhi pooch lo, ya koi kaam bata do, main uska plan bana dungi.",
  ],
  howAreYou: [
    "I am doing great, thank you! Running fast and ready. How can I help you today?",
    "All good here, fully charged and ready to work. What are we doing today?",
  ],
  howAreYouUrdu: [
    "Main bilkul theek hun, shukriya! Poori tayyar hun, batao kya karna hai?",
    "Alhamdulillah, main theek hun aur kaam ke liye ready hun. Aaj kya karna hai?",
  ],
};

const CAPABILITIES_EN = `Here is everything I can do, all in one place:

1. Chat — ask questions, get explanations, ideas, and plans.
2. Agent plans — tell me a goal and I will break it into steps with a checklist.
3. Writing — letters, captions, bios, emails, stories, and outlines.
4. Code — small ready-to-use HTML, Python, and JavaScript snippets.
5. Maths and smart calculator — quick calculations, percentages ("20% of 500"), and unit conversions ("10 km to miles", "100 fahrenheit to celsius"), right here in chat.
6. Translate — common English and Roman Urdu phrases, both ways.
7. Tools in the sidebar — Drawing, Flowchart, Mind Map, File Analysis, Calendar, Vault, Affirmations, Video to Lyrics, App Analyst, Search, and the Autonomous Orchestrator.

Try: "birthday party ka plan banao", "ek website ka HTML code likho", or "Little Nova Studio kya hai?"`;

const CAPABILITIES_URDU = `Ye sab kaam main kar sakti hun, sab ek jagah:

1. Chat — sawal poochho, samjhao, ideas aur plan lo.
2. Agent plan — koi goal batao, main use steps aur checklist me tod dungi.
3. Writing — letter, caption, bio, email, kahani aur outline.
4. Code — chhote ready-to-use HTML, Python aur JavaScript code.
5. Maths aur smart calculator — foran hisaab, percentage ("500 ka 20% kitna hai") aur unit conversion ("10 km miles me kitna", "100 fahrenheit celsius me"), yahin chat me.
6. Translate — aam English aur Roman Urdu jumle, dono taraf.
7. Sidebar tools — Drawing, Flowchart, Mind Map, File Analysis, Calendar, Vault, Affirmations, Video to Lyrics, App Analyst, Search aur Autonomous Orchestrator.

Try karo: "birthday party ka plan banao", "ek website ka HTML code likho", ya "Little Nova Studio kya hai?"`;

const STUDIO_EN = `Little Nova Studio is Azan's startup. It builds apps, websites, and games with a clean, premium style. Its two big projects are Little AI, the assistant you are talking to right now, and Little Browser, Azan's own browser, which is coming soon. The studio's style is simple: off-white and deep navy colours, slim elegant buttons, and no clutter.`;

const STUDIO_URDU = `Little Nova Studio Azan ka startup hai. Ye apps, websites aur games banata hai, saaf aur premium style me. Iske do bare projects hain: Little AI, jis se aap abhi baat kar rahe hain, aur Little Browser, Azan ka apna browser, jo jald aa raha hai. Studio ka style simple hai: off-white aur deep navy rang, slim elegant buttons, aur koi extra shor nahi.`;

const LITTLE_AI_EN = `I am Little AI, version 3.2, made by Little Nova Studio. In this demo I run on Little AI Core: a fast, offline engine that lives inside the app. I need no API key and I never wait for an outside server, so I answer instantly. This demo knows the studio, everyday questions, writing, small code, maths, and planning. A bigger on-device model is the next step.`;

const LITTLE_AI_URDU = `Main Little AI hun, version 3.2, Little Nova Studio ki banayi hui. Is demo me main Little AI Core par chalti hun: ek tez, offline engine jo app ke andar hi rehta hai. Mujhe kisi API key ki zaroorat nahi aur main bahar ke server ka intezaar nahi karti, is liye foran jawab deti hun. Ye demo studio, roz ke sawal, writing, chhota code, maths aur planning janta hai. Is se bara on-device model agla step hai.`;

const BROWSER_EN = `Little Browser is Azan's own browser project from Little Nova Studio. It is coming soon. The idea is a clean, fast browser built the studio's way: simple, premium, and private by design. There is no download link yet. When Azan announces it, it will appear on the Little Nova Studio website first.`;

const BROWSER_URDU = `Little Browser Azan ka apna browser project hai, Little Nova Studio se. Ye jald aa raha hai. Iska idea ek saaf aur tez browser hai, studio ke style me: simple, premium aur private. Abhi iska download link nahi hai. Jab Azan announce karega, to sab se pehle Little Nova Studio ki website par aayega.`;

const FOUNDER_EN = `Little Nova Studio and Little AI were created by Azan, a young builder from Pakistan who is starting his own tech company. He builds apps, websites, and games, and he wants Little AI to one day work without anyone needing an API key. You are talking to his demo engine right now.`;

const FOUNDER_URDU = `Little Nova Studio aur Little AI ko Azan ne banaya hai, Pakistan se ek young builder, jo apni tech company shuru kar raha hai. Wo apps, websites aur games banata hai, aur chahta hai ke Little AI ek din bina kisi API key ke kaam kare. Aap abhi uske demo engine se baat kar rahe hain.`;

const FALLBACK_EN = `I understand you, but in this demo my knowledge is limited, so I cannot answer that one well yet. Here is what I do best right now: studio questions, plans, writing, small code, maths, and translation. Please rephrase your question simply, for example: "birthday plan banao", "HTML code likho", or "Little AI kya hai?" And tell Azan what you asked, so he can teach me more.`;

const FALLBACK_URDU = `Aapki baat samajh gayi, lekin is demo me mera knowledge limited hai, is liye is sawal ka acha jawab abhi nahi de sakti. Main abhi ye sab se acha karti hun: studio ke sawal, plan, writing, chhota code, maths aur translation. Apna sawal simple lafzon me dobara likho, jaise: "birthday plan banao", "HTML code likho", ya "Little AI kya hai?" Aur Azan ko bata do ke tumne kya poocha tha, taake wo mujhe aur sikha sake.`;

const TOOL_HELP: Record<string, { en: string; ur: string }> = {
  drawing: {
    en: "Drawing: open Drawing from the sidebar. You get a canvas with brushes, colours, shapes, and layers. Draw with your mouse or finger, undo anytime, and save your work from the canvas menu. No key needed, it works offline.",
    ur: "Drawing: sidebar se Drawing kholo. Canvas, brush, rang, shapes aur layers milenge. Mouse ya ungli se banao, kabhi bhi undo karo, aur canvas menu se save karo. Koi key nahi chahiye, offline chalta hai.",
  },
  flowchart: {
    en: "Flowchart: open Flowchart from the sidebar. Add start, process, decision, and end boxes, connect them with arrows, and arrange your flow step by step. Save it and open it again from History.",
    ur: "Flowchart: sidebar se Flowchart kholo. Start, process, decision aur end boxes add karo, arrows se jodo, aur apna flow step by step banao. Save karo aur History se dobara kholo.",
  },
  "mind map": {
    en: "Mind Map: open Mind Map from the sidebar. Put your main idea in the centre, add branches for each sub-idea, and keep expanding. It is the fastest way to organise an idea before you build it.",
    ur: "Mind Map: sidebar se Mind Map kholo. Main idea beech me rakho, har sub-idea ke liye branch add karo, aur aage barhte jao. Kisi idea ko banane se pehle organise karne ka sab se tez tareeqa hai.",
  },
  calendar: {
    en: "Calendar: open Calendar from the sidebar. Add events with a date and time, see your day and month at a glance, and keep your plans in one place.",
    ur: "Calendar: sidebar se Calendar kholo. Date aur time ke saath event add karo, din aur mahina ek nazar me dekho, aur apne plans ek jagah rakho.",
  },
  vault: {
    en: "Vault: open Vault from the sidebar. It is your private, locked space for notes, passwords, and important things. Only you can open it on this device.",
    ur: "Vault: sidebar se Vault kholo. Ye tumhari private locked jagah hai, notes, password aur zaroori cheezon ke liye. Is device par sirf tum hi khol sakte ho.",
  },
  orchestrator: {
    en: "Autonomous Orchestrator: open it from the sidebar. Type a goal, and it makes a plan and runs the steps one by one, showing live progress. It is the agent part of Little AI. Start with a small goal first, like planning a post or a study day.",
    ur: "Autonomous Orchestrator: sidebar se kholo. Ek goal likho, ye plan banayega aur steps ek ke baad ek chalayega, live progress ke saath. Ye Little AI ka agent hissa hai. Pehle chhota goal try karo, jaise ek post ya study day ka plan.",
  },
  search: {
    en: "Search: open Search from the sidebar to look things up with web grounding. On this demo link it may need the backend; if it does not answer, ask me here in chat instead.",
    ur: "Search: sidebar se Search kholo, web grounding ke saath cheezein dhoondhne ke liye. Is demo link par isko backend chahiye ho sakta hai; agar jawab na aaye to yahin chat me mujh se pooch lo.",
  },
  affirmations: {
    en: "Affirmations: open Affirmations from the sidebar for daily positive lines. Or just ask me here: say 'motivation do' and I will give you one right now.",
    ur: "Affirmations: sidebar se Affirmations kholo, roz ki positive lines ke liye. Ya yahin mujh se kaho: 'motivation do' aur main abhi ek de dungi.",
  },
  settings: {
    en: "Settings: open Settings from the top right. There you can change the theme, sounds, voice, and language. In this demo there is no API key to add, the engine is built in.",
    ur: "Settings: upar right se Settings kholo. Wahan theme, sounds, voice aur language badal sakte ho. Is demo me koi API key add karne ki zaroorat nahi, engine andar hi built-in hai.",
  },
  history: {
    en: "History: open History from the sidebar to see your past chats and work. Start a New Chat anytime from the sidebar or the top bar.",
    ur: "History: sidebar se History kholo, apni purani chats aur kaam dekhne ke liye. Sidebar ya top bar se kabhi bhi New Chat shuru karo.",
  },
};

const JOKES_EN = [
  "Why do programmers prefer dark mode? Because light attracts bugs!",
  "I told my computer I needed a break, and now it will not stop sending me KitKat ads.",
  "Why did the developer go broke? Because he used up all his cache!",
];

const JOKES_URDU = [
  "Computer ne mujh se kaha: main thak gaya hun. Maine kaha: tum to machine ho. Usne kaha: phir bhi dil hai mere paas!",
  "Programmer ki zindagi: subah bug, dopahar bug, raat ko bhi bug. Aur subah phir naya bug!",
  "Maine apne phone se kaha: thoda rest kar lo. Usne kaha: battery 1% hai, main to waise hi rest par hun!",
];

const MOTIVATION_EN = [
  "Small steps every day beat big plans that never start. Do one small thing today, and Little AI will help you plan the next one.",
  "You do not need to be perfect to begin. Begin, and perfection will follow your practice.",
  "Azan started Little Nova Studio with one idea. Every big studio started exactly like that: one idea, one day, one step.",
];

const MOTIVATION_URDU = [
  "Roz ke chhote steps, kabhi shuru na hone wale bare plans se behtar hain. Aaj ek chhota kaam karo, agla plan main bana dungi.",
  "Shuru karne ke liye perfect hona zaroori nahi. Shuru karo, perfection practice ke saath aa jayegi.",
  "Azan ne Little Nova Studio ek idea se shuru kiya tha. Har bara studio aise hi shuru hota hai: ek idea, ek din, ek step.",
];

const TRANSLATE: Record<string, string> = {
  hello: "Hello = Assalam-o-Alaikum / Hello",
  salam: "Assalam-o-Alaikum = Hello / Peace be upon you",
  "how are you": "How are you? = Aap kaise hain? / Tum kaise ho?",
  "kaise ho": "Kaise ho? = How are you?",
  "thank you": "Thank you = Shukriya / Thank you",
  shukriya: "Shukriya = Thank you",
  "good morning": "Good morning = Subah bakhair",
  "subah bakhair": "Subah bakhair = Good morning",
  "good night": "Good night = Shab bakhair",
  "shab bakhair": "Shab bakhair = Good night",
  "i love you": "I love you = Main tumse mohabbat karta/karti hun",
  "what is your name": "What is your name? = Tumhara naam kya hai?",
  "tumhara naam kya hai": "Tumhara naam kya hai? = What is your name?",
  "where are you from": "Where are you from? = Tum kahan se ho?",
  "tum kahan se ho": "Tum kahan se ho? = Where are you from?",
  friend: "Friend = Dost",
  dost: "Dost = Friend",
  "my name is": "My name is... = Mera naam... hai",
  "mera naam": "Mera naam... hai = My name is...",
  yes: "Yes = Haan / Jee haan",
  haan: "Haan = Yes",
  no: "No = Nahi",
  nahi: "Nahi = No",
  please: "Please = Meherbani / Barah-e-karam",
  sorry: "Sorry = Maaf karo / Sorry",
  "maaf karo": "Maaf karo = Forgive me / Sorry",
  "come here": "Come here = Yahan aao",
  "yahan aao": "Yahan aao = Come here",
  "go away": "Go away = Chale jao",
  "i am fine": "I am fine = Main theek hun",
  "main theek hun": "Main theek hun = I am fine",
};

function planResponse(topic: string, urdu: boolean, seed: string): string {
  const t = topic || (urdu ? "tumhara kaam" : "your task");
  const title = urdu ? `Plan: ${t}` : `Plan: ${t}`;
  if (urdu) {
    return `${title}\n\nMain tumhara agent hun, is liye kaam ko steps me tod diya hai:\n\n1. Goal clear karo: ${t} ka final result kya hona chahiye, ye likh lo.\n2. Chhote steps banao: kaam ko 3 se 5 chhote hisson me todo, har hissa 30 minute se zyada bara na ho.\n3. Pehla step abhi karo: sab se aasan hissa abhi shuru karo, perfect ka intezaar mat karo.\n4. Check karo: har step ke baad dekho ke result theek hai ya nahi, phir agla step lo.\n5. Finish aur share karo: kaam mukammal karo, save karo, aur jis ko dikhana hai use dikhao.\n\nChecklist:\n- Goal likha hua hai\n- Steps tay hain\n- Pehla step shuru ho gaya\n- Result check ho gaya\n\nAgla step: mujhe batao ke "${t}" ka final result kaisa hona chahiye, aur main steps aur detail me bana dungi.`;
  }
  return `${title}\n\nAs your agent, I broke the work into steps:\n\n1. Define the goal: write down what the finished result of "${t}" should look like.\n2. Split into small steps: divide the work into 3 to 5 small parts, none longer than 30 minutes.\n3. Start the first step now: begin with the easiest part, do not wait for perfect.\n4. Check each step: after every step, check the result before moving on.\n5. Finish and share: complete the work, save it, and show it to whoever needs to see it.\n\nChecklist:\n- Goal is written\n- Steps are decided\n- First step started\n- Result checked\n\nNext step: tell me what the finished result of "${t}" should look like, and I will make the steps more detailed.`;
}

function writeResponse(kind: string, urdu: boolean): string {
  if (/caption|instagram|reel|post/.test(kind)) {
    return urdu
      ? `Caption ready hai, copy kar lo:\n\n"Chhote steps, bare sapne. Little Nova Studio se, dil se banaya hua."\n\nHashtags: #LittleNovaStudio #LittleAI #Apps #Websites #Games #Pakistan\n\nAur caption chahiye to topic batao, jaise "Little Browser caption likho".`
      : `Caption ready, copy it:\n\n"Small steps, big dreams. Made with heart, from Little Nova Studio."\n\nHashtags: #LittleNovaStudio #LittleAI #Apps #Websites #Games #Pakistan\n\nWant another one? Give me a topic, like "write a Little Browser caption".`;
  }
  if (/bio/.test(kind)) {
    return urdu
      ? `Bio ready hai:\n\n"Azan | Founder, Little Nova Studio. Apps, websites aur games banata hun. Little AI aur Little Browser jald aa rahe hain."\n\nChhoti bio bhi chahiye to batao.`
      : `Bio ready:\n\n"Azan | Founder, Little Nova Studio. I build apps, websites, and games. Little AI and Little Browser are coming soon."\n\nWant a shorter one? Just ask.`;
  }
  if (/letter|email|mail/.test(kind)) {
    return urdu
      ? `Letter / email draft ready hai:\n\nAssalam-o-Alaikum,\n\nUmeed hai aap khairiyat se honge. Main Little Nova Studio se likh raha hun. Ham apps, websites aur games banate hain, aur aapke project par kaam karna chahenge.\n\nShukriya,\nAzan\nLittle Nova Studio\n\nApna topic aur naam batao, main letter ko detail me likh dungi.`
      : `Letter / email draft ready:\n\nHello,\n\nI hope you are well. I am writing from Little Nova Studio. We build apps, websites, and games, and we would love to work on your project.\n\nThank you,\nAzan\nLittle Nova Studio\n\nGive me your topic and name, and I will write the full letter.`;
  }
  if (/story|kahani/.test(kind)) {
    return urdu
      ? `Kahani shuru hoti hai:\n\nEk chhote sheher me ek ladka rehta tha, jiska naam Azan tha. Uske paas bara computer nahi tha, lekin ek bara sapna tha: apni AI banana. Har roz wo thoda thoda seekhta, thoda thoda banata, aur ek din uski mehnat Little AI ban gayi.\n\nAage ki kahani chahiye to kaho: "kahani aage likho".`
      : `Here is a story:\n\nIn a small town lived a boy named Azan. He had no big computer, but he had a big dream: to build his own AI. Every day he learned a little and built a little, and one day his hard work became Little AI.\n\nWant the next part? Say: "continue the story".`;
  }
  return urdu
    ? `Likhnay ke liye topic batao: caption, bio, letter, email ya kahani. Misal: "Instagram caption likho" ya "ek letter likho".`
    : `Tell me what to write: a caption, bio, letter, email, or story. For example: "write an Instagram caption" or "write a letter".`;
}

function codeResponse(kind: string, urdu: boolean): string {
  const intro = urdu
    ? "Code ready hai, copy kar ke use karo:\n\n"
    : "Code ready, copy and use it:\n\n";
  if (/html|website|web|page/.test(kind)) {
    return (
      intro +
      `<!DOCTYPE html>\n<html>\n<head>\n<title>Little Nova Studio</title>\n</head>\n<body>\n<h1>Welcome to Little Nova Studio</h1>\n<p>We build apps, websites, and games.</p>\n<button>Contact Us</button>\n</body>\n</html>\n\n` +
      (urdu
        ? "Is file ko index.html naam se save karo aur browser me kholo. Rang ya text badalna ho to batao."
        : "Save this file as index.html and open it in a browser. Tell me if you want colours or text changed.")
    );
  }
  if (/python/.test(kind)) {
    return (
      intro +
      `print("Hello, I am Little AI!")\n\nname = input("What is your name? ")\nprint("Nice to meet you,", name)\n\nfor i in range(1, 6):\n    print("Step", i)\n\n` +
      (urdu
        ? "Python me chalao: python file ka naam likh kar run karo. Aur code chahiye to batao, jaise 'calculator ka code likho'."
        : "Run it with Python. Want more? Ask for example: 'write calculator code'.")
    );
  }
  if (/javascript|js|button|click/.test(kind)) {
    return (
      intro +
      `function greet() {\n  alert("Hello, I am Little AI!");\n}\n\nconst button = document.querySelector("button");\nbutton.addEventListener("click", greet);\n\n` +
      (urdu
        ? "Is code ko apne page ke script me lagao. Kisi aur function ka code chahiye to batao."
        : "Add this code to your page script. Ask if you want another function.")
    );
  }
  if (/calculator|calc|hisab/.test(kind)) {
    return (
      intro +
      `def add(a, b):\n    return a + b\n\ndef multiply(a, b):\n    return a * b\n\nprint(add(5, 3))\nprint(multiply(5, 3))\n\n` +
      (urdu
        ? "Ye chhota calculator hai. Hisaab yahin chat me bhi kar sakti hun, jaise '12 + 8' likho."
        : "This is a small calculator. I can also calculate right here in chat, try '12 + 8'.")
    );
  }
  return urdu
    ? "Kis cheez ka code chahiye? HTML website, Python, JavaScript ya calculator? Misal: 'HTML code likho'."
    : "What code do you need? An HTML website, Python, JavaScript, or a calculator? For example: 'write HTML code'.";
}

function explainResponse(topic: string, urdu: boolean): string {
  const t = topic.toLowerCase();
  if (/artificial intelligence|\bai\b|machine learning|robot/.test(t)) {
    return urdu
      ? "AI ka matlab hai Artificial Intelligence: computer ko aise kaam sikhana jo pehle sirf insaan karta tha, jaise samajhna, jawab dena aur seekhna. Little AI bhi isi taraf ek chhota step hai: ye demo engine seekhe hue patterns se jawab deta hai. Bari AI models lakhon kitabein parh kar seekhte hain, is liye wo zyada general jawab de sakte hain."
      : "AI means Artificial Intelligence: teaching computers to do jobs that only humans used to do, like understanding, answering, and learning. Little AI is a small step in that direction: this demo engine answers from learned patterns. Big AI models learn from millions of books, which is why they can answer more generally.";
  }
  if (/internet|website|web/.test(t)) {
    return urdu
      ? "Internet duniya bhar ke computers ka network hai, jo aapas me connected hain. Website is network par ek jagah hoti hai, jahan pages hote hain. Jab tum link kholte ho, tumhara browser us website ke computer (server) se page mangta hai aur dikhata hai. Little Nova Studio aisi hi websites banata hai."
      : "The internet is a network of computers all over the world, connected to each other. A website is a place on that network, made of pages. When you open a link, your browser asks the website's computer (the server) for the page and shows it to you. Little Nova Studio builds websites like that.";
  }
  if (/computer|mobile|phone|app/.test(t)) {
    return urdu
      ? "Computer aur mobile dono chhote hisaab karne wali machinein hain. App ek program hota hai jo ek khaas kaam karta hai, jaise photo banana ya chat karna. App banane ke liye code likha jata hai, phir use test kiya jata hai, aur phir log use karte hain. Little AI bhi ek app hai."
      : "Computers and mobiles are both small calculating machines. An app is a program that does one special job, like taking photos or chatting. To build an app, you write code, test it, and then people use it. Little AI is an app too.";
  }
  if (/business|startup|company|paisa|money|budget/.test(t)) {
    return urdu
      ? "Business ka simple matlab hai: kisi ki problem hal karo, aur uske badle mehnat ki keemat lo. Startup ek naya chhota business hota hai jo bara hone ki koshish karta hai. Pehle ek chhota product banao, logon ko dikhao, unki baat suno, aur behtar karte jao. Little Nova Studio bhi isi raaste par hai."
      : "Business simply means: solve someone's problem, and get paid for the work. A startup is a new small business trying to grow. First build a small product, show it to people, listen to them, and keep improving it. Little Nova Studio is on that same road.";
  }
  if (/study|exam|school|learn|seekh/.test(t)) {
    return urdu
      ? "Parhai ka behtareen tareeqa: roz thoda parho, likh kar yaad karo, aur khud se test lo. Ek topic ko 25 minute parho, 5 minute break lo, phir dobara parho. Jo samajh na aaye, use apne lafzon me dobara likho. Mujh se kaho 'study plan banao' aur main tumhare liye plan bana dungi."
      : "The best way to study: read a little every day, write to remember, and test yourself. Study one topic for 25 minutes, take a 5 minute break, then study again. Whatever you do not understand, rewrite it in your own words. Say 'make a study plan' and I will build one for you.";
  }
  return urdu
    ? `Is topic par mera demo knowledge abhi chhota hai. Main itna bata sakti hun: "${topic}" ke bare me simple sawal poochho, ya mujhe batao ke tumhe kis hisse ki samajh chahiye, jaise shuruaat, faide, ya kaise banaya jata hai.`
    : `My demo knowledge on this topic is still small. I can say this: ask me a simple question about "${topic}", or tell me which part you want, like the beginning, the benefits, or how it is made.`;
}

export function answerWithLittleCore(
  message: string,
  history: { role: string; parts: { text: string }[] }[] = [],
  memories: any[] = [],
  preferredLanguage: string = "en"
): string {
  const raw = message.trim();
  const text = raw.toLowerCase();
  const urdu = preferredLanguage === "ur" || isRomanUrdu(raw);
  const seed = raw + String(history.length);
  const topic = cleanTopic(raw);

  // Smart calculator: percentages and unit conversions come first,
  // because the plain maths parser below would mangle "%" and units.
  const percent = percentAnswer(text, urdu);
  if (percent) return percent;
  const conversion = conversionAnswer(text, urdu);
  if (conversion) return conversion;

  // Maths: a message that is mostly an arithmetic expression.
  const mathMatch = raw.match(/(-?\d[\d\s+\-*/().%]*\d|-?\d+)\s*[+\-*/%]\s*(-?\d[\d\s+\-*/().%]*)/);
  if (mathMatch && raw.replace(/[^0-9+\-*/().% ]/g, "").trim().length >= raw.trim().length * 0.6) {
    const value = safeMath(raw.replace(/[^0-9+\-*/().%]/g, ""));
    if (value !== null) {
      return urdu ? `Jawab: ${value}` : `Answer: ${value}`;
    }
  }

  // Time and date.
  if (/(time|waqt|date|tareekh|aaj.*din|aaj kya)/.test(text) && !/plan|study/.test(text)) {
    const when = formatTime();
    return urdu
      ? `Abhi Pakistan ka waqt ye hai: ${when}.`
      : `The current time in Pakistan is: ${when}.`;
  }

  // Greetings. Tolerant of typos ("hewllo", "halloo") and of a greeting
  // word anywhere in a short message, so a simple hello never falls
  // through to the "limited knowledge" reply.
  const greetingHit =
    /(^|[\s!.,?])(assalam|aoa|salam|hello|hallo|helo|hewllo|hlo|hi|hii+|hey+|heyy+|helloo+|good\s*morning|good\s*evening|good\s*afternoon|subah\s*bakhair|adaab)([\s!.,?]|$)/.test(
      text
    ) || (raw.trim().length <= 20 && /(hell|salam|aoa)/.test(text));
  if (greetingHit) {
    return urdu ? pick(EN.greetingUrdu, seed) : pick(EN.greeting, seed);
  }
  if (/how are you|kaise ho|kaisi ho|kya haal|haal chaal|how r u/.test(text)) {
    return urdu ? pick(EN.howAreYouUrdu, seed) : pick(EN.howAreYou, seed);
  }

  // Identity and maker.
  if (/(who are you|tum kaun|tumhara naam|aap kaun|what.*your name|tum kya ho|kis ne banaya|who made|who built)/.test(text)) {
    return urdu ? LITTLE_AI_URDU : LITTLE_AI_EN;
  }
  if (/(azan|founder|kis ka|owner|malik|banane wala)/.test(text) && !/studio/.test(text)) {
    return urdu ? FOUNDER_URDU : FOUNDER_EN;
  }

  // Studio, Little AI, Little Browser.
  if (/(little nova|nova studio|studio kya|studio ke bare)/.test(text)) {
    return urdu ? STUDIO_URDU : STUDIO_EN;
  }
  if (/(little browser|browser kya|browser kab)/.test(text)) {
    return urdu ? BROWSER_URDU : BROWSER_EN;
  }
  if (/(little ai kya|little ai ke bare|what is little ai|about little ai)/.test(text)) {
    return urdu ? LITTLE_AI_URDU : LITTLE_AI_EN;
  }

  // Capabilities: "har kaam" / what can you do.
  if (/(kya kar sakte|kya kar sakti|har kaam|all.*work|what can you do|tum kya|capabilit|features|madad kar|help me|kya kya)/.test(text)) {
    return urdu ? CAPABILITIES_URDU : CAPABILITIES_EN;
  }

  // Tool help.
  for (const key of Object.keys(TOOL_HELP)) {
    if (text.includes(key)) {
      return urdu ? TOOL_HELP[key].ur : TOOL_HELP[key].en;
    }
  }

  // Thanks and goodbye.
  if (/(shukriya|thank you|thanks|jazakallah)/.test(text)) {
    return urdu
      ? "Khush aamdeed! Koi aur kaam ho to batao, main hazir hun."
      : "You are welcome! Tell me if there is anything else, I am here.";
  }
  if (/(allah hafiz|bye|goodbye|khuda hafiz|chalta hun|chalta hoon)/.test(text)) {
    return urdu
      ? "Allah Hafiz! Phir milenge. Little Nova Studio ko yaad rakhna."
      : "Goodbye! See you again soon. Remember Little Nova Studio.";
  }

  // Jokes and motivation.
  if (/(joke|funny|hansao|mazaq)/.test(text)) {
    return urdu ? pick(JOKES_URDU, seed) : pick(JOKES_EN, seed);
  }
  if (/(motivat|himmat|affirmation|hosla|inspire|sad|udaas|tired|thak)/.test(text)) {
    return urdu ? pick(MOTIVATION_URDU, seed) : pick(MOTIVATION_EN, seed);
  }

  // Translation.
  if (/(translate|tarjuma|matlab|meaning|english me|urdu me|roman urdu me)/.test(text)) {
    const key = Object.keys(TRANSLATE).find((k) => text.includes(k));
    if (key) return TRANSLATE[key];
    return urdu
      ? "Konsa jumla translate karna hai? Misal: 'translate: how are you' ya 'shukriya ka matlab batao'."
      : "Which sentence should I translate? For example: 'translate: how are you' or 'what does shukriya mean?'";
  }

  // Code requests.
  if (/(code|program|html|python|javascript|\bjs\b|website banao|web page|calculator)/.test(text)) {
    return codeResponse(text, urdu);
  }

  // Writing requests.
  if (/(caption|bio|letter|email|mail|story|kahani|likho|write)/.test(text)) {
    return writeResponse(text, urdu);
  }

  // Agent-style plans: "plan banao", "kar do", "bana do", "kaise karun".
  if (/(plan banao|plan bana|kaise kar|how to|steps|roadmap|strategy|kar do|karna hai|bana do|banado|shuru kar|start kar|organise|organize|seekhna hai|learn)/.test(text)) {
    return planResponse(topic, urdu, seed);
  }

  // Explanations.
  if (/(samjhao|explain|kya hai|kya hota|matlab kya|what is|what are|kaise hota|kyun hota|why)/.test(text)) {
    return explainResponse(topic || raw, urdu);
  }

  // Memories: if the user saved facts, echo them back when asked.
  if (memories.length > 0 && /(yaad|remember|meri|mera|batao.*pehle)/.test(text)) {
    const facts = memories
      .slice(0, 3)
      .map((m) => `- ${m.text || m.content || ""}`)
      .join("\n");
    return urdu
      ? `Mujhe ye yaad hai:\n${facts}\n\nAur kuch yaad rakhna ho to batao.`
      : `Here is what I remember:\n${facts}\n\nTell me if there is more to remember.`;
  }

  // Follow-up: "aur batao" / "more".
  if (/(aur batao|aur batayen|tell me more|more|detail|tafseel)/.test(text)) {
    const lastUser = [...history].reverse().find((h) => h.role === "user");
    const lastText = lastUser?.parts?.[0]?.text || "";
    if (lastText) return explainResponse(cleanTopic(lastText) || lastText, urdu);
    return urdu ? CAPABILITIES_URDU : CAPABILITIES_EN;
  }

  // Very short unknown messages are almost always a greeting or a
  // check-in: answer warmly instead of the "limited knowledge" reply.
  if (raw.trim().split(/\s+/).length <= 2) {
    return urdu ? pick(EN.greetingUrdu, seed) : pick(EN.greeting, seed);
  }

  return urdu ? FALLBACK_URDU : FALLBACK_EN;
}
