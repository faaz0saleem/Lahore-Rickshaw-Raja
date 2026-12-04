/* ================= audio ================= */
const audio = (() => {
  let ctx = null, master, eng, engG, lfo, sub, filt;
  function init() {
    if (ctx) return; try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = settings.sound ? .9 : 0; master.connect(ctx.destination);
    filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 700; filt.Q.value = 3;
    engG = ctx.createGain(); engG.gain.value = 0; filt.connect(engG); engG.connect(master);
    eng = ctx.createOscillator(); eng.type = 'sawtooth'; eng.frequency.value = 40; sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 20;
    const chop = ctx.createGain(); chop.gain.value = .55; lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 20; const lfoG = ctx.createGain(); lfoG.gain.value = .45; lfo.connect(lfoG); lfoG.connect(chop.gain);
    const sg = ctx.createGain(); sg.gain.value = .35; eng.connect(chop); sub.connect(sg); sg.connect(chop); chop.connect(filt); eng.start(); sub.start(); lfo.start();
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3; }
    const amb = ctx.createBufferSource(); amb.buffer = nb; amb.loop = true; const af = ctx.createBiquadFilter(); af.type = 'bandpass'; af.frequency.value = 500; af.Q.value = .4; const ag = ctx.createGain(); ag.gain.value = .12; amb.connect(af); af.connect(ag); ag.connect(master); amb.start();
  }
  function engine(speed, thr) { if (!ctx) return; const t = ctx.currentTime, f = 34 + Math.abs(speed) * 3.1 + thr * 10; eng.frequency.setTargetAtTime(f, t, .08); sub.frequency.setTargetAtTime(f / 2, t, .08); lfo.frequency.setTargetAtTime(f / 2, t, .08); filt.frequency.setTargetAtTime(380 + Math.abs(speed) * 38 + thr * 260, t, .1); engG.gain.setTargetAtTime(state === 'play' ? .11 + thr * .07 : 0, t, .15); }
  function tone(type, f, dur, vol, at = 0, bp) { if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.setValueAtTime(vol, t + dur - .04); g.gain.linearRampToValueAtTime(0, t + dur); let node = o; if (bp) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = bp; b.Q.value = 1.2; o.connect(b); node = b; } node.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .05); }
  function horn(vol = 1, pitch = 1) { if (!ctx) return; for (const [f, at] of [[392, 0], [494, 0], [392, .3], [494, .3]]) tone('square', f * pitch, .22, .07 * vol, at, 1100); }
  function crash(v) { if (!ctx) return; const t = ctx.currentTime, n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * .35, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5); n.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = ctx.createGain(); g.gain.value = .5 * v + .1; n.connect(f); f.connect(g); g.connect(master); n.start(t); tone('triangle', 140, .12, .2 * v); }
  function ding(v = 1) { tone('sine', 1046, .18, .12 * v); tone('sine', 1568, .3, .1 * v, .1); }
  let skidG = null;
  function skid(lv) { if (!ctx) return; if (!skidG) { const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), dd = nb.getChannelData(0); for (let i = 0; i < dd.length; i++) dd[i] = Math.random() * 2 - 1; const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 4; skidG = ctx.createGain(); skidG.gain.value = 0; src.connect(bp); bp.connect(skidG); skidG.connect(master); src.start(); } skidG.gain.setTargetAtTime(state === 'play' ? lv * .16 : 0, ctx.currentTime, .06); }
  // rain: pink-noise hiss with the patter of single drops in it, faded to the rain's strength
  let rainG = null;
  function rain(lv) { if (!ctx) return;
    if (!rainG) { const sr = ctx.sampleRate, nb = ctx.createBuffer(2, sr * 3, sr);
      for (let ch = 0; ch < 2; ch++) { const d = nb.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .14; }
        for (let k = 0; k < sr * 3 / 80; k++) { const at = Math.floor(Math.random() * (d.length - 400)), a = Math.random() * .45 + .08, len = 60 + Math.random() * 280; for (let j = 0; j < len; j++) d[at + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / (len / 5)); } }
      const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 8500;
      rainG = ctx.createGain(); rainG.gain.value = 0; src.connect(hp); hp.connect(lp); lp.connect(rainG); rainG.connect(master); src.start(); }
    rainG.gain.setTargetAtTime(lv * .32, ctx.currentTime, .4); }
  // thunder: a crack when close, then a long low rumble with a few swells in it
  function thunder(v, at) { if (!ctx) return; const sr = ctx.sampleRate, len = Math.floor(sr * 5.5), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0); let last = 0; const bumps = []; for (let k = 0; k < 6; k++) bumps.push([.2 + Math.random() * 2.6, .3 + Math.random() * .7]);
    for (let i = 0; i < len; i++) { const t = i / sr; last = (last + .04 * (Math.random() * 2 - 1)) / 1.04; let env = Math.exp(-t * .9) * Math.min(1, t / .04); for (const [bt, ba] of bumps) env += ba * Math.exp(-Math.abs(t - bt) * 3) * .6; d[i] = last * env * 3; }
    const s = ctx.createBufferSource(); s.buffer = b; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160 + v * 520; const g = ctx.createGain(); g.gain.value = .75 * v; s.connect(lp); lp.connect(g); g.connect(master); s.start(ctx.currentTime + at); }
  function setOn(on) { if (master) master.gain.setTargetAtTime(on ? .9 : 0, ctx.currentTime, .05); }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  return { init, engine, horn, crash, ding, setOn, resume, skid, rain, thunder };
})();

