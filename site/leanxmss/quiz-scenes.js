// Share the walkthrough's nodes, inspector and camera. Only the supplied facts are visible before grading.
function drawQuizScene(figure, {block, wire, label, add, wires, labels, palette, classes, trace, digits, probabilities}) {
  const {id, done, sequence, showAttempt} = figure;
  const gold = "#ffda93", mint = "#97edcc", red = "#ff9da4", muted = "#b0bdcf";
  const first = [1, 3, 1, 3], second = [2, 2, 3, 1];
  const x = i => 82 + 76 * i;
  const key = [["start", "Start"], ["hash1", "Hash 1"], ["hash2", "Hash 2"], ["hash3", "Hash 3"]];

  function text(x, y, s, style = "note", color, anchor = "middle") {
    const item = label(x, y, s, "quiz-" + style, anchor);
    if (color) item.style.fill = color;
  }

  function node(name, x, y, color, title, description, {size = 14, opacity = 1, mark = "", value} = {}) {
    return block({id: "quiz-" + name, at: {x, y}, color, title, description, size, mark, value, opacity});
  }

  function line(x, y, toX, toY, active = false, opacity = 1, style = "") {
    wire({x, y}, {x: toX, y: toY}, active, opacity, style);
  }

  function arrow(x, from, to, blocked = false) {
    const end = to + (to > from ? -4 : 4);
    const group = add(labels, "g", {class: blocked ? "blocked" : "advance"});
    add(group, "path", {d: `M${x + 18} ${from}h13V${end}h-7l3 -3m-3 3 3 3`});
    if (blocked) {
      add(group, "circle", {cx: x, cy: to, r: 10, stroke: "none", fill: "#362632"});
      add(group, "path", {d: `M${x - 5} ${to - 5}l10 10m-10 0 10 -10`});
    }
  }

  function toyModel() {
    const a = "0111", b = "1011";
    const root = 190;
    node("root", root, 21, "branch", "Published root", "Both signatures authenticate secrets under this same commitment.", {size: 17});
    for (const i of [0, 1]) {
      const cx = 104 + 172 * i;
      line(root, 21, cx, 52);
      node("half-" + i, cx, 52, "branch", "Merkle parent", "This node commits to two pairs of secrets.", {size: 10});
    }
    for (let i = 0; i < 4; i++) {
      const cx = 61 + 86 * i;
      line(104 + 172 * Math.floor(i / 2), 52, cx, 82);
      node("bit-" + i, cx, 82, "branch", "Bit " + (i + 1), "Each pair commits to one secret for 0 and another for 1.", {size: 10});
      for (let j = 0; j < 2; j++) {
        const px = cx + (j ? 19 : -19);
        const name = secretName(i, j), original = Number(a[i]) === j, extra = !original && Number(b[i]) === j;
        const title = `Bit ${i + 1} · choice ${j}`;
        line(cx, 82, px, 115);
        node("hash-" + name, px, 115, "branch", title, "Hash of secret " + name, {size: 9});
        line(px, 115, px, 156, original || extra, original || extra ? 1 : .3);
        const tile = node("secret-" + name, px, 156, original ? "hash1" : extra ? "hash2" : "secret", title,
          original ? "The first signature reveals " + name + "." : extra ? "The second signature reveals " + name + "." : "Neither signature reveals this secret.",
          {size: 14, mark: done && a[i] !== b[i] ? "opening" : ""});
        if (original || extra) add(tile, "text", {class: "secret-letter", y: 5, "text-anchor": "middle"}, name);
        else add(tile, "path", {class: "secret-lock", d: "M-4 -2v-3a4 4 0 0 1 8 0v3 M-6 -2h12v9h-12Z"});
        text(px, 183, j, "mono", original || extra ? "#f2f4fa" : muted);
      }
      text(cx, 206, "Bit " + (i + 1), "small");
    }
    if (done) text(190, 246, "New messages    0011    1111", "mono", mint);
    else {
      text(107, 246, "First   0111", "mono", gold);
      text(273, 246, "Second   1011", "mono", palette.hash2);
    }
    return [["hash1", "First reveal"], ["hash2", "New reveal"], ["secret", "Hidden"], ["branch", "Hash"]];
  }

  function chainLength() {
    for (const [row, width] of [4, 16].entries()) {
      const y = 66 + row * 134;
      const count = 160 / Math.log2(width);
      text(21, y - 34, width + " positions", "title", null, "start");
      text(359, y - 34, Math.log2(width) + " bits per digit", "note", muted, "end");
      const dx = 332 / (width - 1);
      for (let j = 0; j < width; j++) {
        const px = 24 + dx * j, last = j === width - 1;
        if (j) line(px - dx, y, px, y, true);
        node(row + "-" + j, px, y, j === 0 ? "start" : last ? "hash3" : "hash2", "Position " + j,
          j ? `${j} ${j === 1 ? "hash" : "hashes"} from this chain’s secret start.` : "This is the secret start.",
          {size: row ? 8 : 14});
      }
      text(190, y + 38, done ? `${count} openings · ${count * (width - 1)} hashes` : "One opening per chain", done ? "mono" : "note", done ? mint : muted);
    }
    line(21, 132, 359, 132, false, .45);
    return [["start", "Start"], ["hash2", "Intermediate"], ["hash3", "End"]];
  }

  function matrix() {
    const byte = id === "digest-byte", challenge = id === "challenge";
    const target = id === "forward" ? [2, 3, 0, 3] : sequence;
    const y = j => 195 - j * 41;
    const inPlay = done && !showAttempt;
    if (byte && !done) text(190, 23, "0x93     10010011", "mono", gold);
    else if (challenge) text(190, 23, done && !showAttempt ? "Start from   2  2  1  1" : "Find an opening on each chain", "note", done && !showAttempt ? mint : muted);
    else if (!byte) text(190, 23, "From   1  3  1  3     to   2  3  0  3", "mono", gold);
    for (let j = 0; j < 4; j++) text(28, y(j) + 4, j, "mono", palette[classes[j]]);
    for (let i = 0; i < 4; i++) {
      const cx = x(i), low = challenge ? Math.min(first[i], second[i]) : first[i];
      const high = challenge ? Math.max(first[i], second[i]) : first[i];
      const start = target && high <= target[i] ? high : low;
      text(cx, 46, "Chain " + i, "small");
      for (let j = 0; j < 4; j++) {
        const original = !byte && first[i] === j;
        const extra = challenge && second[i] === j;
        const goal = target && target[i] === j;
        const from = !byte && done && j >= start && j <= target[i];
        if (j > 0) line(cx, y(j), cx, y(j - 1), from && j > start, from ? 1 : .65);
        const mark = original ? "opening" : extra ? "sibling" : "";
        const info = original ? "The first signature supplies this value." : extra ? "The second signature supplies this value." :
          byte ? "This position represents the pair " + digitBits(j) + "." :
          done ? j < low ? "This position precedes the earliest available opening." : "The earliest opening can reach this position." : "This value was not disclosed directly.";
        node(i + "-" + j, cx, y(j), classes[j], `Chain ${i} · position ${j}`, info,
          {size: 13, mark, opacity: original || extra || goal || from ? 1 : byte && !target ? .8 : .32});
        if (goal) {
          const bad = !byte && done && j < low;
          const stroke = bad ? red : inPlay ? mint : gold;
          add(wires, "rect", {x: cx - 22, y: y(j) - 17, width: 44, height: 34, rx: 6,
            fill: stroke, "fill-opacity": .1, stroke, "stroke-width": 1.5});
        }
      }
      if (done && !byte && start !== target[i]) arrow(cx, y(start), y(target[i]), start > target[i]);
      if (byte && done) text(cx, 24, digitBits(0x93 >> (6 - 2 * i) & 3), "mono", gold);
      if (target) text(cx, 238, target[i], "mono", done && !byte && target[i] < low ? red : inPlay ? mint : gold);
    }
    if (!target) text(190, 241, "Select a sequence to preview it", "note", muted);
    if (byte) return key;
    return [["ring", challenge ? "First" : "Disclosed"], ...(challenge ? [["ring dashed", "Second"]] : []),
      ...(target ? [[inPlay ? "goal" : "proposed", inPlay ? "Target" : "Proposed"]] : []),
      ...(done && (showAttempt || !challenge) ? [["cross", "Missing"]] : [])];
  }

  function distribution() {
    const px = sum => 27 + (sum - 60) * 2.72;
    const y = p => 138 - 2390 * p;
    for (const tick of [0, 2, 4]) {
      line(27, y(tick / 100), 355, y(tick / 100), false, .38);
      text(22, y(tick / 100) + 4, tick + "%", "small", muted, "end");
    }
    for (let sum = 60; sum <= 180; sum++) {
      add(wires, "rect", {x: px(sum) - 1.15, y: y(probabilities[sum]), width: 2.3, height: 138 - y(probabilities[sum]), fill: "#ac99e6"});
    }
    for (const tick of [60, 80, 100, 120, 140, 160, 180]) text(px(tick), 161, tick, "small");
    for (const sum of [120, 160]) {
      const p = probabilities[sum], cost = Math.round(1 / p).toLocaleString("en-US");
      const color = sum === 120 ? "leaf" : "hash1";
      line(px(sum), 27, px(sum), y(p), false, .95, "elided");
      node("sum-" + sum, px(sum), y(p), color, "Target sum " + sum,
        done ? `An exact hit takes about ${cost} trials on average.` : "The height of each bar shows how often the digits have that exact sum.", {size: 9});
      const cx = sum === 120 ? 94 : 286;
      text(cx, 197, "Target " + sum, "title", palette[color]);
      text(cx, 222, done ? cost + " trials" : "Digest trials ?", "mono");
      text(cx, 244, done ? (240 - sum) + " hashes" : "Chain hashes ?", "note", muted);
    }
    return [["branch", "Probability"], ["leaf", "Target 120"], ["hash1", "Target 160"]];
  }

  function addresses() {
    for (let i = 0; i < 2; i++) {
      const cx = 98 + i * 184;
      const address = addressHex(0, trace.e, i, 1);
      text(cx, 24, "Chain " + i, "title");
      line(cx, 70, cx, 201, true);
      node("input-" + i, cx, 70, "hash1", "Position 1", "Suppose the two chains have exactly the same value at this position.", {size: 16});
      text(cx, 48, "Same input value", "note", gold);
      add(wires, "rect", {x: cx - 75, y: 105, width: 150, height: 61, rx: 6, fill: "#293348", stroke: "#8073ab"});
      text(cx, 129, "Keccak-256", "mono");
      text(cx, 151, done ? "Chain  " + address.slice(28, 36) : "Step address", "small", done ? mint : muted);
      node("output-" + i, cx, 201, done ? "hash2" : "secret", "Position 2",
        done ? "The address includes chain " + i + ". This changes the hash input even when the starting values match." : "This is the next position on chain " + i + ".",
        {size: 16});
      text(cx, 243, done ? "Output " + (i ? "B" : "A") : "Position 2 ?", "title", done ? mint : muted);
    }
    return [["hash1", "Position 1"], [done ? "hash2" : "secret", "Position 2"]];
  }

  function cache() {
    const root = 190;
    node("root", root, 26, "branch", "Public root", "The trusted public key is still available.", {size: 18, value: trace.root});
    text(root + 34, 30, "Public root", "note", null, "start");
    for (let i = 0; i < 2; i++) {
      const cx = 108 + 164 * i;
      line(root, 26, cx, 78, done);
      node("parent-" + i, cx, 78, done ? "branch" : "secret", "Upper tree", done ? "Recompute this node from its children." : "This cached value was lost.", {mark: done ? "" : "sibling"});
    }
    for (let i = 0; i < 4; i++) {
      const cx = 67 + i * 82;
      line(cx, 137, 108 + 164 * Math.floor(i / 2), 78, done, 1, "elided");
      node("cached-" + i, cx, 137, done ? "branch" : "secret", "Cached node", done ? "The signer can derive the same subtree from the seed." : "Only the cached copy is missing.", {mark: done ? "" : "sibling"});
    }
    text(190, 175, done ? "Recomputed from the seed" : "Cached levels lost", "title", done ? mint : muted);
    line(28, 191, 352, 191, false, .45);
    for (const [i, title] of ["Seed", "Parameters", "Spent leaves"].entries()) {
      const cx = 72 + i * 118;
      node("kept-" + i, cx, 219, i === 2 ? "hash1" : "leaf", title,
        ["The signer retained the original 32-byte seed.", "The key-generation parameters have not changed.", "The signer retained its record of used indices."][i]);
      text(cx, 252, title, "note");
    }
    return [["branch", "Merkle node"], ["leaf", "Key material"], ["hash1", "Signing log"], ...(!done ? [["ring dashed", "Missing"]] : [])];
  }

  function reservation() {
    const events = ["Reserve 612", "Crash", "Restart"];
    for (const [i, event] of events.entries()) {
      const cx = 64 + 126 * i;
      if (i) line(cx - 106, 44, cx - 20, 44, true);
      node("event-" + i, cx, 44, i === 1 ? "start" : "branch", event, [
        "The signer saved the reservation before signing.", "The machine stopped without a delivery receipt.", "The reservation survived. The signer cannot tell who saw the signature."
      ][i]);
      text(cx, 81, event, "note");
    }
    line(20, 109, 360, 109, false, .48);
    text(190, 140, "Signing record after restart", "title");
    const names = ["Spent", done ? "Spent" : "Reserved", done ? "Next free" : "Unused"];
    names.forEach((name, i) => {
      const cx = 64 + i * 126;
      text(cx, 173, "Leaf " + (611 + i), "mono");
      node("leaf-" + i, cx, 202, i === 0 || i === 1 && done ? "secret" : i === 1 ? "hash1" : "leaf", "Leaf " + (611 + i),
        ["The previous request used leaf 611.", done ? "Leaf 612 stays spent regardless of delivery." : "The signer reserved this leaf for the original message.", "This example uses consecutive indices."][i],
        {size: 17, mark: i === 1 ? "opening" : ""});
      text(cx, 245, name, "note", i === 1 ? done ? mint : gold : muted);
    });
    return [["branch", "Event"], ["start", "Crash"], ["ring", "Leaf in question"]];
  }

  function almost() {
    const example = [0, 3, 1, 3];
    text(190, 22, "Same randomizer and message", "title");
    text(190, 46, "First digest byte   0x37", "mono", gold);
    for (let i = 0; i < 4; i++) {
      const cx = x(i), d = example[i];
      text(cx, 80, "Chain " + i, "small");
      node("chosen-" + i, cx, 109, classes[d], "Digest position " + d, "Two bits in the digest select this position.", {mark: "opening"});
      text(cx, 140, d, "mono");
      line(cx, 149, cx, 174, !i);
      node("proposed-" + i, cx, 188, classes[d + (i ? 0 : 1)], "Proposed position " + (d + (i ? 0 : 1)),
        i ? "The proposed opening is unchanged." : "The signer advanced this opening once.", {mark: !i && done ? "changed" : ""});
      text(cx, 219, i ? d : 1, "mono", i ? muted : done ? red : gold);
    }
    text(190, 251, done ? "Digest digits still sum to 159" : "Proposed positions sum to 160", "title", done ? red : gold);
    return [["start", "Start"], ["hash1", "Hash 1"], ["hash3", "End"], ["ring", "Digest pick"]];
  }

  function verifier() {
    const cx = i => 30 + 49 * i;
    const y = j => 235 - 33 * j;
    const operation = (row, title) => {
      text(238, row, title, "note", null, "start");
      text(238, row + 18, done ? "Keccak-256" : "?", "mono", done ? mint : muted, "start");
    };
    const center = (cx(0) + cx(3)) / 2;
    operation(24, "Merkle parents");
    operation(85, "Join 80 ends");
    operation(153, "Chain steps");
    operation(218, "Message digest");
    line(216, 14, 216, 253, false, .45);
    node("root", center, 29, "branch", "Root", "The final parent hash produces the candidate root.", {value: trace.root, size: 16});
    line(center, 29, center, 91, true, 1, "elided");
    text(center - 17, 65, "32 levels", "small", muted, "end");
    node("leaf", center, 91, "leaf", "Leaf 612", "All 80 chain ends contribute to this leaf.", {value: trace.leaves[trace.e], size: 16});
    for (let i = 0; i < 4; i++) {
      const px = cx(i), d = digits[i];
      line(px, y(3), center, 91, done);
      for (let j = 0; j < 4; j++) {
        if (j) line(px, y(j), px, y(j - 1), done && j > d, done && j <= d ? .18 : .85);
        const opening = j === d;
        const explanation = opening ? "The signature supplies this opening." : j < d ? "This value precedes the opening." : "This position follows the opening.";
        node(i + "-" + j, px, y(j), classes[j], `Chain ${i} · position ${j}`, explanation,
          {size: 11, mark: opening ? "opening" : "", opacity: done && j < d ? .16 : 1, value: j >= d ? trace.chains[trace.e][i][j] : null});
      }
    }
    return [...key, ["leaf", "Join"], ["ring", "Opening"]];
  }

  function checkOpening() {
    const {chains, fold} = trace.otherOpening;
    const prefix = hex => "0x" + hex.slice(0, 6) + "…";
    node("opening", 26, 23, "hash1", "Received opening 0", "The digest selects position 1 on chain 0. This is the only opening the verifier has for that chain.", {value: chains[0][0]});
    text(53, 28, "Received opening 0", "title", null, "start");
    text(366, 28, prefix(chains[0][0]), "mono", gold, "end");
    line(13, 47, 367, 47, false, .55);
    text(14, 69, "Step", "note", muted, "start");
    text(190, 69, "Computed", "note", muted);
    text(306, 69, "Compare with", "note", muted);

    const sum = digits.reduce((total, digit) => total + digit, 0);
    const rows = [
      ["sum", "Digit sum", "hash2", sum, "The verifier adds the 80 digits it derives from the message digest."],
      ["end", "Chain 0 end", "hash3", chains[0].at(-1), "Two forward hashes take the received opening from position 1 to position 3."],
      ["leaf", "Leaf 612", "leaf", fold[0], "The verifier hashes the 80 chain ends together to reconstruct the leaf."],
      ["root", "Merkle root", "branch", fold.at(-1), "The verifier combines the leaf with all 32 siblings in the signature."]
    ];
    rows.forEach(([name, title, color, value, info], i) => {
      const y = 95 + 46 * i;
      if (i) line(13, y - 23, 367, y - 23, false, .32);
      node(name, 26, y, color, title, info, {size: 12, value});
      text(49, y + 5, title, "note", null, "start");
      text(190, y + 5, i ? prefix(value) : value, "mono");
      if (!done) text(306, y + 5, "?", "mono", gold);
      else if (name === "sum") {
        text(306, y + 5, trace.target, "mono", mint);
        text(360, y + 5, "✓", "title", mint);
      } else if (name === "root") {
        node("public", 256, y, "branch", "Public root", "The verifier compares all 20 bytes of this trusted root with its computed root.", {size: 11, value: trace.root});
        text(310, y + 5, prefix(trace.root), "mono");
        text(360, y + 5, "×", "title", red);
      } else text(306, y + 5, "None supplied", "note", muted);
    });
    return [["hash1", "Opening"], ["hash2", "Sum"], ["hash3", "End"], ["leaf", "Leaf"], ["branch", "Root"]];
  }

  function sameIndex() {
    node("root", 190, 25, "branch", "One public key", "Both verifications use the same trusted root.");
    text(220, 29, "Root", "title", null, "start");
    line(190, 25, 190, 109, true, 1, "elided");
    text(210, 72, "32 levels", "note", muted, "start");
    node("leaf", 190, 109, "leaf", "Leaf 612", "The index in each verification is 612.", {size: 18, mark: done ? "changed" : ""});
    text(150, 113, "Leaf 612", "mono", done ? red : null, "end");
    for (const [i, cx] of [90, 290].entries()) {
      const name = i ? "B" : "A";
      line(cx, 182, 190, 109, true, 1, done ? "changed" : "");
      node(name, cx, 182, i ? "hash2" : "hash1", "Message " + name, "A valid signature at index 612.");
      text(cx, 216, "Message " + name, "title");
      text(cx, 239, "Valid", "mono", mint);
    }
    return [["branch", "Root"], ["leaf", "One-time key"], ["hash1", "Message A"], ["hash2", "Message B"]];
  }

  function results() {
    const groups = [...new Set(figure.questions.map(q => q.topic))];
    const rowHeight = 268 / groups.length;
    groups.forEach((name, i) => {
      const row = figure.questions.filter(q => q.topic === name);
      const y = rowHeight * (i + .5);
      text(10, y + 5, name, "note", null, "start");
      row.forEach((q, k) => {
        const px = 131 + k * 37, passed = figure.correct(q);
        const tile = node("question-" + q.number, px, y, passed ? "leaf" : "start", `${q.number + 1}. ${q.title}`,
          (passed ? "Correct. " : "To review. ") + q.explanation, {size: 14});
        add(tile, "text", {class: "quiz-tile-number", y: 4, "text-anchor": "middle"}, q.number + 1);
        if (k) line(px - 37, y, px, y, true);
      });
      text(369, y + 4, row.filter(figure.correct).length + "/" + row.length, "mono", null, "end");
      if (i < groups.length - 1) line(10, y + rowHeight / 2, 370, y + rowHeight / 2, false, .3);
    });
    return [["leaf", "Correct"], ["start", "To review"]];
  }

  return {
    "toy-model": toyModel, "chain-length": chainLength, "digest-byte": matrix, forward: matrix,
    target: distribution, addresses, cache, reservation, almost, "verifier-hash": verifier,
    "changed-opening": checkOpening, "same-index": sameIndex, challenge: matrix, results
  }[id]();
}
