/*
 * The voice of the fake onboardings (marketing tools to film): a famous character (cast.js) yells at
 * the visitor what to do on each screen. His photo is beside the onboarding and talks with his voice
 * (his chin drops as he speaks, a copy of the photo cut below his lips), and his words are written
 * under it as he says them (one sentence at a time, like captions).
 *
 * Each tool's app.js calls FO_KIT.say(<moment>) when a screen or a moment comes (kit.js). The tool's
 * menu turns the voice on or off (G) and changes the character (its faces, or P and Shift+P),
 * remembered on this device.
 * The audio is static, made by `bun run voices` (script/marketing-voices.ts) and listed with its
 * hash in manifest.json. It is fetched once the page gets a mouse or a tap: the previews of the
 * tools' list load none. Browsers only play sound after a tap or a key: a line asked before that
 * plays at the first one.
 *
 * Loaded after turn.js and cast.js, before kit.js.
 */
window.FO_VOICE = (() => {
  "use strict";

  if (window.FO_TURN.holder) return null; // this page only holds the onboarding, turned (turn.js)
  const CAST = window.FO_CAST ?? [];
  if (!CAST.length) return null;

  const BASE = new URL("./", document.currentScript.src);
  /** Below these widths (the onboarding's own, or its wide screens'), the face sits over it in a strip. */
  const SIDE_FROM = { normal: 1180, wide: 1500 };
  /** Wait after a screen comes, so the line starts with its title. */
  const LINE_DELAY_MS = 300;
  /** A line asked before the first tap still plays at that tap if it was asked this recently. */
  const PENDING_MS = 15000;

  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  };

  let enabled = read("fo-voice") !== "off";
  let character = CAST.find((c) => c.id === read("fo-character")) ?? CAST[0];

  /* ---- The face and its words ------------------------------------------------------ */

  const coach = document.createElement("aside");
  coach.className = "coach";
  coach.setAttribute("aria-live", "polite");
  coach.innerHTML = `
    <div class="coach-face">
      <span class="coach-waves" aria-hidden="true"><i></i><i></i></span>
      <span class="coach-pic"><span class="coach-disc">
        <img class="coach-photo" alt="" hidden />
        <span class="coach-mouth" hidden></span>
        <img class="coach-jaw" alt="" hidden />
        <svg class="coach-toon" viewBox="0 0 100 100" aria-hidden="true">
          <circle class="toon-head" cx="50" cy="52" r="33" />
          <path class="toon-brow toon-brow-l" d="M32 39 46 43" />
          <path class="toon-brow toon-brow-r" d="M68 39 54 43" />
          <g class="toon-eyes"><ellipse cx="40" cy="51" rx="3.8" ry="4.8" /><ellipse cx="60" cy="51" rx="3.8" ry="4.8" /></g>
          <ellipse class="toon-mouth" cx="50" cy="69" rx="11" ry="2" />
        </svg>
      </span></span>
    </div>
    <div class="coach-bubble">
      <b class="coach-name"></b>
      <p class="coach-line"></p>
    </div>`;
  const face = coach.querySelector(".coach-face");
  const photo = coach.querySelector(".coach-photo");
  const jaw = coach.querySelector(".coach-jaw");
  const mouthGap = coach.querySelector(".coach-mouth");
  const toon = coach.querySelector(".coach-toon");
  const mouth = coach.querySelector(".toon-mouth");
  const nameEl = coach.querySelector(".coach-name");
  const lineEl = coach.querySelector(".coach-line");

  // Under the site's address (part of the page's flow in the strip, fixed beside it on wide screens).
  const brand = document.querySelector(".app > .brand");
  if (brand) brand.after(coach);
  else document.querySelector(".app")?.prepend(coach);

  const pct = (value) => `${(value * 100).toFixed(1)}%`;

  /**
   * His chin, from the line between his lips down (cast.js `jaw`): a copy of the photo cut to it,
   * dropped by his voice over the dark of his open mouth.
   */
  function placeJaw({ x, y, width, chin }) {
    const half = width / 2;
    const cheek = y + (chin - y) * 0.6;
    jaw.style.clipPath = `polygon(${[
      [x - half, y],
      [x + half, y],
      [x + half * 0.84, cheek],
      [x + half * 0.36, chin],
      [x - half * 0.36, chin],
      [x - half * 0.84, cheek],
    ]
      .map(([px, py]) => `${pct(px)} ${pct(py)}`)
      .join(", ")})`;
    Object.assign(mouthGap.style, { left: pct(x - half * 0.62), width: pct(half * 1.24), top: pct(y) });
  }

  /** The character's name, color and face (his photo, or the cartoon face when he has none). */
  function draw() {
    nameEl.textContent = character.name;
    coach.style.setProperty("--coach", character.color ?? "#1e3a8a");
    photo.hidden = jaw.hidden = mouthGap.hidden = true;
    toon.hidden = false;
    photo.onload = photo.onerror = null;
    if (character.photo) {
      const src = new URL(character.photo, BASE).href;
      photo.onload = () => {
        photo.hidden = false;
        toon.hidden = true;
        if (character.jaw) {
          placeJaw(character.jaw);
          jaw.src = src;
          jaw.hidden = mouthGap.hidden = false;
        }
      };
      photo.src = src;
    } else photo.removeAttribute("src");
  }

  /** Beside the onboarding when the screen leaves room on its left, else in the strip over it. */
  const main = document.getElementById("main");
  function place() {
    const wide = main?.classList.contains("wide") ?? false;
    document.body.style.setProperty("--coach-col", wide ? "1040px" : "680px");
    document.body.classList.toggle("coach-side", innerWidth >= (wide ? SIDE_FROM.wide : SIDE_FROM.normal));
  }
  window.addEventListener("resize", place);
  if (main) new MutationObserver(place).observe(main, { attributes: true, attributeFilter: ["class"] });

  // The cartoon face blinks now and then.
  (function blink() {
    setTimeout(() => {
      if (enabled && !toon.hidden) {
        toon.classList.add("blink");
        setTimeout(() => toon.classList.remove("blink"), 140);
      }
      blink();
    }, 2200 + Math.random() * 2800);
  })();

  /* ---- Captions: the sentence being said, its words written as they come ---------- */

  /** What is said: no [direction] nor <tag>, and no line break before French punctuation nor after «. */
  const spoken = (text) =>
    text
      .replace(/\[[^\]]*\]/g, "")
      .replace(/<\/?[a-z]+>/gi, "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/ ([?!:;»])/g, " $1")
      .replace(/« /g, "« ");

  /** The line cut in sentences, each with the share of the line (by its letters) where it starts and ends. */
  function captionOf(text) {
    const clean = spoken(text);
    const parts = clean.match(/[^.!?…]+[.!?…]*\s*/g) ?? [clean];
    let at = 0;
    return parts
      .map((part) => {
        const sentence = { words: part.trim().split(" "), from: at / clean.length, to: (at + part.length) / clean.length };
        at += part.length;
        return sentence;
      })
      .filter((sentence) => sentence.words[0]);
  }

  let shownSentence = null;
  let shownWords = -1;
  /** Shows the sentence at `progress` (0 to 1 of the line), its words up to there. */
  function caption(sentences, progress) {
    const sentence = sentences.find((s) => progress < s.to) ?? sentences[sentences.length - 1];
    if (sentence !== shownSentence) {
      shownSentence = sentence;
      shownWords = -1;
      lineEl.innerHTML = sentence.words.map((word) => `<span>${word.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</span>`).join(" ");
    }
    // A little ahead of the voice: the words are read as they are heard.
    const share = (progress - sentence.from) / (sentence.to - sentence.from);
    const count = Math.min(sentence.words.length, Math.ceil(share * sentence.words.length + 0.6));
    if (count === shownWords) return;
    shownWords = count;
    Array.from(lineEl.children).forEach((word, i) => word.classList.toggle("said", i < count));
  }

  /* ---- Audio ------------------------------------------------------------------------ */

  let ctx = null;
  let out = null;
  let analyser = null;
  let samples = null;

  function audio() {
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      ctx = new Context();
      out = ctx.createGain();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      samples = new Float32Array(analyser.fftSize);
      out.connect(analyser);
      analyser.connect(ctx.destination);
    }
    return ctx;
  }

  let manifest = null;
  const files = () =>
    (manifest ??= fetch(new URL("manifest.json", BASE), { cache: "no-cache" })
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({})));

  const decode = (bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject));
  const clips = new Map();
  /** A line's audio, decoded (null when it was never generated or does not load). */
  function clip(key) {
    if (!clips.has(key)) {
      const loading = files()
        .then(async (list) => {
          if (!list[key] || !audio()) return null;
          const response = await fetch(new URL(`${key}.mp3?v=${list[key]}`, BASE));
          return response.ok ? decode(await response.arrayBuffer()) : null;
        })
        .catch(() => null);
      clips.set(key, loading);
    }
    return clips.get(key);
  }
  /** Every line of the character, so that each one starts at once. */
  const preload = () => {
    if (enabled && warmed) for (const moment of Object.keys(character.lines)) clip(`${character.id}/${moment}`);
  };

  /* ---- Saying a line ----------------------------------------------------------------- */

  let token = 0;
  let last = null; // the last moment asked { moment, at }, said again when the voice changes
  let playing = null; // { source, gain, startAt, duration, sentences }
  let unlocked = false;
  let warmed = false;

  /** A screen or a moment came: its line, if the character has one (otherwise his line goes on). */
  function say(moment) {
    last = { moment, at: performance.now() };
    if (!enabled || !character.lines[moment]) return;
    const current = ++token;
    stop();
    setTimeout(() => current === token && start(current), LINE_DELAY_MS);
  }

  async function start(current) {
    if (!unlocked || !last) return; // played at the first tap (unlock)
    const text = character.lines[last.moment];
    if (!text) return;
    const buffer = await clip(`${character.id}/${last.moment}`);
    if (current !== token || !enabled) return;
    const sentences = captionOf(text);
    shownSentence = null;
    coach.classList.add("talking");
    if (!buffer) {
      // Not generated yet (bun run voices): the words alone, at a speaking pace.
      playing = { startAt: performance.now() / 1000, duration: spoken(text).length * 0.06, sentences, silent: true };
      animate();
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    source.connect(gain).connect(out);
    const startAt = ctx.currentTime + 0.03;
    source.start(startAt);
    playing = { source, gain, startAt, duration: buffer.duration, sentences };
    source.onended = () => playing?.source === source && finish();
    animate();
  }

  const elapsed = () => (playing.silent ? performance.now() / 1000 : ctx.currentTime) - playing.startAt;

  /** The line ends: its last sentence stays written, dimmed. */
  function finish() {
    if (playing) caption(playing.sentences, 1);
    playing = null;
    coach.classList.remove("talking");
  }

  /** Cuts the line being said (a short fade, no click). */
  function stop() {
    if (!playing) return;
    const { source, gain } = playing;
    playing = null;
    coach.classList.remove("talking");
    if (!source) return;
    source.onended = null;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.06);
    source.stop(now + 0.07);
  }

  /* ---- The face moving with the voice ------------------------------------------------ */

  let level = 0;
  let frame = 0;
  function animate() {
    if (frame) return;
    const tick = (now) => {
      frame = 0;
      let target = 0;
      if (playing) {
        const progress = Math.max(0, elapsed()) / playing.duration;
        if (playing.silent) {
          target = progress < 1 ? 0.35 + 0.35 * Math.abs(Math.sin(now / 95)) : 0;
          if (progress >= 1) finish();
        } else {
          analyser.getFloatTimeDomainData(samples);
          let sum = 0;
          for (const value of samples) sum += value * value;
          target = Math.min(1, Math.sqrt(sum / samples.length) * 5.5);
        }
        if (playing) caption(playing.sentences, Math.min(1, progress));
      }
      // Opens fast, closes a little slower: a mouth, not a meter.
      level += (target - level) * (target > level ? 0.6 : 0.22);
      if (level < 0.004) level = 0;
      face.style.setProperty("--level", level.toFixed(3));
      face.style.setProperty("--tilt", (Math.sin(now / 110) * level * 4).toFixed(2));
      mouth.setAttribute("ry", (2 + level * 12).toFixed(2));
      mouth.setAttribute("rx", (11 - level * 3).toFixed(2));
      if (playing || level > 0) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  /* ---- Starting audio: the mouse warms it up, the first tap or key lets it play ----- */

  const warm = () => {
    window.removeEventListener("pointermove", warm, { capture: true });
    warmed = true;
    if (enabled) audio();
    preload();
  };
  window.addEventListener("pointermove", warm, { capture: true, passive: true });

  const unlock = () => {
    if (!warmed) warm();
    audio()?.resume();
    if (unlocked) return;
    unlocked = true;
    // The line of the screen on view, asked before this first tap. A moment later: if that tap or key
    // brings another screen (Continuer, R), that screen's line comes instead.
    if (enabled && last && !playing && performance.now() - last.at < PENDING_MS) {
      const current = token;
      setTimeout(() => current === token && start(current), 280);
    }
  };
  for (const type of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) {
    window.addEventListener(type, unlock, { capture: true });
  }

  /* ---- Settings ---------------------------------------------------------------------- */

  /** Says again the moment on screen (with the new voice, or the voice back on). */
  const again = () => {
    if (!last) return;
    last.at = performance.now();
    say(last.moment);
  };

  function setEnabled(on) {
    enabled = on;
    write("fo-voice", on ? "on" : "off");
    document.body.classList.toggle("voice-on", on);
    if (!on) {
      token++;
      stop();
      return;
    }
    if (warmed) audio();
    preload();
    again();
  }

  /** Another character, who says at once his line for the screen on view. */
  function pick(next) {
    if (!next || next === character) return;
    character = next;
    write("fo-character", character.id);
    token++;
    stop();
    draw();
    lineEl.textContent = "";
    shownSentence = null;
    if (enabled) {
      preload();
      again();
    }
  }

  draw();
  place();
  document.body.classList.toggle("voice-on", enabled);

  return {
    say,
    /** G: the voice and the face, on or off. */
    toggle: () => setEnabled(!enabled),
    /** P: the next character (Shift+P the one before). */
    next: (step = 1) => pick(CAST[(CAST.indexOf(character) + step + CAST.length) % CAST.length]),
    /** The menu's faces: that character. */
    pick: (id) => pick(CAST.find((c) => c.id === id)),
    /** Every character, with his photo's address (the menu's faces). */
    cast: CAST.map(({ id, name, short, photo }) => ({
      id,
      name,
      short,
      photo: photo ? new URL(photo, BASE).href : null,
    })),
    get enabled() {
      return enabled;
    },
    get character() {
      return character;
    },
    /** While a line is said (the tool's own sounds go quieter). */
    get talking() {
      return !!playing;
    },
  };
})();
