const $ = id => document.getElementById(id);
const C = CONFIG;

// Text
$("title").textContent = C.title;
document.title = C.title;
$("date").textContent = C.date;
$("greet").textContent = C.greeting;
$("body").textContent = C.letter;
$("sign").textContent = C.signature;

// Print: the new polaroid slides out over the old one, which stays put underneath
function printCard(card, src, update) {
  card.dataset.want = src;
  const ready = new Image();
  ready.src = src;
  ready.decode().catch(() => {}).then(() => {
    if (card.dataset.want !== src) return;
    const box = card.parentNode;
    box.querySelectorAll(".ghost").forEach(g => g.remove());
    const img = card.querySelector("img");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return update(img);
    let ghost;
    if (img.getAttribute("src")) {
      ghost = card.cloneNode(true);
      ghost.classList.add("ghost");
      ghost.setAttribute("aria-hidden", "true");
      ghost.tabIndex = -1;
      Object.assign(ghost.style, { position: "absolute", left: card.offsetLeft + "px", top: card.offsetTop + "px", width: card.offsetWidth + "px", margin: 0, zIndex: 0, pointerEvents: "none" });
      card.after(ghost);
    }
    update(img);
    const timing = { duration: 1200, easing: "cubic-bezier(.25,.7,.3,1)" };
    card.animate([{ translate: "0 -105%" }, { translate: "0 0" }], timing);
    img.animate([{ filter: "brightness(1.7) saturate(.3)" }, { filter: "none" }], { duration: 1600, easing: "ease-out" });
    ghost?.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 1200, fill: "forwards" }).finished.then(() => ghost.remove());
  });
}

// Camera prints one photo at a time
let at = -1, top_ = -1;
const seen = new Set(), total = C.photos.length;
function show(n) {
  at = Math.max(0, Math.min(total - 1, n));
  seen.add(at);
  const shot = $("shot"), n_ = at;
  printCard(shot, C.photos[n_], img => {
    img.src = C.photos[n_];
    img.alt = `Photo ${n_ + 1}`;
    shot.querySelector("figcaption").textContent = C.captions[n_] || "";
    shot.classList.toggle("cat", n_ === total - 1);
  });
  $("slot").hidden = $("nav").hidden = $("bar").hidden = false;
  $("cam").classList.add("small");
  $("count").textContent = `${at + 1} of ${total}`;
  $("bar").firstChild.style.width = `${(at + 1) / total * 100}%`;
  $("prev").disabled = at === 0;
  $("next").textContent = at === total - 1 ? "letter ↓" : "next";
  lock();
}
const next = () => at === total - 1 ? $("post").scrollIntoView({ behavior: "smooth" }) : show(at + 1);
$("cam").onclick = () => show(at < 0 ? 0 : (at + 1) % total);
$("next").onclick = next;
$("prev").onclick = () => show(at - 1);
let x0 = 0;
$("shot").onpointerdown = e => x0 = e.clientX;
$("shot").onpointerup = e => { const d = e.clientX - x0; if (Math.abs(d) > 40) show(at + (d < 0 ? 1 : -1)); };
// The letter section stays hidden until every photo has been seen
function lock() {
  $("post").hidden = seen.size < total;
}

// Envelope: the folding diagram played backwards (closed envelope to heart)
const body = "M0 50C20 10 55-2 80 0V163Q40 200 0 229Q-40 200-80 163V0C-55-2-20 10 0 50Z";
const side = "M80 0C115 4 138 40 138 75C138 115 110 140 80 163Z";
const sideIn = "M80 0C45 4 22 40 22 75C22 115 50 140 80 163";
const band = { A: [-20, 101], B: [81, 81], C: [162, 90] };
const clips = Object.entries(band).map(([k, [y, h]]) => `<clipPath id="c${k}"><rect x="-150" y="${k === "A" ? y : y - .5}" width="300" height="${h + .5}"/></clipPath>`).join("");
const cos = t => Math.cos(Math.PI * t);
function draw([c, a, r, f, k, cy]) {
  // c, a: bottom and top folds; r: turn; f: side flaps (1 = folded, 0 = open)
  const piece = (id, d) => `<g clip-path="url(#c${id})"><path d="${d}"/></g>`;
  const flap = (id, m) => `<g transform="scale(${m} 1) translate(80 0) scale(${cos(f)} 1) translate(-80 0)">${piece(id, side)}</g>`;
  const flaps = id => flap(id, 1) + flap(id, -1);
  const fold = (y, t, inner) => `<g transform="translate(0 ${y}) scale(1 ${cos(t)}) translate(0 ${-y})">${inner}</g>`;
  const top = piece("A", body), low = piece("C", body);
  $("fold").innerHTML = `<defs>${clips}</defs><g transform="translate(0 115) scale(${k}) translate(0 ${-cy}) rotate(${180 * r} 0 114.5)">
    ${piece("B", body)}${flaps("B")}
    ${fold(81, a, a > .5 ? flaps("A") + top : top + flaps("A"))}
    ${fold(162, c, low)}
    ${a > .9 ? '<path d="M-80 81H80"/>' : ""}${c > .9 ? '<path d="M-80 162H80"/><path class="tab" d="M-13 95H13"/>' : ""}</g>`;
}
const poses = [
  [1, 1, 1, 1, 1.7, 107], // 5 closed
  [0, 1, 1, 1, 1.5, 76],  // 4
  [0, 0, 1, 1, 1.25, 115], // 3
  [0, 0, 0, 1, 1.25, 115], // 2
  [0, 0, 0, 0, 1.05, 115], // 1 heart
];
const tween = (from, to) => new Promise(done => {
  let start;
  const tick = now => {
    start ??= now;
    const t = Math.min(1, (now - start) / 900), e = t * t * (3 - 2 * t);
    draw(from.map((v, i) => v + (to[i] - v) * e));
    t < 1 ? requestAnimationFrame(tick) : setTimeout(done, 250);
  };
  requestAnimationFrame(tick);
});
// Each tap opens one flap
let busy = false, stage = 0;
const hint = () => $("step").textContent = stage ? "tap the next flap" : "tap the flap to open it";
async function openFlap() {
  if (busy || stage >= poses.length - 1) return;
  busy = true;
  $("env").classList.add("moving");
  await tween(poses[stage], poses[++stage]);
  if (stage < poses.length - 1) { hint(); busy = false; return; }
  $("step").textContent = "";
  $("env").classList.add("open");
  setTimeout(() => { $("letter").showModal(); $("letter").scrollTop = 0; busy = false; }, 1300);
}
$("env").onclick = openFlap;
$("close").onclick = () => $("letter").close();
// Closing the letter folds it back and starts the slideshow
$("letter").onclose = () => {
  $("env").classList.remove("open", "moving"); stage = 0; draw(poses[0]); hint();
  $("reel").hidden = false;
  slide(0); playReel();
  $("reel").scrollIntoView({ behavior: "smooth" });
};

// Slideshow of all the photos: moves by itself, tap to pause or play
let pic = 0, timer = null;
function slide(n) {
  pic = n % total;
  const card = $("slide"), n_ = pic;
  printCard(card, C.photos[n_], img => {
    img.src = C.photos[n_];
    img.alt = `Photo ${n_ + 1}`;
    card.querySelector("span").textContent = C.captions[n_] || "♡";
  });
}
const stopReel = () => { clearInterval(timer); timer = null; };
const playReel = () => { stopReel(); timer = setInterval(() => slide(pic + 1), 3000); };
$("slide").onclick = () => timer ? stopReel() : playReel();
draw(poses[0]);
hint();
lock();

history.scrollRestoration = "manual";
$("home").onclick = () => { scrollTo(0, 0); location.reload(); };

// Music starts when the heart is tapped
const song = $("song");
song.src = C.music;
song.volume = .5;
const play = () => song.play().catch(() => {});
$("enter").onclick = () => { play(); $("gate").classList.add("done"); };
play();
