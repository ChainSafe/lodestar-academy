function digitBits(digit) {
  return digit.toString(2).padStart(2, "0");
}

function secretName(pair, bit) {
  return "ABCDEFGH"[2 * pair + bit];
}

// Compressed FIPS 205 address at layer 0 and tree 0.
function addressHex(type, leaf, word2 = 0, word3 = 0) {
  const word = n => n.toString(16).padStart(8, "0");
  return "00".repeat(9) + type.toString(16).padStart(2, "0") + word(leaf) + word(word2) + word(word3);
}

/* The drawing keeps chain positions, one-time public keys and tree levels in one coordinate system. */
function createTree(trace, initialDigits, expandLeaf, onInspect, annotate) {
  const svg = document.getElementById("tree");
  const world = document.getElementById("world");
  const inspector = document.getElementById("inspector");
  const zoomOut = document.getElementById("zoom-out");
  const zoomIn = document.getElementById("zoom-in");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const NS = "http://www.w3.org/2000/svg";
  const classes = ["start", "hash1", "hash2", "hash3"];
  const styles = getComputedStyle(svg);
  const palette = Object.fromEntries([...classes, "leaf", "branch", "secret"].map(key => [key, styles.getPropertyValue("--" + key).trim()]));
  const nodes = new Map();
  let digits = initialDigits, failed = false, sample, showSigner, startIndex, reservation, showCache, role;
  let mode = "overview", introLeaf, first = 0, level = 0, altered = false, hashStep = 0, fullLeaf = null;
  let compact, overviewBox, stepBox, camera, animation, drag, dragged, selected;
  let wires, blocks, labels, actions, proposal, primer, figure, probabilities;

  function add(parent, tag, attrs, content) {
    const element = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    if (content !== undefined) element.textContent = content;
    parent.append(element);
    return element;
  }

  function label(x, y, content, kind = "", anchor = "start") {
    const text = add(labels, "text", {x, y, "text-anchor": anchor, class: "chart-label " + kind});
    if (Array.isArray(content)) return annotate(text, content);
    text.textContent = content;
    return text;
  }

  function wire(a, b, active, opacity = 1, type = "") {
    add(wires, "line", {x1: a.x, y1: a.y, x2: b.x, y2: b.y, opacity, class: "wire " + (active ? "active " : "") + type});
  }

  function shade(hex, amount) {
    const rgb = [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * amount));
    return "rgb(" + rgb.join(",") + ")";
  }

  function block({id, at, size, color, title, description, value, opacity = 1, mark = ""}) {
    const {x, y} = at;
    const w = size, d = w * .46, h = w * .64;
    const group = add(blocks, "g", {
      class: "node " + mark, transform: `translate(${x} ${y})`, opacity, role: "button",
      "aria-label": title + (primer || figure ? "" : value ? ". Inspect value" : ". Value unavailable"), "data-id": id, tabindex: -1
    });
    add(group, "title", {}, title);
    add(group, "rect", {x: -w * 1.32, y: -d - h / 2 - w * .3, width: w * 2.64, height: 2 * d + h + w * .6, fill: "transparent"});
    add(group, "ellipse", {class: "halo", cx: 0, cy: 1, rx: w * 1.36, ry: d + h / 2 + w * .36});
    const tile = add(group, "g", {transform: `translate(0 ${-h / 2})`, "pointer-events": "none"});
    const top = palette[color];
    add(tile, "path", {d: `M${-w} 0 0 ${d}v${h}l${-w} ${-d}Z`, fill: shade(top, .71)});
    add(tile, "path", {d: `M0 ${d} ${w} 0v${h}L0 ${d + h}Z`, fill: shade(top, .49)});
    add(tile, "path", {d: `M${-w} 0 0 ${-d} ${w} 0 0 ${d}Z`, fill: top});
    nodes.set(id, {group, title, description, value, color, visible: opacity > .5});
    return group;
  }

  function closeInspector() {
    if (selected) {
      nodes.get(selected)?.group.classList.remove("selected");
      onInspect(null);
    }
    selected = null;
    inspector.hidden = true;
  }

  function highlight(ids) {
    for (const group of world.querySelectorAll(".linked")) group.classList.remove("linked");
    for (const field of document.querySelectorAll("[data-key]")) field.classList.toggle("linked", ids.split(" ").includes(field.dataset.key));
    for (const id of ids.split(" ")) {
      if (id === "upper") wires.querySelectorAll(".elided").forEach(line => line.classList.add("linked"));
      if ((id === "leaf-614" || id === "leaf-615") && !nodes.has(id)) nodes.get("pair-307")?.group.classList.add("linked");
      const selector = {openings: ".opening", siblings: ".sibling", starts: '[data-id^="chain-"][data-id$="-0"]', ends: '[data-id^="chain-"][data-id$="-3"]'}[id];
      if (selector) {
        for (const group of blocks.querySelectorAll(selector)) group.classList.add("linked");
      } else nodes.get(id)?.group.classList.add("linked");
    }
  }

  function inspect(id, showInspector = true) {
    closeInspector();
    const node = nodes.get(id);
    if (!node) return;
    selected = id;
    node.group.classList.add("selected");
    for (const item of nodes.values()) item.group.setAttribute("tabindex", item === node ? "0" : "-1");
    document.getElementById("inspector-title").textContent = node.title;
    document.getElementById("inspector-description").textContent = node.description;
    const value = document.getElementById("inspector-value");
    value.hidden = !node.value;
    value.textContent = node.value || "";
    inspector.hidden = !showInspector;
    if (showInspector) {
      const viewport = svg.getBoundingClientRect();
      const position = node.group.getBoundingClientRect();
      inspector.classList.toggle("at-top", position.top > viewport.top + viewport.height / 2);
    }
    onInspect(id);
  }

  function chainOn(n, i, j) {
    if (mode === "overview") return true;
    if (mode === "intro") return n === introLeaf;
    if (n !== trace.e) return false;
    if (mode === "one-key") return true;
    if (mode === "addresses") return role === 0 ? j === 0 : role === 1 ? i === 0 && (j === 1 || j === 2) : role === 2 && j === 3;
    if (mode === "starts") return j === 0;
    if (mode === "chains") return i === first && (j === hashStep || j === hashStep + 1);
    if (mode === "join") return j === 3;
    if (mode === "open") return j <= digits[i];
    if (mode === "finish") return showSigner ? j <= digits[i] : j >= digits[i];
    if (["byte", "sum", "digest", "check", "signature"].includes(mode)) return j === digits[i];
    return mode === "reserve";
  }

  function drawChain(n, i, position, size) {
    const e = trace.e;
    const signing = mode === "open" || showSigner;
    const disclosed = !signing && ["signature", "sum", "check", "finish"].includes(mode);
    const digitsMode = signing || disclosed || ["byte", "digest"].includes(mode);
    for (let j = 0; j < 4; j++) {
      const on = chainOn(n, i, j);
      if (j < 3) {
        const edgeOn = on && chainOn(n, i, j + 1);
        wire(position(j), position(j + 1), mode !== "overview" && edgeOn, edgeOn ? .96 : digitsMode && fullLeaf === null ? .48 : .15);
        if (edgeOn && (mode === "chains" || mode === "addresses" || fullLeaf === null && ["one-key", "open", "finish"].includes(mode))) {
          const p = position(j);
          const mid = (p.y + position(j + 1).y) / 2;
          add(wires, "path", {d: `M${p.x - size * .3} ${mid + size * .16}l${size * .3} ${-size * .35} ${size * .3} ${size * .35}`, class: "wire active"});
        }
      }
      const opened = (digitsMode || mode === "one-key") && n === e && j === digits[i];
      const title = mode === "intro" ? ["Chain start", "First hash", "Second hash", "Chain end"][j] :
        mode === "one-key" || mode === "byte" ? `Chain ${i} · position ${j}` : `Leaf ${sample.index ?? n} · chain ${i} · position ${j}`;
      let description = j === 0 ? "One of 80 starting values derived together from the secret seed for this leaf." :
        `Hash position ${j - 1} using the address for this leaf, chain and step.`;
      const available = !failed && (!disclosed || j >= digits[i]);
      if (mode === "intro") {
        description = j === 0 ? "Each column starts with a secret. The example uses public test values." :
          j === 3 ? "The tops of these columns together determine the green leaf above." :
          "Each step up the column hashes the value below it.";
      } else if (mode === "one-key") {
        description = `Position ${j} encodes the pair ${digitBits(j)}. ` + (opened ? "This is the selected value." : "Choose those two bits to move the ring here.");
      } else if (failed) {
        description = mode === "digest" ? "This trial fails the sum test. The signer discards the digits without opening any chains." :
          "This input fails the sum test. The verifier stops before using the supplied openings.";
      } else if (mode === "byte" || mode === "signature") {
        description = `This position represents digit ${j}, or ${digitBits(j)} in binary. ` + (opened ?
          "The signer copies this node’s 20-byte value into the signature." : `The digest selects position ${digits[i]} on this chain.`);
        if (!available) description += " You cannot reach this earlier value by hashing the opening.";
        else if (mode === "signature" && !opened) description += " Hashing the opening forward gives this value.";
      } else if (!available) description = `The digest puts the opening at position ${digits[i]}. Hashing forward cannot recover this earlier value.`;
      else if (opened && signing) description = `The signer sends this 20-byte value at position ${j} on chain ${i}.`;
      else if (opened && mode === "digest") description = `The digest selects position ${digits[i]} on this chain. The signer can now compute this value.`;
      else if (opened) description = `The digest selects position ${digits[i]}. The signature supplies this 20-byte value.`;
      else if (disclosed) description = `The digest puts the opening at position ${digits[i]}. Anyone can hash forward from there to compute position ${j}.`;
      const value = sample.chains ? sample.chains[i][j - digits[i]] : trace.chains[n][i][j];
      block({id: `chain-${n}-${i}-${j}`, at: position(j), size, color: classes[j],
        title, description, value: available ? value : null, opacity: on ? 1 : ["one-key", "byte", "sum"].includes(mode) ? .52 : .22, mark: opened ? failed ? "opening invalid" : "opening" : ""});
    }
  }

  function drawExpandLink(n, p, halfWidth = 59) {
    const link = add(actions, "g", {class: "expand-link", role: "button", tabindex: 0,
      "aria-label": `Expand all ${digits.length} chains of leaf ${n}`, "data-expand": n, transform: `translate(${p.x} ${p.y})`});
    add(link, "rect", {x: -halfWidth - 5, y: -15, width: 2 * halfWidth + 10, height: 35, rx: 4, fill: "transparent"});
    add(link, "path", {d: `M${-halfWidth} -15v5H${halfWidth}v-5`, fill: "none"});
    add(link, "text", {x: 0, y: 12, "text-anchor": "middle"}, digits.length + " chains ↗");
    link.addEventListener("click", () => expandLeaf(n));
    link.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        expandLeaf(n);
      }
    });
  }

  function leafX(n) {
    return (compact ? [-144, 39, 163, 287] : [-282, -94, 94, 282])[n - trace.e];
  }

  function shortHex(value) {
    return value.slice(0, 6) + "…" + value.slice(-4);
  }

  function drawIntro() {
    overviewBox = stepBox = {left: 0, right: 440, top: 0, bottom: 308};
    const root = {x: 220, y: 24}, top = {x: 220, y: 83};
    wire(root, top, true, 1, "elided");
    block({id: "root", at: root, size: 22, color: "branch", title: "Published root",
      description: "The root commits to every one-time key. Both signatures must verify against this same value.", value: trace.root});
    label(254, 19, "Merkle root", "intro-label");
    label(254, 44, "Part of the public key", "intro-note");
    block({id: "trunk", at: top, size: 15, color: "branch", title: "Four leaves in view",
      description: "This node commits to the four one-time keys shown below. The full tree has over four billion leaves.", value: trace.fold[2]});

    const offsets = compact ? [-26, 26] : [-35, -18, 18, 35];
    const last = digits.length - 1;
    const indices = compact ? [0, last] : [0, 1, last - 1, last];
    for (let i = 0; i < 4; i++) {
      const n = trace.e + i, active = n === introLeaf, spent = n < introLeaf;
      const parent = {x: i < 2 ? 110 : 330, y: 126}, leaf = {x: 55 + i * 110, y: 173};
      if (i % 2 === 0) {
        wire(top, parent, i === 0, i === 0 ? 1 : .55);
        block({id: "pair-" + n / 2, at: parent, size: 14, color: "branch", title: "Parent of two one-time keys",
          description: "Hashing two children together gives their parent.", value: trace.pairs[n / 2], opacity: i === 0 ? 1 : .6});
      }
      wire(parent, leaf, active, active ? 1 : .55, active ? "join-wire" : "");
      const status = active ? "In use" : spent ? "Used" : "Unused";
      block({id: "leaf-" + n, at: leaf, size: 16, color: "leaf", title: "One-time key · " + status, value: trace.leaves[n],
        description: active ? "The signer uses this key for the selected message. A different message needs a fresh key." :
          spent ? "The signer already used this key for the first message. Its leaf stays in the tree." : "The signer can use this key for a future message.",
        opacity: active ? 1 : spent ? .3 : .65, mark: active ? "opening" : ""});
      indices.forEach((index, slot) => {
        const position = j => ({x: leaf.x + offsets[slot], y: 246 - 15 * j});
        wire(leaf, position(3), active, active ? 1 : .26, "join-wire");
        drawChain(n, index, position, compact ? 7 : 6);
      });
      label(leaf.x, 227, "···", "intro-label", "middle");
      label(leaf.x, 270, status, "intro-label", "middle").style.fill = active ? palette.leaf : spent ? palette.hash1 : "#b0bdcf";
      if (active || spent) label(leaf.x, 295, "Message " + (i + 1), "intro-note", "middle");
    }
    return [["branch", "Merkle node"], ["leaf", "One-time key"], ["ring", "In use"]];
  }

  function drawPrimer() {
    const preview = mode === "choose";
    const shift = 72;
    const root = {x: 0, y: 36};
    label(0, 0, "Published Merkle root", "callout", "middle");
    block({id: "commitment", at: root, size: 24, color: "branch", title: "Published Merkle root",
      description: "The root commits to all eight secrets before the signer chooses a message. Revealing a secret leaves this root unchanged."});
    const parent = (x, y, above) => {
      const at = {x, y};
      wire(at, above, false, .9);
      block({id: "branch-" + x, at, size: 15, color: "branch", title: "Merkle parent",
        description: "This hash commits to the leaves below it. Only the root needs to be published at the start."});
      return at;
    };
    const halves = [parent(-140, 97, root), parent(140, 97, root)];
    for (const [i, choice] of primer.bits.entries()) {
      const cx = (i - 1.5) * 140;
      const pair = parent(cx, 156, halves[Math.floor(i / 2)]);
      add(wires, "rect", {x: cx - 63, y: 190 + shift, width: 126, height: 97, rx: 10, class: "secret-pair"});
      for (const bit of [0, 1]) {
        const selected = choice === bit;
        const original = primer.message[i] === bit;
        const known = !preview && (original || primer.second?.[i] === bit);
        const name = secretName(i, bit);
        const at = {x: cx + (bit ? 33 : -33), y: 223 + shift};
        const id = "secret-" + (2 * i + bit);
        const hashId = "hash-" + (2 * i + bit);
        const hash = {x: at.x, y: 207};
        const supplied = primer.proof && !selected;
        wire(pair, hash, primer.proof || selected, .9, supplied ? "supplied" : "");
        wire(hash, at, selected, selected ? 1 : .24);
        block({id: hashId, at: hash, size: 14, color: "branch", title: (supplied ? "Proof hash of " : "Hash of ") + name,
          description: supplied ? "The proof supplies this leaf directly. Its secret stays hidden." :
            known ? "Compute this leaf by hashing the revealed secret " + name + "." : "This leaf commits to secret " + name + ". Its parent binds this choice to its place in the tree.",
          mark: supplied ? "sibling" : ""});
        label(at.x, 249, [["H", "Hash a secret", "Hashing the secret below produces this leaf.", hashId], "(",
          [name, "Secret " + name, `This secret encodes a ${bit} at bit ${i + 1}.`, id], ")"], "hash-name", "middle");
        const title = `Bit ${i + 1} · ${bit} · ${known ? "revealed value" : "hidden secret"} ${name}`;
        const group = block({id, at, size: 18, color: known ? original ? "hash1" : "hash2" : "secret",
          title, mark: selected ? "opening" : "",
          description: known ? `The ${original ? "first" : "second"} signature revealed ${name}. Anyone can now use it for a ${bit} in this position.` :
            `Only the signer knows this value. It would encode a ${bit} in position ${i + 1}.`});
        if (preview) {
          group.dataset.pick = 2 * i + bit;
          group.setAttribute("aria-pressed", String(selected));
          group.setAttribute("aria-label", `Set bit ${i + 1} to ${bit}`);
        }
        if (known) {
          add(group, "text", {class: "secret-letter", y: 5, "text-anchor": "middle"}, name);
        } else {
          add(group, "path", {class: "secret-lock", d: "M-4 -2v-3a4 4 0 0 1 8 0v3 M-6 -2h12v9h-12Z"});
        }
        label(at.x, 271 + shift, String(bit), selected ? "binary-label" : "micro", "middle");
      }
      label(cx, 314 + shift, "Bit " + (i + 1), "micro", "middle");
    }
    stepBox = {left: -287, top: -37, right: 287, bottom: 335 + shift};
    overviewBox = stepBox;
  }

  function drawOneKey() {
    stepBox = {left: -173, right: 173, top: 0, bottom: 242};
    const bits = digitBits(digits[0]);
    wire({x: -4, y: 12}, {x: -4, y: 230}, false, .5);
    label(-89, 23, "Toy model", "callout", "middle");
    label(81, 23, "WOTS", "callout", "middle");
    for (let i = 0; i < 2; i++) {
      const y = 88 + i * 80;
      label(-89, y - 30, `Bit ${i + 1} · ${bits[i]}`, "micro", "middle");
      for (let b = 0; b < 2; b++) {
        const at = {x: -89 + (b ? 31 : -31), y};
        const picked = b === Number(bits[i]);
        const name = secretName(i, b);
        const group = block({id: "secret-" + (2 * i + b), at, size: 17, color: picked ? "leaf" : "secret",
          title: `Bit ${i + 1} · ${b}`, mark: picked ? "opening" : "",
          description: picked ? `Reveal secret ${name} to encode ${b} at this bit.` : "The other choice stays hidden."});
        if (picked) add(group, "text", {class: "secret-letter", y: 5, "text-anchor": "middle"}, name);
        else add(group, "path", {class: "secret-lock", d: "M-4 -2v-3a4 4 0 0 1 8 0v3 M-6 -2h12v9h-12Z"});
        label(at.x, y + 32, String(b), "micro", "middle");
      }
    }
    const position = j => ({x: 51, y: 183 - 42 * j});
    drawChain(trace.e, 0, position, 14);
    for (let j = 0; j < 4; j++) {
      const node = `chain-${trace.e}-0-${j}`;
      const selected = digits[0] === j;
      label(82, position(j).y + 4, [
        [j, "Chain position", j === 0 ? "The secret start." : `Hash ${j} ${j === 1 ? "time" : "times"} from the start.`, node, trace.chains[trace.e][0][j]],
        " ", "=", " ", [digitBits(j), "Two-bit digit", `This pair selects position ${j}.`, node],
        ["₂", "Base two", "Read the two bits as a binary integer."]
      ], "digit-value" + (selected ? " revealed" : "")).style.fill = selected ? "#ffe096" : palette[classes[j]];
    }
    label(-89, 228, "Reveal two values", "callout", "middle");
    label(81, 228, "Reveal one value", "callout", "middle");
  }

  // Mirror the lesson choices on the diagram. The lesson provides the keyboard controls.
  function choiceArea(name, index, x, y, width, height) {
    const area = add(actions, "rect", {class: "choice-area", x, y, width, height, rx: 2, "aria-hidden": "true"});
    area.addEventListener("click", () => document.querySelector(`#lesson [data-${name}="${index}"]`).click());
  }

  function drawInputs() {
    stepBox = {left: -184, right: 184, top: 0, bottom: 246};
    const fields = [
      ["randomizer", "R", "Randomizer", "hash1", sample.randomizer, "The signer varies these bytes to search for a digest."],
      ["parameter", "P", "Public parameter", "branch", trace.parameter, "This is the second half of the public key."],
      ["root", "root", "Merkle root", "branch", trace.root, "The root comes first in the public key and after the parameter in this hash."],
      ["message", "M′", "Framed message", "leaf", trace.frame + trace.message, "The 20-byte scheme prefix and the 40-byte message."],
      ["leaf-" + trace.e, "e", "Leaf index", "hash2", trace.e.toString(16).padStart(8, "0"), "The leaf index occupies four big-endian bytes."]
    ];
    fields.forEach(([id, symbol, title, color, value, description], i) => {
      const x = (i - 2) * 68, at = {x, y: 41};
      label(x, 18, [symbol], "callout", "middle");
      block({id, at, size: 13, color, title, value, description});
      label(x, 67, `${value.length / 2} B`, "hash-name", "middle").style.fill = palette[color];
      wire({x, y: 72}, {x: x * .4, y: 88}, false, .85);
    });
    add(wires, "rect", {x: -76, y: 87, width: 152, height: 27, rx: 6, fill: "#30364a", stroke: "#9484bd"});
    label(0, 105, ["Keccak-256"], "digest-label", "middle");
    wire({x: 0, y: 114}, {x: 0, y: 132}, false);
    const selected = first / 4;
    sample.digest.match(/../g).forEach((byte, i) => {
      const x = (i % 16 - 7.5) * 21, y = i < 16 ? 143 : 166;
      const kept = i < sample.bytes.length;
      if (kept) choiceArea("byte", i, x - 10, y - 10, 20, 20);
      add(wires, "rect", {x: x - 10, y: y - 10, width: 20, height: 20, rx: 2,
        fill: i === selected ? "#ffdb8c" : kept ? "#274740" : "#242e39"});
      label(x, y + 4, byte, "octet", "middle").style.fill = i === selected ? "#21231f" : kept ? "#a7f5d1" : "#93a1b3";
    });
    label(0, 199, `Byte ${selected} · chains ${first} to ${first + 3}`, "micro", "middle");
    digits.slice(first, first + 4).forEach((d, i) => {
      const pair = [digitBits(d), `Chain ${first + i}`, `These two bits select position ${d} on chain ${first + i}.`];
      label((i - 1.5) * 50, 229, [pair], "binary-label", "middle").style.fill = palette[classes[d]];
    });
  }

  function drawAddresses() {
    stepBox = {left: -172, right: 172, top: 0, bottom: 272};
    const leaf = {x: 28, y: 84}, sibling = {x: 128, y: 84}, parent = {x: 78, y: 29};
    const alpha = active => active ? 1 : .32;
    const names = ["Chain starts", "Chain step", "Chain join", "Parent"];
    [239, 168, 85, 29].forEach((y, i) => {
      choiceArea("role", i, -165, y - 22, 115, 43);
      const color = i === role ? "#ffdb8c" : "#a8b5c5";
      label(-154, y - 7, names[i], "callout").style.fill = color;
      label(-154, y + 15, i === 0 ? "SHAKE256" : "Keccak-256", "micro").style.fill = color;
      if (role === i) add(wires, "path", {d: `M-164 ${y - 16} v32`, stroke: color, "stroke-width": 2});
    });
    for (const at of [leaf, sibling]) wire(at, parent, role === 3, alpha(role === 3));
    block({id: "pair-306", at: parent, size: 16, color: "branch", title: "Height 1 · node 306",
      description: "Type 2 addresses the parent of leaves 612 and 613.", value: trace.fold[1], opacity: alpha(role === 3)});
    block({id: "leaf-613", at: sibling, size: 14, color: "leaf", title: "Leaf 613", description: "The second input to the parent hash.", value: trace.siblings[0], opacity: alpha(role === 3)});
    block({id: "leaf-612", at: leaf, size: 14, color: "leaf", title: "Leaf 612", description: "Type 1 addresses the join of 80 chain ends.", value: trace.fold[0], opacity: alpha(role >= 2)});
    label(49, 22, "306", "micro", "end");
    for (const [x, text] of [[leaf.x, "612"], [sibling.x, "613"]]) label(x, 62, text, "micro", "middle");
    for (const [i, x] of [[0, -26], [1, 13], [79, 82]]) {
      const position = j => ({x, y: 233 - j * 35});
      wire(position(3), leaf, role === 2, alpha(role === 2), "join-wire");
      drawChain(trace.e, i, position, 11);
      label(x, 261, String(i), "micro", "middle");
    }
    for (let j = 0; j <= 3; j++) label(47, 237 - j * 35, "···", "omission", "middle");
  }

  function drawChange(x, from, to) {
    const forward = to < from;
    const end = to + (forward ? 3 : -3);
    const arrow = add(labels, "g", {class: forward ? "advance" : "blocked", transform: `translate(${x} 0)`});
    add(arrow, "path", {d: `M16 ${from} H20 V${end} H14 m3 -3 l-3 3 3 3`});
    if (forward) add(arrow, "ellipse", {cx: 0, cy: to, rx: 12, ry: 10});
    else add(arrow, "path", {d: `M-7 ${to - 7} l14 14 m-14 0 l14 -14`});
  }

  function drawDigestByte() {
    const n = trace.e, x = leafX(n), y = 235 + x * .075;
    const tight = svg.clientWidth < 385 || svg.clientHeight < 255;
    const digitX = x - 134, bitsX = x - 94;
    const columnX = column => x - 54 + column * 54;
    const rowY = digit => y + (3 - digit) * 32;
    label(digitX, y - 25, tight ? "Pos" : "Digit", "micro", "middle");
    label(bitsX, y - 25, "Bits", "micro", "middle");
    for (let j = 0; j < 4; j++) {
      label(digitX, rowY(j) + 4, String(j), "callout", "middle");
      label(bitsX, rowY(j) + 4, digitBits(j), "binary-label", "middle").style.fill = palette[classes[j]];
    }
    const work = mode === "open" || mode === "finish";
    const four = digits.slice(first, first + 4);
    const verifying = mode === "finish" && !showSigner;
    const hashes = four.map(d => verifying ? 3 - d : d);
    const trial = proposal && proposal.values.some((d, i) => d !== four[i]);
    label(x - 85, y + 127, work ? "Hashes" : trial ? "Proposed" : "Selected", "micro", "end");
    for (let col = 0; col < 4; col++) {
      const i = first + col, digit = digits[i], cx = columnX(col);
      label(cx, y - 25, (tight ? "Ch " : "Chain ") + i, "micro", "middle");
      drawChain(n, i, j => ({x: cx, y: rowY(j)}), 10);
      const value = proposal ? proposal.values[col] : digit;
      if (value !== digit) drawChange(cx, rowY(digit), rowY(value));
      const entry = work ? hashes[col] : proposal ? value : digitBits(digit);
      const note = work ? `${verifying ? "The verifier starts at the opening" : "The signer starts at the secret"} and follows ${entry} ${entry === 1 ? "arrow" : "arrows"} on chain ${i}.` :
        `The pair ${digitBits(value)} selects position ${value} on chain ${i}.`;
      label(cx, y + 127, [[entry, work ? "Hash count" : "Selected digit", note, `chain-${n}-${i}-${value}`]], "binary-label", "middle").style.fill = palette[classes[value]];
    }
    const left = columnX(0), right = columnX(3);
    add(wires, "path", {class: "group-bracket", d: `M${left} ${y + 135}v4H${right}v-4`});
    const offset = first / 4;
    const binary = four.map(digitBits).join("");
    const hex = parseInt(binary, 2).toString(16).padStart(2, "0");
    let result = ["Digest byte ", [offset, "Byte index", `Byte ${offset} selects a position on each of chains ${first} to ${first + 3}.`, "openings"], " ", "=", " ",
      ["0x" + hex, "Digest byte in hexadecimal", `Read the four pairs left to right. The bits ${binary} give the byte 0x${hex}.`, "openings"]];
    if (work) {
      const total = hashes.reduce((a, b) => a + b);
      result = [verifying ? "Verifier · " : "Signer · ", [total, "Steps on these four chains", "Add the four hash counts shown just above the bracket."], total === 1 ? " chain step" : " chain steps"];
    }
    if (proposal) result = ["Sum of ", "80", " digits ", "=", " ", [proposal.total, "Proposed sum", "Add the four digits in this view to the fixed sum of " + proposal.other + " for the other 76 chains."]];
    if (trial && proposal.total === trace.target) result = ["Sum ", [proposal.total, "Proposed sum", "Reaching the original total would require an earlier value."], " · missing value"];
    label((left + right) / 2, y + 158, result, "byte-result" + (failed || trial ? " changed" : ""), "middle");
    stepBox = {left: x - 152, right: x + 137, top: y - 44, bottom: y + 176};
  }

  function drawWholeLeaf(n) {
    // Wrap the chain-index axis. Every row's wire connects to the same hash of all the ends.
    const perRow = svg.clientWidth > 650 && svg.clientHeight < 370 ? 40 : 20;
    const count = trace.chains[n].length, rows = count / perRow;
    const width = 240, unit = width / svg.clientWidth, height = svg.clientHeight * unit;
    const cx = leafX(n), top = 208 + cx * .075;
    const left = cx - width / 2, right = left + width;
    stepBox = {left, right, top, bottom: top + height};
    const margin = Math.min(30, svg.clientWidth * .045) * unit;
    const railX = left + margin;
    const groupsLeft = railX + 9 * unit;
    const groupWidth = (right - margin - groupsLeft) / (perRow / 4);
    const pitch = groupWidth / 4.7;
    const x = column => groupsLeft + (Math.floor(column / 4) + .5) * groupWidth + (column % 4 - 1.5) * pitch;
    const leaf = {x: cx, y: top + 15 * unit};
    const firstRail = top + 37 * unit;
    const rowHeight = (stepBox.bottom - firstRail - 5 * unit) / rows;
    const brackets = rowHeight >= 56 * unit;
    const step = (rowHeight - (brackets ? 18 : 14) * unit) / 4.6;
    const size = Math.min(pitch * .34, step * .44);
    const join = ["overview", "join", "finish", "reserve"].includes(mode);
    const edge = (a, b) => wire(a, b, join, join ? .77 : .26, "join-wire");
    edge(leaf, {x: cx, y: firstRail});
    edge({x: railX, y: firstRail}, {x: railX, y: firstRail + (rows - 1) * rowHeight});
    block({id: "leaf-" + n, at: leaf, size: 14 * unit, color: "leaf", title: `Leaf ${sample.index ?? n} · chain join`,
      description: failed ? "The digit sum misses the target. No leaf is computed." : `Hash the ${count} chain ends together in order to get this one-time public key.`, value: failed ? null : sample.fold?.[0] || trace.leaves[n]});
    label(cx + 23 * unit, leaf.y + 4 * unit, "Leaf " + (sample.index ?? n), "callout");
    if (join) label(cx - 23 * unit, leaf.y + 4 * unit, "80 ends · one hash", "micro", "end");
    for (let row = 0; row < rows; row++) {
      const railY = firstRail + row * rowHeight;
      const length = Math.min(perRow, count - row * perRow);
      edge({x: railX, y: railY}, {x: x(length - 1), y: railY});
      for (let col = 0; col < length; col++) {
        const i = row * perRow + col;
        const position = j => ({x: x(col), y: railY + (.8 + 3 - j) * step});
        edge(position(3), {x: x(col), y: railY});
        drawChain(n, i, position, size);
        if (col % 4 === 0) {
          const last = Math.min(col + 3, length - 1);
          const labelY = railY + rowHeight - (brackets ? 8 : 6) * unit;
          if (brackets) add(wires, "path", {class: "group-bracket", d: `M${x(col)} ${labelY - 12 * unit}v${3 * unit}H${x(last)}v${-3 * unit}`});
          const range = [i, row * perRow + last].join(svg.clientWidth < 380 ? "…" : " to ");
          label((x(col) + x(last)) / 2, labelY + 3 * unit, range, "range", "middle").dataset.group = i / 4;
        }
      }
    }
  }

  function drawTree() {
    const e = trace.e;
    const point = (x, y) => ({x, y: y + x * .075});
    const root = point(0, -50), cached = point(0, 20), trunk = point(0, 88);
    const pair = i => point(compact && i === 307 ? 145 : (leafX(i * 2) + leafX(i * 2 + 1)) / 2, 145);
    const leaf = n => point(leafX(n), 210);
    const all = mode === "overview";
    const offsets = all ? (compact ? [-43, 43] : [-56, -28, 28, 56]) : [-42, -14, 14, 42];
    const at = (n, slot, j) => point(leafX(n) + offsets[slot], 362 - j * 33);
    const route = ["path", "compare"].includes(mode);
    const compare = mode === "compare";
    const folded = sample.fold || trace.fold;
    const changed = altered ? " changed" : "";
    const reserve = mode === "reserve";
    const upper = route || mode === "merkle" || reserve;
    const focused = !all && !upper;
    const activeOpacity = on => on ? 1 : .18;

    const upperOn = all || upper;
    wire(root, showCache ? cached : trunk, upper, activeOpacity(upperOn), "elided" + changed);
    if (showCache) wire(cached, trunk, upper, activeOpacity(upperOn), "elided" + changed);
    block({id: "root", at: root, size: 26, color: "branch", title: compare ? "Candidate root" : "Published Merkle root",
      description: compare ? "The value the verifier reaches after hashing all 32 parents." : "The level-32 node. Its 20 bytes come first in the public key.", value: folded[32], opacity: activeOpacity(upperOn), mark: changed});
    if (compare) {
      const published = {x: root.x + (compact ? 176 : 144), y: root.y};
      block({id: "published", at: published, size: 26, color: "branch", title: "Published root",
        description: "The verifier reads these 20 bytes from the trusted public key.", value: trace.root});
      label(root.x, root.y - 69, "Candidate", "callout", "middle");
      label(published.x, published.y - 69, "Published", "callout", "middle");
      label(root.x, root.y - 33, shortHex(folded[32]), "value-preview" + changed, "middle");
      label(published.x, published.y - 33, shortHex(trace.root), "value-preview", "middle");
      label((root.x + published.x) / 2, root.y + 4, [altered ? ["≠", "Different roots", "The candidate differs from the published root. Verification fails.", "root published"] :
        ["=", "Equal roots", "The candidate matches the published root in all 20 bytes.", "root published"]], "byte-result" + changed, "middle");
    }
    if (showCache) block({id: "cached", at: cached, size: 19, color: "branch", title: "Height 10 · node 0",
      description: "The signer caches this level and all levels above it. Lower nodes can be recomputed from the seed.", value: folded[trace.cached], opacity: activeOpacity(upperOn), mark: changed});
    block({id: "trunk", at: trunk, size: 19, color: "branch", title: "Height 2 · node 153",
      description: "The four leaves from 612 through 615 meet here. Eight more hashes reach height 10.", value: folded[2], opacity: activeOpacity(upperOn), mark: changed});
    if (upperOn) {
      if (!compare) label(root.x + 37, root.y + 3, "Merkle root", "callout");
      if (all && !compact) label(root.x - 37, root.y + 3, ["2", ["³²", "Tree height", "There are 32 binary choices from the root to a leaf."], " leaf positions"], "micro", "end");
      if (showCache) {
        label(-35, -12, route ? "22 siblings" : "22 levels", "micro", "end");
        label(-35, 60, route ? "8 siblings" : "8 levels", "micro", "end");
        label(-35, cached.y + 4, "Height 10", "micro", "end");
      } else label(-20, cached.y + 4, route ? "30 more siblings" : "30 more levels", "micro", "end");
      if (!compact) label(trunk.x + 29, trunk.y + 3, "Height 2", "micro");
    }

    for (let i = 306; i <= 307; i++) {
      const isSibling = route && i !== Math.floor(e / 2);
      wire(pair(i), trunk, upper, activeOpacity(upperOn), isSibling ? "" : changed);
      block({id: "pair-" + i, at: pair(i), size: 17, color: "branch", title: "Level 1 · node " + i,
        description: `Hash the leaves at indices ${2 * i} and ${2 * i + 1}, in that order.`,
        value: i === Math.floor(e / 2) ? folded[1] : trace.pairs[i], opacity: activeOpacity(upperOn), mark: isSibling ? "sibling" : changed});
      if (isSibling) label(pair(i).x, pair(i).y - (compact ? 29 : 22), ["Sibling ", ["π", "Supplied sibling", "The second sibling is the parent of leaves 614 and 615.", "pair-307", trace.siblings[1]],
        ["₁", "Height 1", "This sibling is one level above the leaves.", "pair-307"]], "callout", "middle");
      else if (compact && i === 307 && upperOn) label(pair(i).x, pair(i).y - 31, "614, 615", "micro", "middle");
    }

    for (let n = e; n < e + (compact ? 2 : 4); n++) {
      const isSibling = route && n === (e ^ 1);
      const activeLeaf = all || mode === "merkle" || reserve || n === e && (route || mode === "join") || isSibling;
      const activePairWire = upper && (mode === "merkle" || reserve || n === e || isSibling);
      const changedSibling = sample.sibling && isSibling;
      const changedLeaf = n === e && folded[0] !== trace.leaves[n];
      const diff = changedSibling || changedLeaf ? " changed" : "";
      wire(leaf(n), pair(Math.floor(n / 2)), activePairWire, activeOpacity(all || activePairWire), diff);
      const leafAvailable = !compare || n === e || isSibling;
      let leafDescription = "Hash all 80 ends in chain order to get this one-time public key.";
      if (!leafAvailable) leafDescription = "The signature supplies the parent of leaves 614 and 615. The verifier receives neither of those two leaves individually.";
      else if (compare && isSibling) leafDescription = "The signature supplies this leaf as the first sibling on the path.";
      if (changedSibling) leafDescription = "The first byte of this supplied sibling has its low bit flipped.";
      block({id: "leaf-" + n, at: leaf(n), size: 18, color: "leaf", title: changedSibling ? "Altered first sibling" : "Leaf " + n + " · chain join",
        description: leafDescription, value: leafAvailable ? (changedSibling ? sample.sibling : n === e ? folded[0] : trace.leaves[n]) : null,
        opacity: activeOpacity(activeLeaf), mark: (isSibling ? "sibling" : "") + diff});
      if (activeLeaf || upper) {
        const text = isSibling ? [changedSibling ? "Altered " : "Sibling ",
          ["π", "Supplied sibling", changedSibling ? "The low bit of the first byte has been flipped." : "The first sibling is leaf 613, to the right of leaf 612.", "leaf-613", changedSibling ? trace.alteredSibling : trace.siblings[0]],
          ["₀", "Height 0", "The sibling list starts at leaf height.", "leaf-613"]] : "Leaf " + n;
        label(leaf(n).x, leaf(n).y + (upper ? compact ? 52 : 38 : compact ? -31 : -25), text, "callout" + diff, "middle");
        if (reserve) {
          const next = reservation ? e + 1 : e;
          const status = n < next ? "Spent" : n === next ? "Next free" : "Available";
          label(leaf(n).x, leaf(n).y + (compact ? 88 : 62), status, "micro", "middle").style.fill = status === "Spent" ? "#ffd68f" : palette.leaf;
        }
      }
      if (upper || (focused && n !== e)) continue;
      const indices = all ? (compact ? [0, digits.length - 1] : [0, 1, digits.length - 2, digits.length - 1]) :
        [first, first + 1, first + 2, first + 3];
      for (const [slot, i] of indices.entries()) {
        const joinOn = mode === "join";
        wire(at(n, slot, 3), leaf(n), joinOn, all || joinOn ? .95 : .19, "join-wire");
        drawChain(n, i, j => at(n, slot, j), 10.8);
        const p = at(n, slot, 0);
        label(p.x, p.y + (all ? compact ? 39 : 28 : 22), String(i), "micro", "middle");
      }
      if (all) {
        for (const j of compact ? [1.5] : [0, 1, 2, 3]) {
          const p = point(leafX(n), 362 - j * 33);
          label(p.x, p.y + 3, "···", "omission", "middle");
        }
        drawExpandLink(n, point(leafX(n), compact ? 439 : 414), compact ? 46 : 59);
        continue;
      }
    }
    if (focused) {
      for (let j = 0; j < 4; j++) {
        const p = at(e, 3, j);
        if (first + 4 < digits.length) label(p.x + 20, p.y + 3, "···", "omission", "middle");
        if (first > 0) {
          const left = at(e, 0, j);
          label(left.x - 20, left.y + 3, "···", "omission", "middle");
        }
        label(p.x + 33, p.y + 3, ["Start", "Hash 1", "Hash 2", "Hash 3"][j], "micro");
      }
    } else if (all && svg.clientWidth >= 710) {
      const p = at(e, 0, 0);
      label(p.x - 18, p.y + 3, "Start", "micro", "end");
      const tip = at(e, 0, 3);
      label(tip.x - 18, tip.y + 3, "End", "micro", "end");
    }
    const bounds = (left, top, right, bottom) => ({left, top, right, bottom});
    const focusX = leafX(e), tilt = focusX * .075;
    if (upper) stepBox = bounds(compact ? -224 : -340, compare ? -158 : -90, compact ? 230 : 352, reserve ? 328 : 294);
    else if (focused) {
      const top = mode === "join" || mode === "reserve" ? 173 : 235;
      stepBox = bounds(focusX - 100, top + tilt, focusX + 140, 402 + tilt);
    } else stepBox = overviewBox;
  }

  function drawFold() {
    stepBox = {left: -181, top: -5, right: 181, bottom: 276};
    const index = trace.e >>> level;
    const folded = sample.fold || trace.fold;
    const siblingValue = level === 0 && sample.sibling || trace.siblings[level];
    const changed = position => folded[position] !== trace.fold[position] ? " changed" : "";
    const parent = {x: 0, y: 49};
    const address = addressHex(2, 0, level + 1, index >>> 1);
    label(0, 16, level === 31 ? "Candidate root" : `Height ${level + 1} · node ${index >>> 1}`, "callout", "middle");
    block({id: "parent", at: parent, size: 20, color: "branch", title: `Height ${level + 1} · node ${index >>> 1}`,
      description: "The first 20 bytes of the hash of the four fields below.", value: folded[level + 1], mark: changed(level + 1)});
    label(0, 82, shortHex(folded[level + 1]), "value-preview" + changed(level + 1), "middle");
    const current = ["V", "Reconstructed node", "A value already computed by the verifier.", "current", folded[level]];
    const sibling = ["π", "Supplied sibling", `Sibling ${level} is a 20-byte slice of the signature.`, "sibling", siblingValue];
    const children = index & 1 ? [sibling, current] : [current, sibling];
    const fields = [
      ["P", "Public parameter", "The same prefix is used at every height.", "parameter", trace.parameter],
      ["A", "Parent address", `Type 2, height ${level + 1}, node ${index >>> 1}.`, "parent", address],
      ...children
    ];
    label(0, 110, ["Keccak-256"], "digest-label", "middle");
    let left = -164;
    for (const [i, field] of fields.entries()) {
      const size = field[4].length / 2;
      const width = size * 4, cx = left + width / 2;
      const color = i === 0 ? palette.hash2 : i === 1 ? palette.hash1 : field === current ? palette.leaf : palette.branch;
      wire({x: cx, y: 132}, {x: cx * .3, y: 116}, false);
      add(wires, "rect", {"data-key": field[3], x: left + 1, y: 132, width: width - 2, height: 44, rx: 4, stroke: color, fill: color, "fill-opacity": .11});
      label(cx, 148, [field], "binary-label", "middle").style.fill = color;
      label(cx, 170, size + " B", "micro", "middle");
      left += width;
    }
    for (const [i, input] of children.entries()) {
      const supplied = input === sibling;
      const at = {x: i ? 86 : -86, y: 210};
      wire({x: i ? 124 : 44, y: 176}, at, true);
      block({id: input[3], at, size: 17, color: level === 0 ? "leaf" : "branch",
        title: `Height ${level} · node ${supplied ? index ^ 1 : index}`, description: input[2], value: input[4],
        mark: supplied ? "sibling" + (sample.sibling && !level ? " changed" : "") : changed(level)});
      label(at.x, 242, supplied ? `Sibling ${level}` : "Reconstructed", "callout", "middle");
      label(at.x, 262, shortHex(input[4]), "value-preview" + (supplied ? "" : changed(level)), "middle");
    }
  }

  function fitted(box) {
    const aspect = svg.clientWidth / Math.max(1, svg.clientHeight);
    return {x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2, w: Math.max(box.right - box.left, (box.bottom - box.top) * aspect)};
  }

  function paint(view) {
    camera = view;
    const width = Math.max(1, svg.clientWidth);
    const h = view.w * svg.clientHeight / width;
    svg.setAttribute("viewBox", [view.x - view.w / 2, view.y - h / 2, view.w, h].join(" "));
    svg.style.setProperty("--world-px", (view.w / width) + "px");
    const scale = fitted(fullLeaf === null ? overviewBox : stepBox).w / view.w;
    document.getElementById("zoom").textContent = Math.round(scale * 100) + "%";
    zoomIn.disabled = scale >= 6.99;
    zoomOut.disabled = scale <= .501;
  }

  function move(view, animate = true) {
    cancelAnimationFrame(animation);
    if (!camera || !animate || reducedMotion.matches) return paint(view);
    const start = performance.now(), from = camera;
    function frame(now) {
      const t = Math.min(1, (now - start) / 480);
      const f = 1 - (1 - t) ** 3;
      paint({x: from.x + (view.x - from.x) * f, y: from.y + (view.y - from.y) * f, w: from.w + (view.w - from.w) * f});
      if (t < 1) animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }

  function legend(sceneKeys) {
    const colors = new Set([...nodes.values()].filter(node => node.visible || classes.includes(node.color) || mode === "addresses").map(node => node.color));
    const items = [];
    function key(style, text) {
      items.push(`<li><i class="swatch ${style}"></i>${text}</li>`);
    }
    if (sceneKeys) {
      for (const [style, text] of sceneKeys) key(style, text);
      document.getElementById("chain-legend").innerHTML = items.join("");
      return;
    }
    if (mode === "inputs") {
      key("hash1", "Randomizer");
      key("branch", "Public key");
      key("leaf", "Message");
      key("hash2", "Index");
      document.getElementById("chain-legend").innerHTML = items.join("");
      return;
    }
    classes.forEach((name, j) => {
      if (colors.has(name)) key(name, j ? "Hash " + j : "Chain start");
    });
    if (colors.has("leaf")) key("leaf", mode === "one-key" ? "Toy reveal" : mode === "join" ? "Chain join" : "One-time key");
    if (colors.has("branch")) key("branch", "Merkle node");
    if (failed) key("ring dashed error", "Rejected");
    else if (blocks.querySelector(".opening")) key("ring", ["digest", "one-key", "byte"].includes(mode) ? "Selected" : "Opening");
    if (blocks.querySelector(".sibling")) key("ring dashed", "Sibling");
    if (blocks.querySelector(".changed")) key("ring error", "Changed");
    if (proposal && labels.querySelector(".blocked")) key("cross", "Missing");
    document.getElementById("chain-legend").innerHTML = items.join("");
  }

  function draw(animate = true, keepView = false) {
    if (!svg.clientWidth || !svg.clientHeight) return;
    const opening = nodes.get(selected)?.group.classList.contains("opening") ? selected : null;
    closeInspector();
    compact = svg.clientWidth < 510;
    nodes.clear();
    world.replaceChildren();
    wires = add(world, "g", {"aria-hidden": "true"});
    blocks = add(world, "g", {});
    labels = add(world, "g", {});
    actions = add(world, "g", {});
    overviewBox = {left: compact ? -226 : -401, top: -90, right: compact ? 226 : 380, bottom: 473};
    svg.classList.toggle("whole-leaf", fullLeaf !== null);
    let sceneKeys;
    if (mode === "intro") sceneKeys = drawIntro();
    else if (figure) {
      overviewBox = stepBox = {left: 0, right: 380, top: 0, bottom: 268};
      sceneKeys = drawQuizScene(figure, {block, wire, label, add, wires, labels, palette, classes, trace, digits, probabilities});
    } else if (primer) drawPrimer();
    else if (fullLeaf !== null) drawWholeLeaf(fullLeaf);
    else if (mode === "one-key") drawOneKey();
    else if (mode === "inputs") drawInputs();
    else if (mode === "addresses") drawAddresses();
    else if (["byte", "sum", "digest", "check", "open", "finish"].includes(mode)) drawDigestByte();
    else if (mode === "fold") drawFold();
    else drawTree();
    if (!primer) legend(sceneKeys);
    svg.classList.toggle("show-openings", blocks.querySelector(".opening") !== null);
    const firstNode = [...nodes.values()].find(node => node.visible);
    firstNode?.group.setAttribute("tabindex", "0");
    if (["signature", "byte", "open", "finish"].includes(mode)) {
      const keep = nodes.get(opening)?.group.classList.contains("opening");
      inspect(keep ? opening : `chain-${trace.e}-${first}-${digits[first]}`, false);
    }
    if (mode === "starts") inspect(`chain-${trace.e}-${startIndex}-0`, false);
    move(keepView && camera ? camera : fitted(stepBox), animate);
  }

  function zoom(factor, clientX, clientY) {
    if (!camera) return;
    const base = fitted(fullLeaf === null ? overviewBox : stepBox).w;
    const w = Math.max(base / 7, Math.min(base * 2, camera.w / factor));
    const rect = svg.getBoundingClientRect();
    const dx = clientX === undefined ? 0 : (clientX - rect.left - rect.width / 2) / rect.width;
    const dy = clientY === undefined ? 0 : (clientY - rect.top - rect.height / 2) / rect.width;
    move({x: camera.x + dx * (camera.w - w), y: camera.y + dy * (camera.w - w), w}, clientX === undefined);
  }

  zoomIn.addEventListener("click", () => zoom(1.3));
  zoomOut.addEventListener("click", () => zoom(1 / 1.3));
  document.getElementById("fit").addEventListener("click", () => move(fitted(stepBox)));
  document.getElementById("close-inspector").addEventListener("click", () => {
    nodes.get(selected)?.group.focus({preventScroll: true});
    closeInspector();
  });
  svg.addEventListener("wheel", event => {
    event.preventDefault();
    zoom(Math.exp(-Math.sign(event.deltaY) * .13), event.clientX, event.clientY);
  }, {passive: false});
  svg.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary || event.target.closest(".expand-link, .choice-area, [data-tip]")) return;
    cancelAnimationFrame(animation);
    dragged = false;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, camera};
    (event.target.closest(".node") || svg).setPointerCapture(event.pointerId);
  });
  svg.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!dragged && Math.hypot(dx, dy) < 4) return;
    dragged = true;
    svg.classList.add("grabbing");
    const k = drag.camera.w / svg.clientWidth;
    paint({x: drag.camera.x - dx * k, y: drag.camera.y - dy * k, w: drag.camera.w});
  });
  svg.addEventListener("lostpointercapture", () => { drag = null; svg.classList.remove("grabbing"); });
  function activate(group) {
    if (group.dataset.pick !== undefined) {
      const focused = document.activeElement === group;
      primer.pickSecret(Number(group.dataset.pick));
      if (focused) nodes.get(group.dataset.id).group.focus({preventScroll: true});
    } else inspect(group.dataset.id);
  }
  svg.addEventListener("click", event => {
    if ((event.detail && dragged) || event.target.closest(".expand-link, .choice-area, [data-tip]")) return;
    const node = event.target.closest(".node");
    if (node) activate(node);
    else closeInspector();
  });
  svg.addEventListener("keydown", event => {
    const group = event.target.closest(".node");
    if (!group) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate(group);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const choices = [...nodes.values()].filter(node => node.visible);
      const i = choices.findIndex(node => node.group === group);
      const next = choices[(i + (event.key === "ArrowDown" ? 1 : choices.length - 1)) % choices.length].group;
      group.setAttribute("tabindex", "-1");
      next.setAttribute("tabindex", "0");
      next.focus({preventScroll: true});
      inspect(next.dataset.id);
    }
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeInspector(); });
  const observer = new ResizeObserver(() => draw(false));
  observer.observe(svg);

  function update(scene, options, animate) {
    const {start, pathLevel, step, leaf} = options;
    const keepView = mode === "intro" && scene === mode || primer && scene === mode && primer.proof === options.primer.proof ||
      figure && figure.id === options.figure?.id;
    introLeaf = options.introLeaf;
    figure = options.figure;
    probabilities = options.probabilities;
    mode = scene;
    first = start;
    level = pathLevel;
    sample = options.sample;
    showSigner = options.showSigner;
    showCache = options.showCache;
    reservation = options.reservation;
    startIndex = options.startIndex;
    altered = !!sample.fold;
    hashStep = step;
    digits = scene === "one-key" ? [options.demoDigit] : sample.digits;
    role = options.role;
    failed = options.failed;
    fullLeaf = leaf;
    proposal = options.proposal;
    primer = options.primer;
    draw(animate, keepView);
  }
  return {update, inspect, highlight};
}
