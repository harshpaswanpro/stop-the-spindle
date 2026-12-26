import { $, calm, makeStage, makeSound, veil } from './stage.js'
import { makeMill } from './mill.js'
import D from './data.json'

const T = D.table, F = D.facts, G = D.game, KIND = ['Light', 'Medium', 'Heavy'], LIMIT = [11000, 12000, 13000], num = x => Math.round(x).toLocaleString('en-US')
const st = makeStage($('gl'), 'mill.jpg'), snd = makeSound($('sound')); let H = null, mode = 'intro', g = null, step = 0, turn = 0
const tall = () => innerWidth < innerHeight, clamp = x => Math.max(0, Math.min(1, x))
const VIEW = { intro: () => tall() ? [[1.7, 1.75, 6.9], [.05, .1, 0], 50] : [[2.5, 1.35, 5.0], [-1.05, 1.0, 0], 46], play: () => tall() ? [[1.5, 1.7, 6.2], [0, -.75, 0], 50] : [[1.75, 1.35, 4.4], [0, .16, 0], 47], story: () => tall() ? [[-1.4, 1.5, 6.6], [0, -1.0, 0], 50] : [[-1.7, 1.2, 4.9], [1.25, .55, 0], 46] }
const show = m => { for (const k of ['intro', 'play', 'story']) $(k).hidden = k !== m; $('fade').className = m; mode = m }, fly = (t = 1.5) => st.fly(...VIEW[mode](), t, .1)
const look = c => { if (!H) return; H.set({ rpm: c.rpm, load: clamp(c.nm / 75), wear: clamp(c.wear / 250), heat: clamp((c.kw - 5) / 7 + (9.4 - c.gap) * .28 - (c.rpm > 1600 ? .15 : 0)) }); snd.room(.05 + .05 * clamp(c.nm / 75), 300 + c.rpm / 4) }

// ---------- ten cuts ----------
const take = (k, n) => { const L = G[k], o = []; for (let i = 0; i < n; i++) o.push(L[(turn * n + i) % L.length]); return o }, mixUp = (a, s) => a.map((x, i) => [Math.sin(i * 91.7 + s * 13.3) * 1e4 % 1, x]).sort((p, q) => p[0] - q[0]).map(x => x[1])
function begin() { const h = take('HDF', 2), p = take('PWF', 2), o = take('OSF', 2), n = take('near', 4); g = { cuts: [...mixUp([h[0], p[0], o[0], n[0], n[1]], turn + 1), ...mixUp([h[1], p[1], o[1], n[2], n[3]], turn + 5)], i: 0, ok: [], phys: false }; turn++; const go = () => { show('play'); fly(mode === 'intro' ? 1.4 : 0); cut() }; mode === 'story' ? veil(go) : go() }
const dial = (l, v, u, part, red) => `<div class="dial ${red ? 'red' : ''}"><span>${l}</span><b>${v}<small>${u}</small></b><i><u style="width:${(100 * clamp(part)).toFixed(0)}%"></u></i></div>`
function gauges(c, end) { const s = c.nm * c.wear, L = LIMIT[c.t]; $('dials').innerHTML = dial('Spindle speed', num(c.rpm), ' rpm', c.rpm / 2900, end === 'heat') + dial('Torque', c.nm.toFixed(0), ' Nm', c.nm / 78, end === 'strain') + dial('Part warmer than air by', c.gap.toFixed(1), ' K', (c.gap - 7) / 6, end === 'heat') + dial('Age of the tool', c.wear, ' min', c.wear / 253, end === 'strain' || end === 'worn') + dial('Class of part', KIND[c.t], '', [.33, .66, 1][c.t]) + (g.phys || end ? dial('Power', c.kw.toFixed(1), ' kW', c.kw / 11, end === 'power') + dial('Age × torque', num(s), ` of ${num(L)}`, s / L, end === 'strain') : '') }
function cut() {
  const c = g.cuts[g.i]; H?.fresh(); look(c); gauges(c); dots(); $('head').textContent = `Cut ${g.i + 1} of 10`; $('msg').textContent = g.i === 0 ? 'These are the readings of one cut. About half of the ten cuts will break. Look for something unusual.' : g.phys ? 'Now you also see power, and the age of the tool times the torque.' : 'Keep cutting, or stop the spindle?'
  acts([['Keep cutting', () => decide(false)], ['Stop', () => decide(true), 'stop']])
}
const acts = L => { $('acts').innerHTML = L.map((a, i) => `<button class="${a[2] ?? (i ? '' : 'go')}">${a[0]}</button>`).join(''); [...$('acts').children].forEach((b, i) => b.onclick = L[i][1]); if (L.length === 1 || L[1]?.[2] !== 'stop') $('acts').firstChild.focus({ preventScroll: true }) }
const dots = () => $('dots').innerHTML = g.cuts.map((_, i) => `<i class="${i < g.ok.length ? g.ok[i] ? 'ok' : 'no' : i === g.i ? 'on' : ''}"></i>`).join('')
const WHY = { heat: c => `The part was only ${c.gap.toFixed(1)} K warmer than the air and the spindle turned slowly, so the heat had no way out.`, power: c => c.kw > 9 ? `Torque and speed together took ${c.kw.toFixed(1)} kW. This machine fails above 9.` : `Torque and speed together gave only ${c.kw.toFixed(1)} kW. Below 3.5 the tool rubs and does not cut.`, strain: c => `A ${c.wear} minute old tool under ${c.nm.toFixed(0)} Nm. Either one alone would have been fine.`, worn: c => `The tool was ${c.wear} minutes old. Between 200 and 240 it can go at any time.` }
function decide(stop) {
  const c = g.cuts[g.i], right = stop === !!c.bad; g.ok.push(right); dots(); if (c.bad && !stop) { H?.snap(); snd.hiss(.7, 2600, .3); snd.tone([110, 70], 'sawtooth', .08, .14, .5) } else { if (stop) H?.set({ on: 0 }); right ? snd.good() : snd.tone([300, 250]) } snd.room(stop || c.bad ? .02 : .06, 300)
  $('head').textContent = c.bad ? stop ? 'Good stop' : 'The tool broke' : stop ? 'Stopped for nothing' : 'Good cut'; $('msg').textContent = c.bad ? WHY[c.why](c) : `This cut was fine. ${c.kw > 7.9 ? `${c.kw.toFixed(1)} kW is high, but still below 9.` : c.gap < 8.7 && c.rpm >= 1380 ? 'There was little cooling, but the fast spindle carried the heat away.' : c.wear > 180 ? 'The tool was old, but the load was light.' : 'The load was high, but the tool was fresh.'}`
  gauges(c, c.bad ? c.why : 'fine'); acts([[g.i === 4 ? 'What did they have in common?' : g.i === 9 ? 'See the result' : 'Next cut', g.i === 4 ? half : g.i === 9 ? end : () => { g.i++; cut() }]])
}
const sum = a => a.filter(Boolean).length
function half() { $('head').textContent = `${sum(g.ok)} of 5 right`; $('msg').innerHTML = 'No single reading breaks a tool. It takes two together: <b>slow and badly cooled</b>, <b>torque times speed</b> (that is power), or <b>an old tool under a heavy load</b>. For the next five cuts you get two more readings that show this.'; $('dials').innerHTML = ''; g.phys = true; acts([['Five more cuts', () => { g.i++; cut() }]]) }
function end() {
  const a = sum(g.ok.slice(0, 5)), b = sum(g.ok.slice(5)), m = g.cuts.filter(c => c.f === c.bad).length; H?.fresh(); look(g.cuts[0]); $('head').textContent = `${a + b} of 10 right`; $('dials').innerHTML = `<div class="dial"><span>With raw readings</span><b>${a}<small> of 5</small></b><i><u style="width:${a * 20}%"></u></i></div><div class="dial"><span>With physics readings</span><b>${b}<small> of 5</small></b><i><u style="width:${b * 20}%"></u></i></div><div class="dial"><span>Machine learning, same cuts</span><b>${m}<small> of 10</small></b><i><u style="width:${m * 10}%"></u></i></div>`
  $('msg').textContent = b > a ? 'The machine was the same. You only looked at it in a better way, and that is also what helped the model most.' : 'Two readings together tell more than five alone. The same step lifted the model from 52% to 80% of all failures.'; acts([['See the answer from 10,000 cuts', story], ['Ten new cuts', begin]])
}

// ---------- the answer, in five steps ----------
const S = [
  ['96.6%', 'A model that never says stop', `Only ${F.failed} of ${num(F.cuts)} cuts failed. Someone who always says “all fine” is right 96.6% of the time, and catches nothing. So do not trust accuracy here.`, { rpm: 1500, nm: 38, gap: 10.5, wear: 20, kw: 6, t: 0 }],
  [`${T.age.false}`, 'good cuts stopped by the usual rule', `“Change the tool after 200 minutes” sounds safe. It stops ${T.age.stops} cuts and catches ${T.age.caught} of ${F.failed} failures. Most tools do not break because they are old.`, { rpm: 1480, nm: 40, gap: 10, wear: 230, kw: 6.2, t: 0 }],
  ['52% → 80%', 'what physics gave the model', `A random forest on the raw sensors found ${T.raw.caught} failures. With power, heat gap and age times torque added, it found ${T.forest.caught}. No other change came close.`, { rpm: 1340, nm: 62, gap: 8, wear: 120, kw: 8.7, t: 0 }],
  [`${T.rules.caught}`, 'failures found by three simple checks', `Too hot and slow. Power below 3.5 or above 9 kW. Tool age times torque above its limit. These checks find as many failures as the model, and they never stopped a good cut (the model did ${T.forest.false} times).`, { rpm: 1300, nm: 68, gap: 7.9, wear: 200, kw: 9.3, t: 0 }],
  [`${F.left}`, 'failures that nobody could see', `${F.left_worn} of them are tools between 200 and 240 minutes that broke without a sign. No model can fix that. A vibration sensor or a camera on the tool might.`, { rpm: 1520, nm: 36, gap: 10.2, wear: 250, kw: 5.8, t: 0 }]]
function story() { veil(() => { show('story'); fly(0); step = 0; page() }) }
function page() {
  const [n, h, t, c] = S[step]; $('num').textContent = n; $('what').textContent = h; $('txt').textContent = t; $('stepno').textContent = `${step + 1} of ${S.length}`; H?.fresh(); look(c); if (step === 4 && H) setTimeout(() => { if (mode === 'story' && step === 4) { H.snap(); snd.hiss(.6, 2600, .2) } }, 1300)
  $('sacts').innerHTML = `<button id="prev" ${step ? '' : 'disabled'}>Back</button>${step < 4 ? '<button class="go" id="nxt">Next</button>' : '<button class="go" id="nxt">Play ten cuts</button><a class="btn" href="https://github.com/harshpaswanpro/stop-the-spindle/blob/main/memo.md">Read the one page memo</a>'}`; $('prev').onclick = () => { step--; page() }; $('nxt').onclick = () => { if (step < 4) { step++; page() } else begin() }; $('nxt').focus({ preventScroll: true })
}
let k = 0; st.frame = (n, dt) => { if ($('info').open || !H) return; H.frame(n, dt, calm); if (++k % 3 === 0) st.shadows() }
st.resized = () => { if (H && st.home) st.fly(...VIEW[mode](), 0, .1) }
$('start').onclick = begin; $('skip').onclick = story; $('about').onclick = () => $('info').showModal(); $('shut').onclick = () => $('info').close(); st.free = .5
document.fonts.load('800 40px Head').finally(() => { if (st.gl) { H = makeMill(); look({ rpm: 1420, nm: 58, gap: 8.4, wear: 90, kw: 8.8 }); H.set({ feed: .42 }); st.scene(H.scene, { exposure: 1.02, bloom: .5, threshold: 1.1, vignette: 1 }) } st.start(); show('intro'); fly(0); if (H) { st.bake(H.scene, H.room, [0, 1.4, 1.6], .75); st.shadows() } })
window.__go = { decide, half, end, story, next: () => $('acts').firstChild.click(), to: i => { step = i; page() }, warm: () => { for (let i = 0; i < 70; i++) H.frame(1e4 + i * 16, .02, false) }, get g() { return g } }
