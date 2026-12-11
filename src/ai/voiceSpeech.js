const SWAHILI_MARKERS = new Set([
  "habari","asante","tafadhali","karibu","pole","ndiyo","hapana","kwaheri",
  "ninaweza","unaweza","kwa","nini","maana","yake","sana","lakini","hivyo",
  "pia","sasa","leo","kesho","jana","hapa","pale","huko","kwenye","ndani",
  "nje","yangu","yako","yake","wetu","wenu","wao","mimi","wewe","sisi",
  "nyinyi","wao","ni","na","ya","za","wa","ki","vi","ku","ume","ame",
  "wame","tuna","mna","nime","amesema","inasemaje","nifanye","fanya",
  "endelea","ndiyo","basi","kweli","hapana","samahani","shikamoo","marahaba",
  "unajua","najua","sijui","naomba","nisaidie","nitakuambia","tutafanya",
]);

function cleanForSpeech(value) {
  return String(value || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/^\s*(?:[-*+] |\d+[.)] )/gm, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[*_~]{1,3}/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelySwahili(sentence) {
  const words = (String(sentence || "").toLowerCase().match(/[a-zA-ZÀ-ÿ']+/g) || []);
  if (!words.length) return false;
  const hits = words.filter((word) => SWAHILI_MARKERS.has(word)).length;
  return hits >= 2 || (hits === 1 && words.length <= 5);
}

function splitLongSentence(sentence, maximum = 260) {
  const parts = [];
  let remaining = sentence.trim();
  while (remaining.length > maximum) {
    let boundary = -1;
    for (const punctuation of [", ", "; ", ": ", " — ", " – "]) {
      const candidate = remaining.lastIndexOf(punctuation, maximum);
      if (candidate > maximum * 0.45 && candidate > boundary) boundary = candidate + punctuation.length - 1;
    }
    if (boundary < 1) boundary = remaining.lastIndexOf(" ", maximum);
    if (boundary < maximum * 0.45) boundary = remaining.indexOf(" ", maximum);
    if (boundary < 1) boundary = maximum;
    parts.push(remaining.slice(0, boundary).trim());
    remaining = remaining.slice(boundary).trim();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

/** Prepare short, readable speech units without changing the displayed answer. */
export function prepareSpeechSegments(value, selectedLanguage = "en-KE") {
  const clean = cleanForSpeech(value);
  if (!clean) return [];
  let sentences;
  try {
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      sentences = Array.from(
        new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(clean),
        (part) => part.segment.trim()
      ).filter(Boolean);
    }
  } catch {
    sentences = null;
  }
  if (!sentences?.length) {
    sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((part) => part.trim()).filter(Boolean) || [clean];
  }

  const fallbackLanguage = String(selectedLanguage || "en-KE").toLowerCase().startsWith("sw") ? "sw" : "en";
  return sentences.flatMap((sentence) => {
    const language = isLikelySwahili(sentence) ? "sw" : fallbackLanguage;
    return splitLongSentence(sentence).map((text) => ({ text, language }));
  }).filter((segment) => segment.text);
}
