/* ──────────────────────────────────────────────────────────────────
   Off the Record — deciding a colour.

   An album's sleeve colour has to run a whole section, and a third of
   this discography cannot be read as text on the room's near-black:

     Goblin      #4a4d52   2.19:1   fails text and graphics
     Chromakopia #3c5a3a   2.40:1   fails text and graphics
     Call Me…    #2f6b63   3.01:1   fails text, passes graphics
     Flower Boy  #e3b23c   9.47:1   passes, almost glares

   So a hex goes in and four tokens come out. The raw colour stays where
   contrast does not matter (a swatch, a fill whose value is labelled
   elsewhere); the lifted one carries every piece of text and every
   stroke a reader has to follow.

   Lifting multiplies all three channels rather than mixing toward white,
   because multiplying holds the hue until a channel clips while mixing
   desaturates from the first step. Goblin's grey-blue stays a grey-blue.

   The contrast maths is the block from js/surveys-29n.js, which darkens
   until 4.5:1 against white; this runs it the other way.
   ────────────────────────────────────────────────────────────────── */

window.OTR = window.OTR || {};

window.OTR.ink = (function () {
  "use strict";

  const ROOM = [16, 20, 19];        // --room #101413
  const BONE = [234, 240, 236];     // --bone, where lifting gives up
  const memo = new Map();

  function hex(s) {
    const h = String(s || "").trim().replace("#", "");
    if (h.length === 3) {
      return [0, 1, 2].map((i) => parseInt(h[i] + h[i], 16));
    }
    if (h.length !== 6 || /[^0-9a-f]/i.test(h)) return null;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }

  function luminance(c) {
    const a = c.map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }

  function contrast(a, b) {
    const l1 = luminance(a);
    const l2 = luminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  const css = (c) =>
    "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v)))
      .toString(16).padStart(2, "0")).join("");

  /** Brighten until it clears `want` against the room. */
  function lift(hexString, want) {
    const target = want || 4.5;
    const key = hexString + "@" + target;
    if (memo.has(key)) return memo.get(key);

    const base = hex(hexString);
    if (!base) {
      memo.set(key, "var(--bone-2)");
      return memo.get(key);
    }

    let out = base;
    for (let k = 0; k < 24 && contrast(out, ROOM) < target; k += 1) {
      const f = 1 + (k + 1) * 0.045;
      out = base.map((v) => Math.min(255, v * f));
      // Once every channel has clipped, multiplying does nothing more, so
      // finish the journey toward bone. Bone, not white: white belongs to
      // no part of this room.
      if (out.every((v) => v >= 254)) {
        const t = Math.min(1, (k - 6) / 14);
        out = base.map((v, i) => v + (BONE[i] - v) * t);
      }
    }
    const val = css(out);
    memo.set(key, val);
    return val;
  }

  /** The text colour that sits ON a raw-accent fill. */
  function on(hexString) {
    const c = hex(hexString);
    if (!c) return "var(--bone)";
    return contrast(c, [10, 12, 11]) >= contrast(c, BONE) ? "#0a0c0b" : "#eaf0ec";
  }

  /** A hairline of the lifted colour, at the same alpha --green-line uses. */
  function line(hexString, alpha) {
    const c = hex(lift(hexString));
    if (!c) return "var(--line-2)";
    return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha === undefined ? 0.34 : alpha})`;
  }

  /** The four tokens a section needs, ready to set as inline styles. */
  function tokens(hexString) {
    const safe = hex(hexString) ? hexString : "#56e39f";
    return {
      "--accent": safe,
      "--accent-ink": lift(safe, 4.5),
      "--accent-graphic": lift(safe, 3),
      "--accent-line": line(safe),
      "--accent-on": on(safe),
    };
  }

  function apply(el, hexString) {
    const t = tokens(hexString);
    Object.keys(t).forEach((k) => el.style.setProperty(k, t[k]));
    return t;
  }

  return { hex, luminance, contrast, lift, on, line, tokens, apply };
})();
