// Küfür filtresi. Asıl engel sunucudadır (supabase/migrations/0043_security_fixes.sql); bu dosya aynı
// kuralları uygulamada önceden çalıştırır, böylece mesaj gönderilmeden "Bu mesaj gönderilemez" uyarısı çıkar
// ve yazılan metin kutuda kalır. Kelime listesi iki yerde aynı olmalı (lib/profanity.test.ts denetler).
//
// Kurallar (SQL'deki has_profanity ile birebir):
// - Unicode düzleştirilir (tam genişlik harfler normale döner), Kiril benzeri harfler Latin'e çevrilir.
// - Küçük harf; ç ğ ö ş ü â î û düz harfe çevrilir. Küçük "ı" ayrı kalır: "sık" ile "sik" karışmasın.
// - Rakam ve işaretle yazım düzeltilir: 0→o 1→i 3→e 4→a 5→s 7→t @→a $→s !→i
// - Her kelimeden harf dışı her şey atılır; tek harfli kelimeler birleştirilir ("s i k t i r").
// - Kelime, listedeki bir kelimeyle aynıysa (whole) ya da onunla başlıyorsa (prefix) engellenir.
//   Tekrarlanan harfler teke indirilmiş hâli de denenir ("kufuuur", "ammk").
// - Harfler arasına * . _ - gibi işaret konmuşsa ("k*fur", "s.ktir") sesli harfler atılmış iskelet karşılaştırılır.
// - Büyük "I" ile yazılmış kelime ("AMINA") için i'ler ı yapılıp ı içeren kelimelerle de karşılaştırılır.
// - İkiye bölünmüş kelime ("sik tir"): yan yana iki parça birleştirilip en az 4 harfli kelimelerle karşılaştırılır.

export type BlockedWord = { word: string; whole: boolean };

// whole: yalnız kelimenin kendisi; değilse bu kökle başlayan her kelime ("siktir" -> "siktirgit").
// Bilerek listede olmayanlar: "sik", "göt", "piç" tek başına; düz harfe çevrilince "sık", "got" (İngilizce), "pic" ile karışıyor.
export const BLOCKED_WORDS: BlockedWord[] = [
  // Kısaltmalar
  { word: 'amk', whole: true },
  { word: 'amq', whole: true },
  { word: 'aq', whole: true },
  { word: 'mk', whole: true },
  { word: 'mq', whole: true },
  { word: 'sg', whole: true },
  { word: 'oç', whole: true },
  // Ağır küfürler
  { word: 'amına', whole: false },
  { word: 'aminakoy', whole: false },
  { word: 'amcık', whole: false },
  { word: 'amcik', whole: false },
  { word: 'amcuk', whole: false },
  { word: 'siktir', whole: false },
  { word: 'siktiğ', whole: false },
  { word: 'sikerim', whole: false },
  { word: 'sikeyim', whole: false },
  { word: 'sikiyim', whole: false },
  { word: 'sikicem', whole: false },
  { word: 'sikik', whole: false },
  { word: 'sikim', whole: false },
  { word: 'sikko', whole: false },
  { word: 'sikiş', whole: true },
  { word: 'yarak', whole: true },
  { word: 'yarra', whole: false },
  { word: 'yarağ', whole: false },
  { word: 'dalyarak', whole: false },
  { word: 'dalyarrak', whole: false },
  { word: 'dallama', whole: false },
  { word: 'taşak', whole: false },
  { word: 'taşşak', whole: false },
  { word: 'daşak', whole: false },
  { word: 'daşşak', whole: false },
  { word: 'götü', whole: true },
  { word: 'götün', whole: true },
  { word: 'götüm', whole: true },
  { word: 'göte', whole: true },
  { word: 'götüne', whole: true },
  { word: 'götünü', whole: true },
  { word: 'götveren', whole: false },
  { word: 'götlek', whole: false },
  { word: 'götoş', whole: false },
  { word: 'godoş', whole: false },
  { word: 'orospu', whole: false },
  { word: 'orosbu', whole: false },
  { word: 'oruspu', whole: false },
  { word: 'pezevenk', whole: false },
  { word: 'pezeveng', whole: false },
  { word: 'kahpe', whole: false },
  { word: 'kaltak', whole: false },
  { word: 'sürtük', whole: false },
  { word: 'fahişe', whole: false },
  { word: 'ibne', whole: false },
  { word: 'puşt', whole: true },
  { word: 'gavat', whole: false },
  { word: 'yavşak', whole: false },
  { word: 'şerefsiz', whole: false },
  { word: 'haysiyetsiz', whole: false },
  { word: 'gerizekalı', whole: false },
  { word: 'gerizekali', whole: false },
  { word: 'piçlik', whole: false },
  { word: 'bacını', whole: true },
  { word: 'avradını', whole: true },
  { word: 'ananısik', whole: false },
  // İngilizce
  { word: 'fuck', whole: false },
  { word: 'motherfuck', whole: false },
  { word: 'shit', whole: false },
  { word: 'bitch', whole: false },
  { word: 'bastard', whole: false },
  { word: 'asshole', whole: false },
  { word: 'cunt', whole: false },
  { word: 'whore', whole: false },
  { word: 'dick', whole: true },
];

const FROM = 'çğöşüâîûÇĞÖŞÜÂÎÛİI013457@$!аеорсхукмтвнАЕОРСХУКМТВНіІѕЅ';
const TO = 'cgosuaiucgosuaiuiioieastasiaeopcxykmtbhaeopcxykmtbhiiss';

// Harfleri düzleştirir. Büyük "I" da "i" sayılır: büyük harfle yazılan küfür kaçmasın.
export function flatten(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFKC')) {
    const i = FROM.indexOf(ch);
    out += i >= 0 ? TO[i] : ch;
  }
  return out.toLowerCase();
}

const MASK = /[a-zı][*._\-#+?]+[a-zı]/;
const skeleton = (s: string) => s.replace(/[aeiouı]/g, '');
const collapse = (s: string) => s.replace(/(.)\1+/g, '$1');

type Token = { clean: string; masked: boolean };

export function tokens(text: string): Token[] {
  const out: Token[] = [];
  let buf = '';
  const flush = () => {
    if (buf.length >= 2) out.push({ clean: buf, masked: false });
    buf = '';
  };
  for (const raw of flatten(text).split(/\s+/)) {
    const clean = raw.replace(/[^a-zı]/g, '');
    if (!clean) continue;
    if (clean.length === 1) {
      buf += clean;
      continue;
    }
    flush();
    out.push({ clean, masked: MASK.test(raw) });
  }
  flush();
  return out;
}

const NORMALIZED = BLOCKED_WORDS.map((b) => ({ ...b, word: flatten(b.word), skel: skeleton(flatten(b.word)) }));

function matches(tok: string, word: string, whole: boolean) {
  return whole ? tok === word : tok.startsWith(word);
}

export function hasProfanity(text: string): boolean {
  if (!text) return false;
  const toks = tokens(text);
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const forms = [t.clean, collapse(t.clean)];
    const dotless = t.clean.replace(/i/g, 'ı');
    const skel = skeleton(t.clean);
    const next = toks[i + 1];
    const joined = next ? t.clean + next.clean : '';
    for (const b of NORMALIZED) {
      if (forms.some((f) => matches(f, b.word, b.whole))) return true;
      if (b.word.includes('ı') && matches(dotless, b.word, b.whole)) return true;
      if (t.masked && b.skel.length >= 3 && matches(skel, b.skel, b.whole)) return true;
      if (joined && b.word.length >= 4 && t.clean.length < b.word.length && matches(joined, b.word, b.whole)) return true;
    }
  }
  return false;
}

export const PROFANITY_MESSAGE = 'Bu mesaj gönderilemez. Küfür ve hakaret içeren mesajlara izin verilmiyor.';
