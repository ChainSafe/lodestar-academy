function startExplorer(trace) {
  const byId = id => document.getElementById(id);
  const {e, target} = trace;
  const height = trace.siblings.length;
  const n = trace.root.length / 2;
  const upstream = `https://github.com/ethereum/lean-xmss/blob/${trace.revision}`;
  const source = (path, label) => `<a href="${upstream}/${path}" target="_blank" rel="noreferrer">${label}</a>`;
  const vectorPath = "formal/Tests/Spec.lean";
  const vectorLink = source(vectorPath, "Lean test vector");
  byId("specification").href = upstream + "/formal/Scheme/Spec.lean";
  byId("vector-source").href = upstream + "/" + vectorPath;
  byId("implementation").href = upstream + "/evm/xmss.py";
  byId("project").href = upstream + "/README.md";
  function decode(digest) {
    const bytes = digest.slice(0, 2 * n).match(/../g);
    const digits = bytes.flatMap(byte => [6, 4, 2, 0].map(shift => (parseInt(byte, 16) >> shift) & 3));
    return {digest, bytes, digits, sum: digits.reduce((a, b) => a + b, 0)};
  }
  const trials = trace.trials.map(({randomizer, digest}, i) => ({...decode(digest), randomizer, label: "Trial " + (i + 1)}));
  const signed = trials.at(-1);
  const wrongIndex = {...decode(trace.wrongIndexDigest), index: e - 1, label: "Index 611"};
  const otherMessage = {...decode(trace.otherMessage.digest), ...trace.otherMessage, label: "Other message"};
  const otherOpening = {...signed, ...trace.otherOpening, label: "Changed opening"};
  const otherSibling = {...signed, fold: trace.alteredFold, sibling: trace.alteredSibling, label: "Changed sibling"};
  const {bytes, digits} = signed;
  const chainCount = digits.length;
  const notation = createNotation(trace, signed.randomizer, ids => tree.highlight(ids));
  const tree = createTree(trace, digits, expandLeaf, reflectOpening, notation.annotate);
  const m = notation.math;
  let first = 0, level = 0, trial = 0, hashStep = 0, sumStep = 0;
  let current = -1, fullLeaf = null, sample = signed, verification = signed;
  let demoDigit = digits[0], role = 1;
  let showSigner = false, wireField = 1, siblingIndex = 0, reservation = 0, startIndex = 0;

  const initialBits = digits.slice(0, 2).flatMap(d => [d >> 1, d & 1]);
  let message = [...initialBits];
  const exampleLabels = ["First signature", "Second signature", "Your mix"];
  let exampleRow = 0, mix = [...message], showProof = false;

  const openingAt = i => sample.chains ? sample.chains[i][0] : trace.chains[e][i][digits[i]];
  const inlineReadout = () => '<div class="readout inline-readout" role="status"><span></span><code></code></div>';
  const choices = (label, key, items, active) => `<div class="choice" role="group" aria-label="${label}">${items.map((item, i) =>
    `<button data-${key}="${i}" aria-pressed="${active === i}">${item}</button>`).join("")}</div>`;

  const formula = (title, math, note = "") => `<section class="formula"><h3><span>${title}</span><span class="math-hint">Hover or tap symbols</span></h3><div class="math">${math}</div>${note ? "<p>" + note + "</p>" : ""}</section>`;
  const worked = (title, body) => `<section class="worked"><h3 class="worked-title"><span>Worked example</span>${title}</h3>${body}</section>`;
  const more = (title, answer) => `<details><summary>${title}</summary><p>${answer}</p></details>`;
  const chainClass = ["start", "hash1", "hash2", "hash3"];
  const chainNode = (i, position) => `chain-${e}-${i}-${position}`;
  const forDigit = (value, i) => [value, "Digit on chain " + i, `The bits ${digitBits(value)} select position ${value} on chain ${i}. A position counts hashes from the start.`, chainNode(i, value)];
  const base = ["2", "Binary notation", "The small 2 means the digits to its left are bits."];
  function digitTiles(bits = false) {
    const signer = steps[current].scene === "open" || showSigner;
    const group = sample.digits.slice(first, first + 4);
    const tiles = group.map((digit, offset) => {
      const i = first + offset;
      const entry = forDigit(digit, i);
      const count = signer ? digit : 3 - digit;
      const stepsLabel = `${count} ${count === 1 ? "step" : "steps"}`;
      if (!bits) entry[4] = openingAt(i);
      return `<span>Chain ${i}
        ${bits ? `<small>${m`${[digitBits(digit), ...entry.slice(1)]}<sub>${base}</sub>`}</small>` : ""}
        <b><i class="swatch ${chainClass[digit]}"></i>${m`${entry}`}</b>
        ${bits ? "" : `<button data-opening="${i}" aria-label="${stepsLabel}, inspect opening ${i}" aria-pressed="false">${stepsLabel}</button>`}</span>`;
    });
    const total = group.reduce((a, d) => a + (signer ? d : 3 - d), 0);
    return `<h3 class="detail-title">Digest byte ${first / 4} · 0x${sample.bytes[first / 4]}
      ${bits ? "" : `<button id="toggle-group">${fullLeaf !== null ? "Zoom to these four" : "Show all 80"}</button>`}</h3>
      <div class="digits">${tiles.join("")}</div>
      ${bits ? "" : `<p class="steps-total">${signer ? "Signer" : "Verifier"} · <strong>${total} chain steps</strong> on these four</p>`}`;
  }

  function examples() {
    const [a, b, c, d] = message;
    return [message, [1 - a, 1 - b, c, d], mix];
  }

  function introduction() {
    const chapter = (path, title, goal) => `<li><a href="#${path}"><strong>${title}</strong><span>${goal}</span><svg class="icon small" aria-hidden="true"><use href="#i-right"/></svg></a></li>`;
    return `<p>leanXMSS is a hash-based signature scheme designed to resist quantum attacks. Each green leaf in the tree represents a one-time signing key. It can safely sign just one message.</p>
      <p>How can a validator sign many messages under one public key?</p>
      <p><strong>One Merkle root commits to billions of one-time keys.</strong> The validator uses a different leaf for each message. The root in its public key stays the same.</p>
      <nav aria-label="Lesson outline"><ol class="intro-outline">
        ${chapter("concepts/one-time-signature", "One-time signatures", "See how one-time signatures work in leanXMSS.")}
        ${chapter("keygen/overview", "Key generation", "Build a tree of one-time keys from a secret seed.")}
        ${chapter("sign/reserve", "Signing", "Follow one message and see what the signer reveals.")}
        ${chapter("verify/check", "Verification", "Check the signature against the published root.")}
      </ol></nav>
      ${more("Why does this matter for Ethereum?", 'A sufficiently powerful quantum computer could use Shor’s algorithm to recover an elliptic-curve signing key from its public key. Hash-based signatures rely on different problems, such as finding a secret with a given hash. <a href="https://www.rfc-editor.org/rfc/rfc8391.html#section-9.3" target="_blank" rel="noreferrer">How does quantum search affect hashes?</a>')}
      ${more("What are the colored columns?", 'They’re hash chains. <a href="#concepts/one-time-key">See why leanXMSS uses them</a>.')}`;
  }

  function chooseMessage() {
    return `<p>Why does the validator need a fresh key for every message?</p>
      <p>In a hash-based one-time signature (OTS), the signer first commits to a set of secret values. <strong>The message determines which values the signer reveals.</strong></p>
      ${worked("Toy model · choosing bits", `
        <p>Here the whole tree represents one signing key. Give each bit two secrets, one for 0 and one for 1. Hash each secret to make a leaf, then publish the root. These eight leaves cover all ${m`2<sup>4</sup> = 16`} messages.</p>
        <div class="bit-picker">${message.map((bit, i) => `<div role="group" aria-label="Bit ${i + 1}">
          <span>Bit ${i + 1}</span>${[0, 1].map(b => `<button data-pick="${2 * i + b}" aria-pressed="${bit === b}">${b}</button>`).join("")}
        </div>`).join("")}</div>
        <p>Change a bit and watch the ring move to the other secret in that pair. You can try any message before you reveal anything.</p>`)}
      ${more("Why publish the root before choosing a message?", "The recipient needs a trusted commitment. If the signer could supply a fresh root with each signature, anyone could invent a new set of secrets and claim to be the signer.")}
      ${more("Does every possible message need a leaf?", "One leaf commits to one choice at one bit position. The message comes from combining choices across the four pairs. Adding another pair doubles the number of messages.")}
      ${more("Is this the same tree as in the introduction?", "No. In the introduction, each green leaf represented a whole one-time key. This toy model uses a separate, smaller tree to show how a single key can commit to a choice for each bit.")}`;
  }

  function secretHash(index) {
    const hash = ["H", "Hash a secret", "In the toy model, this hash makes a Merkle leaf.", "hash-" + index];
    const value = [secretName(index >> 1, index % 2), "Secret value", "This letter names a secret byte string. The letter itself is just a label.", "secret-" + index];
    return m`${hash}(${value})`;
  }

  function revealMessage() {
    const bit = message[0];
    const left = bit ? "Receive" : "Compute", right = bit ? "Compute" : "Receive";
    return `<p>The signer reveals one secret from each pair. A 0 selects the left secret and a 1 selects the right. The four letters in the rings show what the signer revealed.</p>
      ${worked("Toy model · signing once", `
        <div class="digits disclosures">${message.map((bit, i) => `<span>Bit ${i + 1} · ${bit}<b>${secretName(i, bit)}</b></span>`).join("")}</div>
        <p>Hashing each revealed secret gives the verifier four leaves. Four more are missing.</p>
        <div class="choice" role="group" aria-label="Reveal the Merkle proof"><button data-proof="false" aria-pressed="${!showProof}">Revealed values</button><button data-proof="true" aria-pressed="${showProof}">Include proof</button></div>
        <div aria-live="polite">${showProof ? `<p class="proof-reading"><strong>The toy signature contains four secrets and four sibling hashes.</strong> Each dashed ring marks the hash of a hidden secret. These hashes form the Merkle proof.</p>
          <div class="proof-pair"><div>Left · ${left} ${secretHash(0)}</div><div>Right · ${right} ${secretHash(1)}</div></div>
          <p>For the first pair, the verifier hashes ${secretName(0, bit)} and receives ${secretHash(1 - bit)}. Repeating this for all four pairs gives the verifier every leaf needed to check the published root.</p>` :
          `<p class="proof-reading">For bit 1, the signer revealed ${secretName(0, bit)}. What would let the verifier recover both leaves without learning ${secretName(0, 1 - bit)}?</p>`}</div>`)}
      ${more("How do the other secrets stay hidden?", "To sign the opposite bit, someone would have to find a secret that hashes to the supplied sibling. Finding an input for a given hash is called finding a preimage.")}
      ${more("Why include sibling hashes when the root is public?", "The root alone cannot tell us the value of the other leaf in each pair. The four hashes fill in those gaps without revealing the other four secrets.")}
      ${more("Does signing keep the message private?", "No. A signature authenticates a message. Anyone who needs confidentiality must also encrypt it.")}`;
  }

  function reuseMessage() {
    const [firstBits, second] = examples();
    const row = (bits, index) => `<button data-row="${index}" aria-pressed="${exampleRow === index}">
      <span>${exampleLabels[index]}</span><code>${bits.join("")}</code>
      ${bits.map((bit, i) => `<b class="${index && !exampleRow ? "unknown" : bit === message[i] ? "original" : "extra"}">${index && !exampleRow ? "?" : secretName(i, bit)}</b>`).join("")}
    </button>`;
    const forged = [0, 1].filter(i => mix[i] !== message[i]).length === 1;
    const from = mix[0] === message[0] ? "first" : "second";
    return `<p>Suppose the signer reuses the key for a different message. Wherever a bit changes, <strong>the two signatures together reveal both secrets for that bit.</strong> Anyone can now choose either value at that position.</p>
      ${worked("Toy model · reusing a key", `
        <p>Sign <strong>${second.join("")}</strong> with the same key. The first two bits change.</p>
        <div class="reuse-rows">${row(firstBits, 0)}${row(second, 1)}</div>
        ${exampleRow === 0 ? `<p>Select the second signature to see which new values become public.</p>` :
          `<p>Now both secrets in each of the first two pairs are public. The rings show the current selection. The colored blocks show everything the observer knows.</p>
          <h4 class="detail-title">Make a message the signer never signed</h4>
          <div class="bit-picker mix">${mix.map((bit, i) => `<div role="group" aria-label="Choose bit ${i + 1}"><span>Bit ${i + 1}</span>${[0, 1].map(b =>
            `<button data-mix="${2 * i + b}" aria-label="Bit ${i + 1}, select ${b}" aria-pressed="${bit === b}" ${i > 1 && b !== bit ? "disabled" : ""}>${b}</button>`).join("")}</div>`).join("")}</div>
          <div class="mix-result" role="status"><strong>${mix.join("")}</strong> · ${forged ? "Valid forgery" : "Already signed"}
          <div>${mix.map((b, i) => secretName(i, b)).join(" ")} · ${forged ? "Two signatures supplied the pieces." : "Change just one of the first two bits."}</div></div>
          <p>${forged ? `Use the first secret from the ${from} signature and the second secret from the other. Swap those choices to make <strong>${[1 - mix[0], 1 - mix[1], ...mix.slice(2)].join("")}</strong>, the other unsigned message.` : "Two changed bits give four combinations. Only two of those messages needed the signer’s approval."}</p>`}`)}
      ${more("Why does the mixed message still have a proof?", "For each bit, take the revealed secret and its sibling hash from the same signature. Every pair reconstructs the same parent under the original root.")}
      ${more("What if just one bit changes?", 'With one changed bit, mixing the secrets only reproduces the two signed messages. Two changed bits give four combinations. The toy model borrows the paired secrets from <a href="https://lamport.azurewebsites.net/pubs/dig-sig.pdf" target="_blank" rel="noreferrer">Lamport’s one-time signatures</a>.')}
      ${more("What if I send the exact same signature again?", "Retransmitting saved bytes reveals nothing new. The danger comes from signing a different message under a key whose secrets have already started to leak.")}`;
  }

  function oneKey() {
    const bits = digitBits(demoDigit);
    const remaining = 3 - demoDigit;
    const word = [bits, "Two bits", "Read the left bit first. In the toy model it selects from A and B. The right bit selects from C and D."];
    const position = [demoDigit, "Chain position", "Count this many hashes from the secret start.", chainNode(0, demoDigit), trace.chains[e][0][demoDigit]];
    return `<p>In the toy model, signing two bits takes four independent secrets and reveals two of them. Can we send just one value?</p>
      <p><strong>A Winternitz one-time signature (WOTS) uses hash chains.</strong> In this example, start with one secret and hash it three times. The four positions, including the start, stand for 00, 01, 10 and 11. To sign two bits, reveal the value at the matching position.</p>
      ${worked("Two bits, two encodings", `
        ${choices("Bits to encode", "demo", ["00", "01", "10", "11"], demoDigit)}
        <div class="chain-comparison" aria-live="polite">
          <div>Toy model<strong>Reveal ${secretName(0, demoDigit >> 1)} and ${secretName(1, demoDigit & 1)}</strong></div>
          <div>WOTS<strong>${m`${word}<sub>${base}</sub> → ${position}`} <span>hash${demoDigit === 1 ? "" : "es"} to sign</span></strong></div>
        </div>
        <p aria-live="polite">${demoDigit === 0 ? "The signer reveals the secret start." : "The signer hashes up to the ring and reveals that value."} ${remaining === 0 ? "The verifier already has the chain end." : `The verifier needs ${remaining} hash${remaining === 1 ? "" : "es"} to reach the end.`}</p>`)}
      <p><strong>Longer chains trade speed for smaller signatures.</strong> Each chain encodes more bits, so the signer reveals fewer values. The extra hashing can slow down both signing and verification.</p>
      ${more("Why stop at four positions?", "To encode four bits with two chains like this one, the signer sends two 20-byte values. The signer and verifier split six hashes between them. A single chain with 16 positions cuts the revealed data from 40 bytes to 20, but takes 15 hashes.")}
      ${more("Can’t anyone hash forward from the revealed value?", 'Yes. Anyone can reach every later position on that chain. <a href="#concepts/fixed-sum">See what stops them from signing a different message</a>.')}
      ${more("Why does one value stand for two bits?", "There are four possible two-bit strings. The position of a value in a four-position chain tells us which string it represents. The bytes at that position can look completely random.")}
      ${more("What commits the signer to this chain?", "The signer commits to the chain end. Given a revealed value, the verifier can repeat the remaining hashes to reach that end. Later we will see how to commit to many ends together.")}`;
  }

  function bytePicker() {
    return `<div class="digest-bytes" role="group" aria-label="Choose one of the first 20 digest bytes">${bytes.map((value, i) =>
      `<button data-byte="${i}" tabindex="${i === first / 4 ? 0 : -1}" aria-label="${value}, hexadecimal value of byte ${i}" aria-pressed="${i === first / 4}">${value}</button>`).join("")}</div>`;
  }

  function digestByte() {
    const index = first / 4;
    const four = digits.slice(first, first + 4);
    const pairs = four.map(digitBits);
    const bits = pairs.map((pair, i) => [pair, ...forDigit(four[i], first + i).slice(1)]);
    const byte = ["0x" + bytes[index], "Digest byte", `The four pairs give ${pairs.join("")} in binary. The prefix 0x means hexadecimal.`, bits.map(b => b[3]).join(" ")];
    return `<p>One chain encodes two bits, so a byte needs four chains. In leanXMSS these bytes come from a <strong>digest</strong>, the output of a hash. Read each byte from the most significant bit down. Each pair of bits selects a position from 0 to 3 on its own chain.</p>
      ${worked("Bytes of the digest", `
        <p>Here are the first 20 bytes of the digest for one signature. Pick a byte to see the four chain positions it selects.</p>
        ${bytePicker()}
        <div class="byte-reading" aria-live="polite">
          <div class="bit-equation">${m`${bits[0]} ${bits[1]} ${bits[2]} ${bits[3]} = ${byte}`}</div>
          <p>The four rings mark positions ${four.join(", ")}. The signer copies the 20-byte value at each ring.</p>
        </div>
        <div class="chain-picks">${four.map((d, i) => `<button data-opening="${first + i}" aria-pressed="false">Chain ${first + i}<b class="${chainClass[d]}">${pairs[i]}</b></button>`).join("")}</div>
        ${inlineReadout()}
        <p><strong>The position carries the digit.</strong> <span id="opening-example"></span></p>`)}
      <p><a href="#concepts/message-digest">What does the signer hash to get these bytes?</a></p>
      ${more("What happens for 00?", "Reveal the start of the chain. Zero is a position, so the signer still sends a value.")}
      ${more("Can I read the digits from the revealed bytes?", "The signature contains values in chain order. It carries no position labels. Anyone checking it derives the positions from the message and the other hash inputs.")}`;
  }

  function messageDigest() {
    const i = first / 4;
    const width = [2, "Bits per digit", "Read two bits at a time, starting at the high end of each byte."];
    return `<p>The signer hashes the 40-byte message together with the public key and two more inputs. The <strong>leaf index</strong> gives the position of the one-time key in the tree. The <strong>randomizer</strong> is a 20-byte value the signer can vary to try another digest for the same message.</p>
      ${formula("Message digest", digestMath(), `The hash takes the randomizer ${m`R`} first, then the public hash parameter ${m`P`} and Merkle ${m`root`} from the public key. A fixed prefix turns the message into ${m`M′`}. The last four bytes encode the leaf index ${m`e`}.`)}
      <p>Keep the first 20 bytes of the digest. Each two-bit pair is a <strong>digit</strong> from 0 to 3. That gives ${m`20 × 8 ÷ ${width} = 80`} digits, one per chain.</p>
      ${worked("From bytes to digits", `
        <p>This signature uses the key at position ${e} in the tree. Select a digest byte to see the four digits it supplies.</p>
        ${bytePicker()}
        <p aria-live="polite">Byte ${i} is <code>0x${bytes[i]}</code>. Chains ${first} to ${first + 3} use digits <strong>${digits.slice(first, first + 4).join(", ")}</strong>.</p>`)}
      ${more("What do the 40 message bytes represent?", "The protocol using leanXMSS defines their meaning. The signature scheme treats them as a fixed-length input. The signer and verifier must start with exactly the same bytes.")}
      ${framing()}
      ${more("Why hash the public key and the index?", "They tie the choice of positions to this tree and this one-time key. Signing the same message under a different key or index produces a new digest input.")}
      ${more("Why give the signer any choice of digest?", 'The digits must satisfy a <a href="#concepts/fixed-sum">sum rule</a>. The signer searches by changing only the randomizer and sends the successful one.')}
      ${more("What are the other 12 digest bytes used for?", "Keccak-256 always produces 32 bytes. This parameter set takes its 160 bits of digits from the first 20. The remaining bytes play no further role.")}`;
  }

  function proposal() {
    const values = digits.slice(first, first + 4);
    const up = values.findIndex(d => d < 3);
    const down = values.findIndex((d, i) => i !== up && d > 0);
    const other = target - values.reduce((a, b) => a + b, 0);
    if (sumStep >= 1) values[up]++;
    if (sumStep === 2) values[down]--;
    return {values, up, down, other, total: other + values.reduce((a, b) => a + b, 0)};
  }

  // Convolve one uniform base-four digit at a time. Index s is the probability of sum s.
  let probabilities = [1];
  for (let i = 0; i < chainCount; i++) {
    const next = Array(probabilities.length + 3).fill(0);
    probabilities.forEach((p, s) => {
      for (let digit = 0; digit < 4; digit++) next[s + digit] += p / 4;
    });
    probabilities = next;
  }

  // Keep the controls beside the diagram on a laptop and in reading order on a phone.
  const wideView = matchMedia("(min-width: 1041px)");
  const modelTools = byId("model-tools");
  function placeTools() {
    const inline = byId("inline-tools");
    if (!inline) return;
    const [from, to] = wideView.matches ? [inline, modelTools] : [modelTools, inline];
    if (from.firstElementChild) to.append(from.firstElementChild);
  }
  wideView.addEventListener("change", placeTools);

  const targets = [120, 140, 150, target];
  let targetIndex = targets.length - 1;
  function distribution() {
    const sum = targets[targetIndex], p = probabilities[sum];
    const rate = (p * 100).toLocaleString("en-US", {maximumSignificantDigits: 3});
    const attempts = Math.round(1 / p).toLocaleString("en-US");
    const x = s => 34 + (s - 60) * 2.5;
    const y = p => 91 - p * 1900;
    const bars = probabilities.slice(60, 181).map((value, i) =>
      `M${x(60 + i)},91V${y(value).toFixed(3)}`).join("");
    return `<figure class="distribution">
      <figcaption>Probability of each digit sum</figcaption>
      <svg viewBox="0 0 348 116" role="img" aria-label="Probability of each sum from 60 to 180. The peak at 120 is about 4 percent. The probability at ${sum} is ${rate} percent.">
        ${[0, 2, 4].map(t => `<line x1="32" x2="336" y1="${y(t / 100)}" y2="${y(t / 100)}"/><text x="26" y="${y(t / 100) + 4}" text-anchor="end">${t}%</text>`).join("")}
        <path d="${bars}" stroke-width="2" stroke="#9481c7"/>
        ${[60, 80, 100, 120, 140, 160, 180].map(t => `<text x="${x(t)}" y="108">${t}</text>`).join("")}
        <path d="M${x(sum)} 8V91" stroke="var(--plot-accent, #136957)" stroke-dasharray="3 3"/>
        <circle cx="${x(sum)}" cy="${y(p)}" r="4" fill="var(--plot-accent, #136957)" stroke="white" stroke-width="1.5"/>
        <text class="target-label" text-anchor="end" x="${x(sum) - 6}" y="12">${sum}</text>
      </svg>
      <div class="compare-targets"><span>Compare</span>${choices("Compare possible target sums", "target", targets, targetIndex)}</div>
      <p role="status"><strong>${rate}%</strong> of digests hit ${sum}. That’s about <strong>${attempts} trials</strong> on average and <strong>${3 * chainCount - sum} chain hashes</strong> left for the verifier.</p>
    </figure>`;
  }

  function sumLesson() {
    const {values, up, down, other, total} = proposal();
    const note = [
      `The other 76 digits sum to ${other}. Try hashing the opening on chain ${first + up} once.`,
      `Moving forward on chain ${first + up} raises the sum by one. To restore it, a different digit must go down.`,
      `On chain ${first + down} you have position ${values[down] + 1}. The red cross marks position ${values[down]}. Recovering that earlier value requires a hash preimage.`
    ];
    const rest = [other, "The other 76 chains", "Keep all the digits outside these four chains unchanged."];
    const sum = [total, "Sum of all 80 digits", total === target ? "The digits have the right sum. An opening is needed at each selected position." : "The sum exceeds the required 160 by one."];
    const [a, b, c, d] = values.map((v, i) => forDigit(v, first + i));
    return `<p>An observer can hash a revealed value forward to a later position. Could those later values form a signature on a different message? leanXMSS uses a variant of WOTS called WOTS+C. <strong>The digits must always add up to 160.</strong> Raising one digit forces another down. That would require an earlier value on a different chain.</p>
      ${formula("Valid digit sequence", m`Σ x<sub>i</sub> = 160`, "Add all 80 digits. The signer tries different randomizers until the sum is exactly 160.")}
      ${worked("Changing the signed digits", `
        ${choices("Try changing the signed digits", "sum", ["As signed", "Hash once", "Lower another digit"], sumStep)}
        <div aria-live="polite"><div class="math">${m`${rest} + (${a} + ${b} + ${c} + ${d}) = ${sum}`}</div><p>${note[sumStep]}</p></div>`)}
      <h3 class="why-target">Why choose 160?</h3>
      <p>The signer hashes from each start to the ring. The verifier hashes from each ring to the end. A sum of 160 leaves 80 of the 240 steps for the verifier. Compare targets 120 and 160 on the graph to see how many extra trials the signer needs to save the verifier 40 hashes.</p>
      <div id="inline-tools">${distribution()}</div>
      ${more("How do you get the probabilities?", `Model the 80 digits as independent, equally likely draws from 0, 1, 2 and 3. Start with all probability at sum zero. For each new digit, split each sum’s probability equally over its four possible successors. The chart shows the middle of the distribution. The reciprocal of the probability of an exact hit gives the expected trial count. See the ${source("scripts/scheme.py", "cost model")}.`)}
      ${more("Why not choose an even higher target?", "A target of 240 would leave no chain hashes for verification. It would also require every digit to be 3. Just one of the possible 160-bit prefixes qualifies. As the target moves farther from 120, the chance of finding a matching digest falls sharply.")}
      ${more("Does WOTS+C always use 80 chains?", 'No. The <a href="https://csrc.nist.gov/csrc/media/Events/2022/fourth-pqc-standardization-conference/documents/papers/sphincs-plus-c-pqc2022.pdf#page=5" target="_blank" rel="noreferrer">WOTS+C construction</a> allows different digest lengths, digit widths and targets. Here leanXMSS uses 160 bits in pairs.')}
      ${more("How does this replace the WOTS+ checksum?", '<a href="https://www.rfc-editor.org/rfc/rfc8391.html#section-3.1.5" target="_blank" rel="noreferrer">WOTS+</a> signs a count of the steps remaining to the chain ends on extra chains. Raising a message digit lowers the count, so a checksum digit must go down. WOTS+C fixes the sum up front and saves those extra chains.')}
      ${more("Does the sum rule make a key safe to reuse?", "No. With two signatures, an observer can start at the earlier of the two openings on each chain. That can leave room to hash forward to a third sequence with the right sum. The observer would still need a message and randomizer that produce those digits.")}`;
  }

  function manyKeys() {
    const count = ["4,294,967,296", "Possible leaf indices", "Every index selects a distinct one-time key under one root."];
    return `<p>Each WOTS+C key can sign once. To use a single public key for many messages, leanXMSS commits to a tree of one-time keys.</p>
      <p>In the toy model, each leaf represented one choice for a single bit. In leanXMSS the signer hashes all 80 chain ends together. <strong>The result is one green leaf, the public key for a single one-time signature.</strong></p>
      ${formula("Tree capacity", m`2<sup>32</sup> = ${count}`, "A 32-bit index selects the one-time key. The same root authenticates all of them.")}
      ${worked("Neighboring one-time keys", `<p>Compare leaf 612 with its neighbor, leaf 613. Expand each to see its 80 chains. The two keys have different secrets and the same Merkle root.</p>`)}
      <nav class="concept-links" aria-label="Operation walkthroughs"><a href="#sign/reserve">Follow the signer</a><a href="#sign/signature">Inspect the bytes</a><a href="#verify/check">Verify</a></nav>
      ${more("What does XMSS stand for?", "The eXtended Merkle Signature Scheme combines Winternitz one-time signatures with a Merkle tree. leanXMSS specifies its own hash inputs, encoding and parameters.")}
      ${more("What is in the long-lived public key?", `A 20-byte Merkle root and a 20-byte public hash parameter, in that order. The signer reuses that public key and changes the one-time leaf index for each new message.`)}
      ${more("Does key generation have to hash every leaf?", `Yes. The ${source("formal/Scheme/Spec.lean", "full key generation algorithm")} computes every one-time public key. The signer can regenerate chain starts from a seed, so it can discard them once it has built the tree.`)}`;
  }

  const repeat = ["×", "Repeated field", "Place this many values in order, one after another."];
  function signatureShape(oneTime) {
    const grid = `<figure class="packed-digest"><figcaption>${oneTime ? "Digest prefix" : "Derived for this view · digest prefix"} · four positions per byte</figcaption><code>0x${bytes.map(byte => `<span>${byte}</span>`).join("")}</code></figure>
      <div class="slot-heading"><h3>80 openings</h3>
        <div class="choice" role="group" aria-label="Display for each opening">
          <button data-slot-mode="digit" aria-pressed="${oneTime}">Digest positions</button><button data-slot-mode="hex" aria-pressed="${!oneTime}">Bytes sent</button>
        </div>
      </div>
      ${inlineReadout()}
      <div class="signature-values" data-mode="${oneTime ? "digit" : "hex"}" role="group" aria-label="Chain values in signature order. Use the arrow keys to inspect a slot.">
        ${digits.map((digit, i) => {
          const hex = openingAt(i).slice(0, 2);
          return `<button class="${chainClass[digit]}" data-opening="${i}" tabindex="${i === 0 ? 0 : -1}" aria-pressed="false" aria-label="Chain ${i}, position ${digit}, first byte ${hex} in hexadecimal"><span>${digit}</span><span>${hex}</span></button>`;
        }).join("")}
      </div>
      <p class="slot-instructions">“Bytes sent” previews the first byte. Select a cell to inspect all 20 bytes. Each group of four goes with <a href="#concepts/digest-byte">one digest byte</a>.</p>`;
    if (!oneTime) return wireLayout(grid);
    return `<p>Each digit selects a position on one chain. The signer reveals the 20-byte value at that position, called an <strong>opening</strong>. Read the rings in chain order to get the 80 openings that form the one-time signature.</p>
      ${formula("One opening", openingFormula(), `On chain ${m`i`}, digit ${m`x<sub>i</sub>`} selects the position. The signer sends the value ${m`y<sub>i</sub>`} at that position.`)}
      ${worked("One opening per chain", grid)}
      ${more("How much space do the openings take?", "The 80 values take 1,600 bytes. Every chain contributes exactly 20 bytes, even when its digit is zero.")}
      ${more("Can I use an opening for a later position?", 'Yes. Hash it once for each step forward. <a href="#concepts/fixed-sum">What stops someone from using that to forge a signature?</a>')}
      ${more("What else does leanXMSS send?", 'The <a href="#sign/signature">full signature</a> also includes the randomizer and a Merkle proof. The leaf index is a separate input.') }`;
  }

  const openingFormula = () => m`y<sub>i</sub> = C<sub>i,x<sub>i</sub></sub>`;
  const signatureFormula = () => m`σ = R ∥ (80 ${repeat} y) ∥ (32 ${repeat} π)`;

  function wireLayout(grid) {
    const fields = ["Randomizer", "Openings", "Siblings"];
    const pathStart = n * (chainCount + 1);
    const offsets = [0, n, pathStart, trace.signature.length / 2];
    const start = offsets[wireField], end = offsets[wireField + 1] - 1;
    const piece = at => `<code class="piece">${trace.signature.slice(2 * at, 2 * (at + n))}</code>`;
    const sibling = pathStart + n * siblingIndex;
    const detail = [
      `${piece(0)}<p>Only the successful randomizer goes into the signature. The verifier can derive all 80 positions directly from it and the other inputs.</p>`,
      grid,
      `<label class="sibling-select">Path sibling <select id="sibling-index">${trace.siblings.map((_, i) =>
        `<option value="${i}" ${i === siblingIndex ? "selected" : ""}>${i} · bytes ${pathStart + n * i} to ${pathStart + n * (i + 1) - 1}</option>`).join("")}</select></label>
        ${piece(sibling)}<p>Height ${siblingIndex}, node ${(e >>> siblingIndex) ^ 1}. <a href="#verify/fold" data-fold="${siblingIndex}">Inspect the parent hash</a></p>`
    ];
    return `<p>The signer sends <strong>2,260 bytes</strong> in three parts, in the order below. The verifier gets the leaf index separately and also needs the 40-byte message and the trusted 40-byte public key.</p>
      ${formula("Wire order", signatureFormula())}
      ${worked("Signature layout", `
        <figure class="wire-layout">
          <div class="wire-meter" aria-hidden="true">${fields.map((_, i) => `<i data-field="${i}"></i>`).join("")}</div>
          <div class="wire-fields" role="group" aria-label="Inspect a signature field">${fields.map((name, i) => `<button data-field="${i}" aria-pressed="${i === wireField}">${name}<small>${(offsets[i + 1] - offsets[i]).toLocaleString("en-US")} bytes</small></button>`).join("")}</div>
        </figure>
        <h4 class="detail-title field-caption">Signature bytes ${start.toLocaleString("en-US")} to ${end.toLocaleString("en-US")}</h4>
        ${detail[wireField]}
        <a class="download-vector" download="leanxmss-example.json">Download all four verification inputs (JSON)</a>`)}
      ${more("What tells the verifier which leaf to use?", `The signing protocol provides the index ${m`e`}. Even though the index lives outside the signature, it enters the digest, the hash addresses and the path calculation. <a href="#verify/check">Try a different index</a>.`)}
      ${more("Where does each opening start?", "Skip the first 20 bytes, then skip 20 bytes per preceding chain. Opening 0 occupies bytes 20 to 39 and opening 79 occupies bytes 1,600 to 1,619. The siblings begin at offset 1,620.")}
      ${more("Why can the signer omit the digits and the chain ends?", "The verifier derives the digits from the same digest inputs. Each opening then gives it a starting point for recovering the corresponding end.")}`;
  }

  function keyRange() {
    const count = [52, "Expansion length", "Read 20 bytes for the public parameter, then 32 bytes for the private randomizer key."];
    const context = ["ctx", "Key generation prefix", "The scheme tag, four zero bytes, the first and last leaf indices and a 22-byte label for key generation."];
    return `<p>How can the signer manage billions of one-time keys? A single <strong>32-byte random seed</strong> lets it regenerate the secrets for any leaf. First, the signer derives two values that all leaves share.</p>
      ${formula("Key derivation", m`P ∥ SK.prf = SHAKE256<sub>${count}</sub>(${context} ∥ S)`, "The signer combines a fixed prefix and the seed, then asks SHAKE256 for 52 bytes. The first 20 are the public hash parameter. The remaining 32 form the private key used to derive the first randomizer for each message.")}
      ${worked("Values shared by every leaf", `
        <dl class="key-parts"><dt>${m`P`} · public hash parameter</dt><dd>${trace.parameter}</dd>
          <dt>${m`SK.prf`} · private randomizer key</dt><dd>${trace.prf}</dd></dl>
        <p>The worked example publishes its seed so you can inspect these derivations. A signer keeps the seed and randomizer key secret.</p>`)}
      ${more("What goes into the key generation prefix?", "The full scheme uses the eight ASCII bytes of <code>leanXMSS</code>, four zero bytes, the two inclusive index bounds <code>00000000</code> and <code>ffffffff</code>, then a 22-byte address of type 9. The next step explains addresses.")}
      ${more("Why is the public parameter part of the key?", `It gives the tree its own hash inputs. Two keys that hash the same value at the same position still hash different inputs when ${m`P`} differs.`)}
      ${more("Does recovering the seed restore all signing state?", "It restores the secret values. It cannot tell the signer which one-time keys have already been used. The signer must also recover an up-to-date record of spent leaves.")}`;
  }


  const prefix = ["first20", "Truncate to 20 bytes", "Keep the leftmost 20 bytes of the 32-byte Keccak-256 output."];
  const addressed = (address = "A", value = "v") => m`H<sub>${address}</sub>(${value}) = ${prefix}(Keccak-256(P ∥ ${address} ∥ ${value}))`;
  const roles = [
    {name: "Starts", words: [5, e, 0, 0], note: "SHAKE256 expands the seed into the starts of all 80 chains at leaf 612."},
    {name: "Step", words: [0, e, 0, 1], note: "Keccak-256 advances chain 0 of leaf 612 from position 1 to position 2. The address names the input position."},
    {name: "Join", words: [1, e, 0, 0], note: "Keccak-256 combines the ordered ends of all 80 chains into leaf 612."},
    {name: "Parent", words: [2, 0, 1, e >> 1], note: "Keccak-256 combines leaves 612 and 613. The last two words identify their parent at height 1, index 306."}
  ];

  function addresses() {
    const {words, note} = roles[role];
    const hex = addressHex(...words);
    const inputs = [
      null,
      ["v", "Chain input", "One 20-byte value. Here it is the value at position 1 on chain 0.", chainNode(0, 1), trace.chains[e][0][1]],
      ["v", "Chain ends", "Concatenate all 80 ends in chain order. They take 1,600 bytes.", "ends"],
      ["v", "Children", "Concatenate the left and right child. Together they take 40 bytes.", "leaf-612 leaf-613", trace.leaves[e] + trace.leaves[e + 1]]
    ];
    const address = ["A", "Hash address", note, ["starts", chainNode(0, 2), "leaf-612", "pair-306"][role], hex];
    const names = role === 3 ? ["Type", "Unused", "Height", "Index"] :
      role === 1 ? ["Type", "Leaf", "Chain", "Position"] : ["Type", "Leaf", "Unused", "Unused"];
    return `<p>Suppose two chains reach the same value. Hashing that value alone would give both chains the same next value. Instead, leanXMSS includes a <strong>22-byte address</strong> in the hash input. This public tweak identifies both the operation and its position in the tree.</p>
      ${role === 0 ? formula("Seed expansion", startsFormula(), "The starts use a different function. SHAKE256 produces 1,600 bytes, enough for all 80 chains.") :
        formula("Tree and chain hashes", addressed(address, inputs[role]), "Chain steps, joins and parents use this rule. Expanding the seed uses SHAKE256 with its own address type.")}
      ${worked("Fields of a hash address", `
        ${choices("Operation at the highlighted position", "role", roles.map(row => row.name), role)}
        <div class="address-fields" aria-live="polite">${words.map((value, i) => `<div>${names[i]}<b>${value}</b><code>${hex.slice([18, 20, 28, 36][i], [20, 28, 36, 44][i])}</code></div>`).join("")}</div>
        <p>${note}</p>
        <p>The address starts with nine zero bytes for the layer and tree number. The bottom row shows the rest in hex. The type takes one byte. Each other field takes four bytes, most significant byte first.</p>`)}
      ${more("Is the address a different hash function?", "The same primitive runs with a different prefix. The type byte separates operations, and the other fields separate positions. This is domain separation. Equal input values no longer force equal outputs at different addresses.")}
      ${more("Why use SHAKE256 for the starts?", "The signer needs 1,600 bytes from a single seed expansion. SHAKE256 can produce that many in one call. A chain step or parent needs just one 20-byte result.")}
      ${more("Does the address have to travel with the signature?", "The verifier reconstructs each address from the leaf index, the operation and its loop indices. The message digest uses a separate input format that binds the public key and index directly.")}`;
  }

  function startsFormula() {
    const length = ["1600", "Output length in bytes", "Split the output into 80 consecutive blocks of 20 bytes.", "starts"];
    const address = ["A", "Chain-start address", "Type 5, the leaf index and two zero words.", "starts", addressHex(5, e)];
    return m`starts = SHAKE256<sub>${length}</sub>(P ∥ ${address}<sub>start</sub>(e) ∥ S)`;
  }

  function starts() {
    return `<p>Each leaf needs 80 secret starting values. The signer derives them together with one SHAKE256 call. Moving to another leaf changes the address while the seed and public parameter stay fixed.</p>
      ${formula("One expansion per leaf", startsFormula(), "Split the output in chain order. Each 20-byte slice is position 0 of one chain.")}
      ${worked("One slice per chain", `
        <label class="sibling-select">Output slice <select id="start-index">${digits.map((_, i) =>
          `<option value="${i}" ${startIndex === i ? "selected" : ""}>Chain ${i} · bytes ${n * i} to ${n * (i + 1) - 1}</option>`).join("")}</select></label>
        <code class="piece" id="start-bytes">${trace.chains[e][startIndex][0]}</code>
        <p>Inspect any pink block to find its slice of the expansion.</p>`)}
      ${more("Why doesn’t each start need its own address?", "One expansion produces a single long string for a leaf. The offset within that string distinguishes the chains. Later steps hash individual values, so their addresses include the chain index.")}
      ${more("What leaks if a digit is zero?", "The opening exposes one 20-byte piece of this output. Anyone can compute the rest of that chain. Recovering the seed or predicting other starts from that piece should remain infeasible.")}`;
  }

  const chainValue = (i, j) => ["C", `Chain ${i}, position ${j}`, `This value is ${j} ${j === 1 ? "hash" : "hashes"} from the secret start.`, chainNode(i, j), trace.chains[e][i][j]];
  const leafHeight = [0, "Leaf height", "Height 0 holds the one-time public keys."];

  function chains() {
    const i = first, j = hashStep;
    const step = ["j", "Input position", "The position before this hash step. The three steps start at 0, 1 and 2."];
    const one = [1, "One hash", "Each application of the addressed hash advances one position."];
    const address = ["A", "Chain-step address", "Type 0, leaf index, chain number and input position.", chainNode(i, j) + " " + chainNode(i, j + 1), addressHex(0, e, i, j)];
    return `<p>Hash each start three times to reach its end. The final four bytes of the address identify the <strong>input position</strong>. For example, the step from position 1 to position 2 uses 1 in the address.</p>
      ${formula("Advance one position", m`C<sub>i,${step}+${one}</sub> = H<sub>${address}(e,i,${step})</sub>(C<sub>i,${step}</sub>)`, "The two subscripts on a chain value give its chain number and position.")}
      ${worked("One step along a chain", `
        ${choices("Step along the chain", "hash-step", ["Step 1", "Step 2", "Step 3"], j)}
        <dl class="key-parts">
          <dt>Input at position ${j}</dt><dd>${trace.chains[e][i][j]}</dd>
          <dt>Type 0 address</dt><dd>${address[4]}</dd>
          <dt>Output at position ${j + 1}</dt><dd>${trace.chains[e][i][j + 1]}</dd>
        </dl>`)}
      ${more("Which hashes can run in parallel?", "All 80 chains can advance in parallel. Within one chain the output of each step is the input to the next. Reaching all 80 ends takes 240 chain hashes.")}
      ${more("Which bytes go into each step?", `${addressed()}. Each step hashes a 20-byte public parameter, a 22-byte address and one 20-byte chain value. <a href="#keygen/addresses">Inspect the address layout</a>.`)}`;
  }

  function join() {
    const last = chainCount - 1;
    const address = ["A", "Join address", "Type 1, the leaf index and two zero words.", "ends", addressHex(1, e)];
    const index = i => [i, "Chain index", `Chain ${i} supplies this end.`, chainNode(i, 3)];
    return `<p>Hash the 80 ends together in chain order. The result is both the <strong>one-time public key</strong> and a leaf of the Merkle tree.</p>
      ${formula("One-time public key", m`X<sub>${leafHeight},e</sub> = H<sub>${address}<sub>join</sub>(e)</sub>(C<sub>${index(0)},3</sub> ∥ … ∥ C<sub>${index(last)},3</sub>)`, "The 20-byte public parameter and 22-byte address precede the 1,600 bytes of chain ends. Keep the first 20 bytes of the hash.")}
      ${worked("From chain ends to a leaf", `
        <p>Follow the blue ends to the green leaf. The first and last ends are ${m`${chainValue(0, 3)}<sub>${index(0)},3</sub>`} and ${m`${chainValue(last, 3)}<sub>${index(last)},3</sub>`}. The join includes all 80, even in a zoomed view.</p>
        <code class="piece">${trace.leaves[e]}</code>`)}
      ${more("Why a single hash instead of a Merkle tree of chain ends?", "Every signature supplies one opening for every chain. The verifier already reconstructs all 80 ends. There is no subset to authenticate separately, so the signer can commit to the whole list with one hash.")}
      ${more("Does one hash mean one Keccak permutation?", "Keccak-256 absorbs 136 bytes per block. The 1,642-byte input, including its public prefix, takes 13 permutations with padding. Deriving the starts takes another 12 and advancing the chains takes 240, for a total of 265 per leaf.")}
      ${more("Can the verifier stream the ends?", "Yes. Once it knows the digits, it can finish one chain at a time and absorb each 20-byte end into the same Keccak-256 state. It must finalize only after the last end.")}`;
  }

  function merkle() {
    const left = ["left", "Left child", "The 20-byte left input to the parent hash.", "leaf-612", trace.leaves[e]];
    const right = ["right", "Right child", "The 20-byte right input to the parent hash.", "leaf-613", trace.leaves[e + 1]];
    const parent = ["X", "Merkle parent", "The first index is the height and the second is the node index at that height.", "pair-306", trace.pairs[306]];
    const a = ["A", "Parent address", "Type 2 and a zero key-pair word, followed by the height and index of the output node.", "pair-306", addressHex(2, 0, 1, 306)];
    return `<p>Now pair the one-time public keys and hash each pair. Each type 2 address identifies the <strong>parent</strong> by its height and its index at that height. Repeat with the new parents until only the root remains.</p>
      ${formula("Merkle parent", m`${parent}<sub>ℓ,k</sub> = H<sub>${a}(ℓ,k)</sub>(${left} ∥ ${right})`, "Heights start at zero at the leaves. The root has height 32 and index 0.")}
      <p>Publish ${m`root ∥ P`}. The 20-byte root and 20-byte public parameter together form the long-lived public key.</p>
      ${worked("From leaves to a parent", `<p>Hash leaves 612 and 613 together to get their parent.</p>
        <dl class="key-parts"><dt>Height 1 · node 306</dt><dd>${trace.pairs[306]}</dd></dl>
        <p>Hash this value with its neighbor at index 307 to get node 153 at height 2. The dashed line skips the upper levels.</p>`)}
      ${more("What does the signer retain after key generation?", `The specified signer stores the seed, public parameter, private randomizer key and root. It also caches the nodes from height 10 through 32. This trades storage for work when retrieving a <a href="#sign/path">signature’s path</a>.`)}
      ${more("Does the verifier need the cache?", "No. The verifier works with the public key and the sibling hashes in the signature. The signer’s choice of storage has no effect on verification.")}
      ${more("Why publish the parameter alongside the root?", "The parameter is an input to every chain step, join and parent hash. The root alone gives the verifier no way to reconstruct those hashes.")}`;
  }

  function reserve() {
    const spent = reservation > 0;
    const note = [
      "The next unused index is 612. When a signing request arrives, the signer must save 613 as the next unused index before using key 612.",
      "The signer has saved 613. It can now sign this request with key 612. Select “After restart” to see what happens if the signer crashes after signing.",
      "On restart the signer reads 613. Even if it cannot tell whether the signature reached anyone, it will never assign 612 to another message. The next step traces the original signature."
    ];
    return `<p>Each new message needs a fresh one-time key. <strong>Reserving a leaf means recording it as spent before signing.</strong> If the signer sends a signature first and then crashes, it could forget that the leaf was used.</p>
      <p>The signer supplies the index ${m`e`} to the signing algorithm. If the signer allocates leaves in order, a persistent counter can track the next unused index across restarts.</p>
      ${worked("Tracking the next free leaf", `
        ${choices("Reservation state", "reserve", ["Before signing", "Reserve 612", "After restart"], reservation)}
        <div class="allocator" role="status"><span>Leaf 612<b>${spent ? "Spent" : "Available"}</b></span><span>Stored next index<b>${spent ? 613 : 612}</b></span></div>
        <p>${note[reservation]}</p>`)}
      ${more("What if the signature never reached the network?", "If the signer saved the signature, it can retransmit those bytes. If its state is uncertain, leave the index spent. Sacrificing one leaf is safe. Reusing it for a different message can expose earlier chain values.")}
      ${more("Is this part of slashing protection?", "Slashing protection checks consensus rules. Reserving a leaf enforces a separate cryptographic constraint. Two legitimate duties can still expose the same one-time key if their signatures reuse an index.")}
      ${more("Can the index be an Ethereum slot?", "A protocol can define an index mapping. It must fit in 32 bits and ensure distinct signing requests under the same key never reuse an index, including requests for different duties in one slot.")}
      ${more("What if two replicas sign with the same key?", "They need disjoint index ranges or an atomic reservation in shared durable storage. Restoring a stale snapshot of the index record can also lead to reuse.")}`;
  }

  function digestMath() {
    const digest = ["D", "Digest for this input", `The first 20 bytes of the Keccak-256 output give 80 two-bit digits. Their sum is ${sample.sum}.`, "openings", sample.digest];
    const signing = steps[current].scene === "digest";
    const randomizer = ["R", signing ? `Randomizer on trial ${trial + 1}` : "Randomizer",
      signing && sample !== signed ? "This trial misses the target. Increment this 20-byte number to try again." : "These 20 bytes begin the signature.", "randomizer", signing ? sample.randomizer : signed.randomizer];
    const framed = ["M′", "Framed message", "A 20-byte prefix and the 40-byte message make 60 bytes.", "message", trace.frame + (sample.message || trace.message)];
    const index = sample.index ?? e;
    const leaf = ["e", "Leaf index", `The verifier takes index ${index} separately from the signature.`, "leaf-" + index];
    const be = ["BE32", "Big-endian integer", `Write ${index} in four bytes, most significant first.`, "leaf-" + index, index.toString(16).padStart(8, "0")];
    return m`${digest} = Keccak-256(${randomizer} ∥ P ∥ root ∥ ${framed} ∥ ${be}(${leaf}))`;
  }

  function sumCheck(verifying) {
    const ok = sample.sum === target;
    const total = [sample.sum, "Sum of these 80 digits", ok ? "The positions meet the sum requirement." : "This input misses the target of 160.", "openings"];
    const verdict = verifying ? (ok ? "Sum passes" : "Reject") : (ok ? "Use this trial" : "Try again");
    return `<div class="sum-check" role="status">${m`Σ x<sub>i</sub> = ${total}`}<span class="verdict ${ok ? "" : "rejected"}">${verdict}</span></div>`;
  }

  function framing() {
    const input = m`${["M", "Message", "The 40 bytes supplied to this hash.", "message", sample.message || trace.message]}`;
    return more("How is the message framed?", `Prefix the 40-byte message ${input} with <code>00 12</code> and the 18 ASCII bytes of <code>leanXMSS:h32w4T160</code>. The first byte selects the mode. The next is the context length in hex. This makes a 60-byte framed message and a 124-byte input to the digest hash.`);
  }

  function digest() {
    const initial = ["R", "Initial randomizer", "Take the first 20 hash bytes as a big-endian integer.", "", trials[0].randomizer];
    const zero = [0, "Initial offset", "Begin the search at offset zero."];
    const c = ["c", "Trial offset", "Add one after each failed attempt. The first trial uses zero and the eighth uses seven."];
    const bits = [160, "Randomizer width", "The 20-byte randomizer wraps around after 160 bits."];
    const r = ["R", "Candidate randomizer", "Encode the resulting integer as exactly 20 big-endian bytes.", "", sample.randomizer];
    const two = [2, "Binary base", "A power of two gives the number of possible bit strings of the specified length."];
    const formulae = m`${initial}<sub>${zero}</sub> = ${prefix}(Keccak-256(SK.prf ∥ P ∥ M′ ∥ BE32(e)))` +
      m`${r} = (${initial}<sub>${zero}</sub> + ${c}) mod ${two}<sup>${bits}</sup>` + digestMath();
    return `<p>The signer has chosen a leaf. Now it needs a digest whose 80 digits sum to <strong>160</strong>. The message and leaf index stay fixed. Only the randomizer changes.</p>
      ${formula("Randomizer search", formulae, `Derive the initial randomizer with the private randomizer key. Read those 20 bytes as a big-endian integer. Start the offset ${m`${c}`} at zero. After each miss, add one to the offset, encode ${m`${r}`} in 20 bytes and recompute the digest.`)}
      <p>Read the 80 digits from each new digest. Keep the <strong>first match</strong>.</p>
      ${worked("Randomizer trials", `
        <div id="inline-tools"><figure class="trial-table">
          <figcaption>Trial number and digit sum</figcaption>
          <div class="trials" role="group" aria-label="Choose a randomizer trial">${trials.map((test, i) =>
          `<button data-trial="${i}" aria-pressed="${trial === i}"><span><span class="sr-only">Trial </span>${i + 1}</span> <b><span class="sr-only">Sum </span>${test.sum}</b></button>`).join("")}</div>
          <dl class="key-parts" aria-live="polite">
            <dt>Trial ${trial + 1}, offset ${trial} · randomizer</dt><dd>${sample.randomizer.slice(0, -2)}<mark>${sample.randomizer.slice(-2)}</mark></dd>
            <dt>First 20 digest bytes</dt><dd>${sample.bytes.join("")}</dd>
          </dl>
        </figure></div>
        <div aria-live="polite">
          ${sumCheck(false)}
          <p>${sample === signed ? "Trial 8 is the first match. Keep this randomizer and open the chains at these positions." :
            `This trial misses. Increment the last byte from <code>${sample.randomizer.slice(-2)}</code> to <code>${trials[trial + 1].randomizer.slice(-2)}</code> and hash again.`}</p>
        </div>
        ${sample === signed ? "" : `<button class="trial-next" data-increment>Try the next randomizer</button>`}`)}
      ${more("Why not start the randomizer at zero?", "The offset starts at zero. The private key makes the first randomizer unpredictable. Otherwise, an attacker could search in advance for two messages that select the same chain positions at one leaf. Signing one would reveal the openings for both.")}
      ${more("Is it typical to find a match this quickly?", `No. With uniformly distributed digests, a match takes about 84,352 trials on average. The ${vectorLink} finds one in eight trials. <a href="#concepts/fixed-sum">Compare the probabilities</a>.`)}
      ${more("What if the last byte is ff?", "The increment carries into the next byte to the left. The integer wraps to zero only if all 20 bytes were ff.")}
      ${more("Can the search fail?", `Yes. After ${m`${two}<sup>${[32, "Search bound", "The largest allowed offset is 4,294,967,295."]}</sup>`} unsuccessful attempts the signer returns failure. It never sends openings for an invalid sum.`)}
      ${more("Does the verifier check that this was the first match?", "No. The verifier lacks the private randomizer key. It checks the one public randomizer in the signature, including the resulting digit sum and root.")}
      ${framing()}`;
  }

  function openValues() {
    return `<p>The signer now has 80 digits. Each digit tells the signer how many times to hash one chain’s secret start. The white rings mark the 20-byte values the signer copies into the signature, in chain order.</p>
      ${formula("Selected chain value", openingFormula(), "For digit 0, the signer sends the secret start itself. For digit 3, the signer sends the chain end. Both take 20 bytes.")}
      ${worked("From digits to openings", `
        ${digitTiles()}
        ${inlineReadout()}
        <p>Across the 80 chains the signer takes 160 steps. This digest selects 10 starts, 33 intermediate values and 37 ends.</p>`)}
      ${more("Why can’t I claim a higher digit by hashing forward?", 'A higher digit would force a lower digit on another chain. <a href="#concepts/fixed-sum">Try changing the digits</a>.')}
      ${more("Does the signer include every chain end?", "Only a digit of 3 sends the end directly. In every other case the verifier starts at the opening and computes the end.")}`;
  }

  function path() {
    const bottom = ["π", "First sibling", "At height 0 the sibling is itself a leaf.", "leaf-613", trace.siblings[0]];
    const top = ["π", "Final sibling", "The last sibling sits immediately below the root.", "upper", trace.siblings[31]];
    const zero = [0, "Leaf height", "The path starts at the leaf.", "leaf-613"];
    const last = [31, "Last path index", "Combining this sibling with the current value yields the candidate root.", "upper"];
    return `<p>The openings let the verifier recover a single one-time public key. To connect it to the long-lived public key, the signer adds a <strong>Merkle authentication path</strong> of 32 sibling hashes, ordered from the leaf up.</p>
      ${formula("Authentication path", m`${bottom}<sub>${zero}</sub> ∥ … ∥ ${top}<sub>${last}</sub>`, "Each sibling takes 20 bytes. The leaf index determines the order of the two inputs at each parent.")}
      ${worked("Siblings along the path", `
        <div class="path-list">
          <a href="#verify/fold" data-fold="0">Sibling 0 · leaf 613</a>
          <a href="#verify/fold" data-fold="1">Sibling 1 · the parent of leaves 614 and 615</a>
          <a href="#verify/fold" data-fold="10">Sibling 10 · first cached sibling</a>
          <a href="#verify/fold" data-fold="31">Sibling 31 · input to the root hash</a>
        </div>
        <p>The signer rebuilds the first ten siblings and reads the rest from the cache it saved during key generation. Select a sibling to see how the verifier uses it.</p>`)}
      ${more("Where does the signer get the siblings?", "The signing algorithm rebuilds the subtree beneath the height-10 ancestor to recover siblings 0 through 9. It reads siblings 10 through 31 from the upper tree cached at key generation.")}
      ${more("What does rebuilding the subtree cost?", `Building the leaves takes 271,360 Keccak permutations. The internal nodes add 1,023. With the first randomizer and the openings, that makes 272,556 before the search. Each trial adds one permutation. See the ${source("formal/Statements/Costs.lean", "cost analysis")}.`)}
      ${more("Could the signer cache more?", "Yes. Caching lower levels saves regeneration work at the cost of more storage. The verifier always receives the same 32 siblings.")}`;
  }

  const cases = [signed, wrongIndex, otherMessage, otherOpening, otherSibling];
  const caseLabels = ["As signed", "Index 611", "Other message", "Edit opening", "Edit sibling"];

  function casesFor(indices) {
    return `<div class="choice cases" role="group" aria-label="Verification input">${indices.map(i =>
      `<button data-case="${i}" aria-pressed="${sample === cases[i]}">${caseLabels[i]}</button>`).join("")}</div>`;
  }

  function check() {
    const inputs = [0, 1, 2];
    if (sample === otherOpening || sample === otherSibling) inputs.push(cases.indexOf(sample));
    const explanation = sample === wrongIndex ?
      `Changing only the index changes the digest. The new digits sum to ${sample.sum}, so the verifier rejects before hashing any openings.` :
      sample === otherMessage ?
      "This example uses a different message chosen to pass the sum check. The first digest byte changes from <code>0x77</code> to <code>0xac</code>. Can the same openings still reconstruct the published root?" :
      sample === signed ?
      "The signature stays fixed. Change just the leaf index, then just the message. Which change can the verifier detect from the digit sum alone?" :
      "The edited bytes come after the randomizer. They leave the digest unchanged. Continue to see where the edit first affects verification.";
    return `<p>The signature gives the verifier 80 openings. Which position does each one belong to? The verifier takes the randomizer from the first 20 bytes and hashes it with the public key, message and leaf index to recover the digits.</p>
      ${formula("First check", digestMath() + m`Σ x<sub>i</sub> = 160`, "Read the first 20 digest bytes as 80 two-bit digits. Reject if their sum differs from 160. If the sum passes, the verifier still needs to check the openings.")}
      ${worked("Checking the digit sum", `
        ${casesFor(inputs)}
        ${sumCheck(true)}
        <p>${explanation}</p>
        ${digitTiles(true)}`)}
      ${more("What could still be wrong if the sum passes?", 'The digest does not include the openings or sibling hashes. An edit to either leaves the sum unchanged. <a href="#verify/finish">Follow the openings</a> to see how the verifier checks them.')}
      ${more("What does the verifier check before hashing?", "The public key and message must each be 40 bytes, the signature exactly 2,260 bytes and the index an unsigned 32-bit integer.")}
      ${more("Could a correct root hide an invalid digit sum?", `Yes. The ${source("formal/Tests/Spec.lean#L335-L349", "reference tests")} include correctly opened chains for sums 159 and 161. Both sets of openings would reconstruct the published root. The sum check rejects both.`)}
      ${more("Why does the verifier skip the search?", "The signature contains the successful randomizer. To check the resulting positions, the verifier needs neither the starting randomizer nor the number of attempts.")}`;
  }

  function finish() {
    const changed = sample === otherMessage || sample === otherOpening;
    const count = [80, "Verifier’s chain steps", "A total of 80 steps remain, distributed across all the chains."];
    const note = sample === otherMessage ? "Opening 0 still starts with <code>0x34</code>. The new digest puts it at position 2 instead of 1, so the verifier hashes it once instead of twice and gets a different end." :
      sample === otherOpening ? "Opening 0 now starts with <code>0x35</code> instead of <code>0x34</code>. The position stays at 1. The changed input produces a different chain end." :
      sample === otherSibling ? "A path sibling changed. Every chain end and the reconstructed leaf are still the same. The edit first matters in the parent hash." : "";
    return `<p>The verifier places each opening at the position given by its digit. From position ${m`x<sub>i</sub>`}, it takes ${m`3 − x<sub>i</sub>`} hashes to reach the end. The verifier then hashes all 80 ends together to reconstruct the leaf.</p>
      ${formula("Total chain hashes for verification", m`Σ (3 − x<sub>i</sub>) = 80 × 3 − 160 = ${count}`, "The signer covered 160 of the 240 steps to reach the openings. The remaining 80 steps are spread across the chains. One chain might need three hashes and another none.")}
      ${worked("Hash steps per chain", `
        ${note ? `<p>${note}</p>` : ""}
        ${changed ? "" : choices("Highlight chain steps", "side", ["Signer", "Verifier"], showSigner ? 0 : 1)}
        ${digitTiles()}
        ${inlineReadout()}
        <p id="end-explanation"></p>
        <dl class="key-parts"><dt id="end-title"></dt><dd id="end-value"></dd>${showSigner ? "" : `<dt>Reconstructed leaf</dt><dd>${(sample.fold || trace.fold)[0]}</dd>`}</dl>`)}
      ${more("How can the verifier hash without the seed?", `Only the signer needs to derive the starts. Every step after an opening uses the public rule ${addressed()}. The leaf index, chain number and input position specify the address.`)}
      ${more("Why send openings if verification needs the ends?", "The ends are fixed before the signer chooses a message. Sending only the ends would let anyone repeat the claim. The openings link the ends to the positions selected by this message.")}`;
  }

  function fold() {
    const next = level + 1;
    const index = e >>> level;
    const parent = index >>> 1;
    const pathStart = n * (chainCount + 1 + level);
    const currentValue = (sample.fold || trace.fold)[level];
    const sibling = level === 0 && sample.sibling || trace.siblings[level];
    const address = addressHex(2, 0, next, parent);
    const fields = [
      ["P", "Public parameter", "These bytes prefix every parent hash in this tree.", "parameter", trace.parameter],
      ["A", "Parent address", `Type 2, zero key-pair word, height ${next}, node index ${parent}.`, "parent", address],
      ["V", "Reconstructed value", level ? "The result of the preceding parent hash." : "The leaf reconstructed from the openings.", "current", currentValue],
      ["π", "Signature sibling", `Signature bytes ${pathStart} to ${pathStart + n - 1}.`, "sibling", sibling]
    ];
    if (index & 1) [fields[2], fields[3]] = [fields[3], fields[2]];
    const two = [2, "Binary tree", "Every increase in height halves the node count."];
    const zeros = ["00", "Zero byte", "Set the layer and tree number to zero.", "parent", address.slice(0, 18)];
    const nine = [9, "Prefix length", "One byte for the layer and eight bytes for the tree number."];
    const type = ["02", "Parent hash", "The type byte selects the Merkle parent operation.", "parent", "02"];
    const be = ["BE32", "Big-endian word", "Write the argument in four bytes, most significant first."];
    const zero = [0, "Unused field", "The key-pair field is zero in a parent address.", "parent", "00000000"];
    const h = ["ℓ", "Parent height", `Here the output is at height ${next}. The first parent has height 1 and the root has height 32.`, "parent", address.slice(28, 36)];
    const k = ["k", "Parent index", `Here the output is node ${parent} at height ${next}.`, "parent", address.slice(36)];
    const layout = m`${fields[1]} = (${nine} ${repeat} ${zeros}) ∥ ${type} ∥ ${be}(${zero}) ∥ ${be}(${h}) ∥ ${be}(${k})`;
    return `<p>The verifier has reconstructed a leaf. Which path connects it to the root? At each level, <strong>the leaf index determines both the child order and the parent address.</strong> Start with the least significant bit and use one bit per level.</p>
      ${formula("Parent address in bytes", layout, `At parent height ${m`${h}`} use index ${m`${k} = ⌊e ÷ ${two}<sup>${h}</sup>⌋`}. Hash the 20-byte public parameter, 22-byte address and two 20-byte children in order with Keccak-256. Keep the first 20 bytes for the next level.`)}
      ${worked("Inputs to a parent hash", `
        <div class="loop-control"><button id="level-prev" aria-label="Previous path hash" ${level === 0 ? "disabled" : ""}>−</button>
          <select id="level" aria-label="Merkle path hash">${trace.siblings.map((_, i) => `<option value="${i}" ${i === level ? "selected" : ""}>Sibling ${i} · parent height ${i + 1}</option>`).join("")}</select>
          <button id="level-next" aria-label="Next path hash" ${level === height - 1 ? "disabled" : ""}>+</button></div>
        <div class="parent-input">${fields.map(field => `<div data-part="${field[0]}"><span>${m`${field}`} ${field[1]}</span><code>${field[4]}</code></div>`).join("")}</div>
        <p>Signature bytes ${pathStart} to ${pathStart + n - 1} supply sibling ${level}. Bit ${level} of index ${e} is ${index & 1}, so the sibling goes on the ${index & 1 ? "left" : "right"}.${next === height ? " This last hash produces the candidate root." : ""}</p>
        <div class="fold-shortcuts">${[[0, "First hash"], [9, "Height 10"], [31, "Root hash"]].map(([i, label]) =>
          `<button data-jump="${i}" aria-pressed="${level === i}">${label}</button>`).join("")}</div>`)}
      ${more("Can I use an SSZ Merkle branch helper?", "The index arithmetic is familiar, but the parent hash differs. A generic hash of two 32-byte children would omit the public parameter and address, use the wrong child width and produce the wrong result.")}
      ${more("Why does the address use the parent coordinates?", "Both children feed a single operation. Its output has a unique height and node index. The signer and verifier can derive both from the same leaf index without sending any address bytes.")}
      ${more("Can I use a JavaScript shift for the parent index?", 'Shift the current unsigned index right by one at each level. A single <code>index &gt;&gt;&gt; 32</code> at the root returns the original index because <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Unsigned_right_shift#description" target="_blank" rel="noreferrer">JavaScript reduces the shift count modulo 32</a>. The root index must be zero. <a href="#verify/fold" data-fold="31">Inspect the root address</a>.')}`;
  }

  function compare() {
    const folded = sample.fold || trace.fold;
    const candidate = folded.at(-1);
    const accepted = candidate === trace.root;
    const value = ["V", "Candidate root", "The verifier computed this 20-byte value from the openings and all 32 sibling hashes.", "root", candidate];
    const test = accepted ? ["=", "Equal roots", "Every byte matches. The signature passes the last check."] :
      ["≠", "Unequal roots", "At least one byte differs, so the verifier rejects."];
    const trusted = ["root", "Trusted root", "The expected 20 bytes come from the public key, independently of the signature.", "published", trace.root];
    const explanation = sample === otherMessage ? "Only the message changed. Its first digest byte changed from 0x77 to 0xac. The sum still passes, but the openings start at different positions." :
      sample === otherOpening ? "Changing byte 20 from 0x34 to 0x35 leaves the digest unchanged. Chain 0 now ends at a different value, so the reconstructed leaf changes." :
      sample === otherSibling ? "Only byte 1,620 changed, from 0x24 to 0x25. The leaf stays the same. The first parent changes, and so does every parent above it." :
      "The 80 openings reconstruct leaf 612. The 32 siblings lead back to the published root. Try editing one opening, then one sibling. Which edit leaves the reconstructed leaf unchanged?";
    return `<p>The digits passed the sum check. Now <strong>all 20 bytes of the reconstructed root must match the root in the public key.</strong> A match verifies this signature for this message and leaf index.</p>
      ${worked("Changing one input", `
      ${casesFor([0, 2, 3, 4])}
      <dl class="comparison"><dt>Reconstructed leaf</dt><dd>${folded[0]}</dd><dt>Candidate root</dt><dd>${candidate}</dd><dt>Published root</dt><dd>${trace.root}</dd></dl>
      <div class="sum-check" role="status">${m`${value}<sub>32</sub> ${test} ${trusted}`}<span class="verdict ${accepted ? "" : "rejected"}">${accepted ? "Valid for this key, index and message" : "Invalid leanXMSS signature"}</span></div>
        <p>${explanation}</p>`)}
      ${more("Can the verifier tell what went wrong?", "A root mismatch alone cannot distinguish a bad opening from a bad sibling or a different message. Here you can switch between the original and edited inputs to see where the computations diverge. A verifier normally sees just one signature.")}
      ${more("Does a match prove this leaf was used only once?", 'No. Two different signatures under the same leaf could both pass. The signer must protect its <a href="#sign/reserve">reservation record</a>.')}
      ${more("Does this authorize a validator duty?", "The client still has to associate the key with a validator, check the expected message and enforce the duty’s index rules. A client can reserve part of the index space and reject an otherwise valid signature there.")}
      ${more("What does verification cost?", `A valid signature takes 114 Keccak-256 calls. One hashes the message inputs, 80 complete the chains, one joins the ends and 32 fold the path. The join absorbs 13 blocks, so the total is 126 Keccak permutations. See the ${source("formal/Statements/Costs.lean", "formal cost bounds")}.`)}
      ${more("What does the security proof cover?", `The ${source("formal/Statements/Security.lean", "Lean theorem")} establishes 159-bit strong unforgeability for one full tree in the random permutation model. It counts an adversary’s permutation queries and the final verification. It assumes a classical attacker, fresh leaf indices and a uniformly random seed. It does not cover quantum attackers or the shortened tree described under Worked example.`)}`;
  }

  const steps = [
    {op: "concepts", scene: "intro", title: "How leanXMSS works", view: "One root, two messages", nextLabel: "Start with the toy model", body: introduction},
    {op: "concepts", id: "one-time-signature", scene: "choose", title: "A one-time signature", view: "One key, 16 possible messages", body: chooseMessage},
    {op: "concepts", scene: "reveal", title: "Signing reveals one choice per bit", view: "One message signed", nextLabel: "What if we sign twice?", body: revealMessage},
    {op: "concepts", scene: "reuse", title: "Why only once?", view: "Reusing the same key", nextLabel: "Why use hash chains?", body: reuseMessage},
    {op: "concepts", id: "one-time-key", scene: "one-key", title: "Why use hash chains?", view: "From pairs to a chain", subtitle: "Two ways to encode two bits", nextLabel: "Read a digest byte", body: oneKey},
    {op: "concepts", id: "digest-byte", scene: "byte", title: "How four chains encode one byte", view: "Four chains, one byte", subtitle: "Read two bits per ring from left to right", nextLabel: "Where do the digits come from?", body: digestByte},
    {op: "concepts", id: "message-digest", scene: "inputs", title: "Where do the digits come from?", view: "Inside the message digest", subtitle: "124 input bytes, 32 output bytes, 80 digits", nextLabel: "See all 80 chains", body: messageDigest},
    {op: "concepts", id: "signature-shape", scene: "signature", title: "What does the signer reveal?", view: "One-time signature", subtitle: "One ring per transmitted chain value", nextLabel: "Why a fixed sum?", body: () => signatureShape(true)},
    {op: "concepts", id: "fixed-sum", scene: "sum", title: "Why constrain the digits?", view: "Changing a digit", subtitle: "White rings mark the original openings", nextLabel: "Zoom out to the tree", body: sumLesson},
    {op: "concepts", id: "merkle-tree", scene: "overview", title: "One root for billions of keys", view: "Merkle tree", subtitle: "80 chains, one green leaf, one use", nextLabel: "Trace key generation", body: manyKeys},
    {op: "keygen", scene: "overview", title: "What comes from the seed?", view: "One seed", subtitle: "All one-time keys share the same public parameter", body: keyRange},
    {op: "keygen", scene: "addresses", title: "How hash addresses work", view: "Tweaked hashes", subtitle: "One address per operation and position", body: addresses},
    {op: "keygen", scene: "starts", title: "Derive the chain starts", view: "Chain starts", subtitle: "Each pink block holds one secret start", body: starts},
    {op: "keygen", scene: "chains", title: "Hash each chain forward", view: "One-time key", subtitle: "The arrow marks one hash step", body: chains},
    {op: "keygen", scene: "join", title: "Join the 80 chain ends", view: "Chain join", subtitle: "One ordered input, 80 ends", body: join},
    {op: "keygen", scene: "merkle", title: "Build the Merkle root", view: "Merkle tree", subtitle: "Parent addresses bind each hash to its position", body: merkle},
    {op: "sign", scene: "reserve", title: "Reserve a fresh leaf", view: "Signing state", body: reserve},
    {op: "sign", scene: "digest", title: "Find a valid randomizer", view: "Digest positions", subtitle: "White rings mark the positions chosen by the digest", body: digest},
    {op: "sign", scene: "open", title: "Reveal one value per chain", view: "Chain openings", subtitle: "Each white ring marks a value in the signature", body: openValues},
    {op: "sign", scene: "path", title: "Attach the sibling hashes", view: "Authentication path", subtitle: "Dashed rings mark siblings supplied by the signature", body: path},
    {op: "sign", scene: "signature", title: "What the signer sends", view: "Signature openings", subtitle: "One ring per transmitted chain value", body: () => signatureShape(false)},
    {op: "verify", scene: "check", title: "Recover the digits", view: "Chain positions", subtitle: "The verifier derives the positions from public inputs", nextLabel: "Check the openings", body: check},
    {op: "verify", scene: "finish", title: "Complete the chains", view: "Chain ends", subtitle: "Start at each white ring and hash toward the join", body: finish},
    {op: "verify", scene: "fold", title: "Authenticate the leaf index", view: "Inside a parent hash", subtitle: "82 input bytes, 20 output bytes", nextLabel: "Compare the roots", body: fold},
    {op: "verify", scene: "compare", title: "Compare the roots", view: "Root comparison", subtitle: "Reconstructed and published roots", body: compare},
  ];

  const opNames = {concepts: "Concepts", keygen: "Key generation", sign: "Signing", verify: "Verification", quiz: "Quiz"};
  const pathFor = step => "#" + step.op + "/" + (step.id || step.scene);
  const quiz = createQuiz(trace.revision, steps, pathFor, opNames);
  steps.push(...quiz.questions, quiz.results);
  const quizStart = steps.indexOf(quiz.questions[0]);
  const resultsIndex = steps.indexOf(quiz.results);
  const contents = byId("contents");
  for (const [op, name] of Object.entries(opNames)) {
    const group = document.createElement("optgroup");
    group.label = name;
    steps.forEach((step, i) => {
      if (step.op === op) group.append(new Option(step.title, i));
    });
    contents.append(group);
  }
  contents.onchange = () => go(Number(contents.value));
  const bank = byId("bank");
  bank.add(new Option(`All ${chainCount} chains`, "all"));
  for (let i = 0; i < chainCount; i += 4) bank.add(new Option(`Chains ${i} to ${i + 3}`, i));
  const introMessages = byId("intro-messages");
  const introButtons = Array.from(introMessages.children);
  let introIndex = 0;
  introButtons.forEach((button, i) => {
    button.onclick = () => {
      introIndex = i;
      drawScene(false);
    };
  });
  const overviewLeaf = byId("overview-leaf");
  Object.keys(trace.leaves).forEach(n => overviewLeaf.add(new Option(`Leaf ${n} · ${chainCount} chains`, n)));
  const lesson = byId("lesson");

  function pickSecret(index) {
    message[Math.floor(index / 2)] = index % 2;
    const button = lesson.querySelector(`[data-pick="${index}"]`);
    for (const choice of button.parentElement.querySelectorAll("button")) {
      choice.setAttribute("aria-pressed", String(choice === button));
    }
    drawScene(false);
  }

  const vector = {
    label: "ethereum/lean-xmss · formal/Tests/Spec.lean · lowSignature",
    revision: trace.revision,
    publicKey: "0x" + trace.root + trace.parameter,
    message: "0x" + trace.message,
    signature: "0x" + trace.signature,
    leafIndex: e,
    expected: {schemeValid: true, digitSum: target, digest: "0x" + signed.digest, leaf: "0x" + trace.fold[0], root: "0x" + trace.root}
  };
  const vectorUrl = URL.createObjectURL(new Blob([JSON.stringify(vector, null, 2) + "\n"], {type: "application/json"}));
  document.querySelector(".download-vector").href = vectorUrl;
  byId("public-key").innerHTML = `<div data-key="root">${m`root`} · 20 bytes<code>${trace.root}</code></div>
    <div data-key="parameter">${m`P`} · 20 bytes<code>${trace.parameter}</code></div>`;

  function drawLesson() {
    const step = steps[current];
    notation.close();
    sample = step.scene === "digest" ? trials[trial] : step.op === "verify" ? verification : signed;
    const sameStep = lesson.dataset.step === String(current);
    const expanded = sameStep ? Array.from(lesson.querySelectorAll("details"), el => el.open) : [];
    lesson.dataset.step = current;
    const inQuiz = step.op === "quiz", summary = step === quiz.results;
    const title = summary ? `${quiz.score()} of ${quiz.questions.length} correct` : step.title;
    lesson.innerHTML = '<h2 id="step-title" tabindex="-1">' + title + '</h2>' + step.body();
    modelTools.replaceChildren();
    placeTools();
    byId("quiz-progress").hidden = !inQuiz || summary;
    byId("lesson-keys").hidden = inQuiz;
    byId("quiz-keys").hidden = !inQuiz || summary;
    if (inQuiz) byId("quiz-keys").innerHTML = quiz.graded(step) ? "<kbd>→</kbd> Continue" : "<kbd>Tab</kbd> Focus answers <kbd>↑</kbd><kbd>↓</kbd> Choose <kbd>Enter</kbd> Check";
    byId("quiz-topic").hidden = !inQuiz;
    byId("retake").hidden = !summary || quiz.score() === quiz.questions.length;
    byId("take-quiz").hidden = step.scene !== "compare";
    byId("next").disabled = inQuiz && !quiz.canAdvance(step);
    contents.querySelector(`option[value="${resultsIndex}"]`).disabled = !quiz.complete();
    if (inQuiz) {
      byId("questions").hidden = true;
      byId("quiz-topic").textContent = step.topic;
      byId("quiz-progress").textContent = `${quiz.answered()} of ${quiz.questions.length} answered`;
      byId("next-label").textContent = quiz.action(step);
      return;
    }
    if (step.scene === "compare") {
      byId("take-quiz").textContent = quiz.complete() ? "Quiz results" : quiz.answered() ? "Resume quiz" : "Take the quiz";
      byId("take-quiz").href = pathFor(quiz.complete() ? quiz.results : quiz.resume());
    }
    const download = lesson.querySelector(".download-vector");
    if (download) download.href = vectorUrl;
    const questions = lesson.querySelectorAll("details");
    byId("questions").hidden = !questions.length;
    questions.forEach((el, i) => {
      if (expanded[i]) el.open = true;
      el.querySelector("summary").addEventListener("click", () => {
        requestAnimationFrame(() => {
          if (el.open) revealContent(el);
        });
      });
    });
    lesson.querySelectorAll(".bit-equation .term:nth-child(-n+4)").forEach((el, i) => el.classList.add(chainClass[digits[first + i]]));
    if (byId("start-index")) byId("start-index").onchange = event => {
      startIndex = Number(event.target.value);
      setBank(fullLeaf === null ? String(startIndex - startIndex % 4) : "all");
      byId("start-index").focus({preventScroll: true});
    };
    if (byId("sibling-index")) byId("sibling-index").onchange = event => {
      siblingIndex = Number(event.target.value);
      refresh("#sibling-index");
    };
    if (step.scene === "fold") {
      byId("level").onchange = event => setLevel(Number(event.target.value), "level");
      byId("level-prev").onclick = () => setLevel(level - 1, "level-prev");
      byId("level-next").onclick = () => setLevel(level + 1, "level-next");
    }
    let action = step.scene === "compare" ? "Restart lesson" : step.nextLabel || steps[current + 1].title;
    if (step.scene === "reuse" && exampleRow < 2) action = exampleRow === 0 ? "Show second signature" : "Mix the two signatures";
    if (step.scene === "reveal" && !showProof) action = "Include the proof";
    if (step.scene === "reserve") action = ["Reserve leaf 612", "Sign with leaf 612", "Trace the original signature"][reservation];
    if (step.scene === "digest" && sample !== signed) action = "Jump to first match";
    if (step.scene === "check" && sample.sum !== target) action = "Restore signed inputs";
    byId("next-label").textContent = action;
  }

  function refresh(selector) {
    const focus = lesson.contains(document.activeElement) || modelTools.contains(document.activeElement);
    const top = lesson.scrollTop;
    drawLesson();
    drawScene(false);
    lesson.scrollTop = top;
    if (focus && selector) document.querySelector(selector)?.focus({preventScroll: true});
  }

  function revealContent(el) {
    if (!el?.isConnected) return;
    const mobile = matchMedia("(max-width: 790px)").matches;
    const top = mobile ? matchMedia("(min-height: 681px)").matches ? document.querySelector(".model").getBoundingClientRect().bottom : 0 : lesson.getBoundingClientRect().top;
    const bottom = Math.min(innerHeight, document.querySelector(".guide-nav").getBoundingClientRect().top);
    const box = el.getBoundingClientRect();
    const delta = box.top < top ? box.top - top : Math.min(box.top - top, Math.max(0, box.bottom - bottom + 6));
    if (delta) (mobile ? window : lesson).scrollBy(0, delta);
  }

  byId("questions").onclick = () => {
    const first = lesson.querySelector("summary");
    first.focus({preventScroll: true});
    first.scrollIntoView({block: "start"});
  };

  function reflectOpening(id, preview = false) {
    const scene = steps[current]?.scene;
    const match = /^chain-(\d+)-(\d+)-(\d+)$/.exec(id || "");
    if (!match || Number(match[1]) !== e) return;
    const i = Number(match[2]), position = Number(match[3]);
    if (scene === "starts" && position === 0) {
      startIndex = i;
      byId("start-index").value = String(i);
      byId("start-bytes").textContent = trace.chains[e][i][0];
      return;
    }
    if (byId("slot-readout").hidden || position !== sample.digits[i]) return;
    const signature = scene === "signature";
    const wire = signature && steps[current].op === "sign";
    const group = Math.floor(i / 4);
    if (!preview && signature) first = group * 4;
    for (const button of lesson.querySelectorAll("[data-opening]")) {
      const slot = Number(button.dataset.opening);
      button.classList.toggle("preview", preview && slot === i);
      button.classList.toggle("grouped", Math.floor(slot / 4) === group);
      if (preview) continue;
      button.setAttribute("aria-pressed", String(slot === i));
      if (signature) button.tabIndex = slot === i ? 0 : -1;
    }
    lesson.querySelectorAll(".packed-digest code span").forEach((byte, index) => byte.classList.toggle("selected-byte", index === group));
    if (signature) byId("view-subtitle").textContent = `Digest byte ${group} · 0x${bytes[group]} · chains ${4 * group} to ${4 * group + 3}`;
    const offset = (wire ? n : 0) + i * n;
    const title = signature ? `Chain ${i} · ${digitBits(position)} selects row ${position} · ${wire ? "Signature" : "List"} bytes ${offset} to ${offset + n - 1}` :
      `Chain ${i} · ${digitBits(position)} selects row ${position} · ${scene === "byte" ? "Copy 20 bytes" : "Opening " + i}`;
    if (scene === "byte") {
      const hex = openingAt(i).slice(0, 2);
      const bits = parseInt(hex, 16).toString(2).padStart(8, "0");
      const prefix = bits.slice(0, 2);
      byId("opening-example").innerHTML = `On chain ${i}, <code>${digitBits(position)}</code> selects row ${position}. The value begins with <code>0x${hex}</code>, or <code><mark>${prefix}</mark>${bits.slice(2)}</code> in binary. ${prefix === digitBits(position) ? "The first two bits match by chance. Try another chain." : "Reading the first two bits would give the wrong digit."}`;
    }
    if (scene === "finish") {
      const repetitions = ["", "once", "twice", "three times"];
      const work = showSigner
        ? position === 0 ? "The signer reveals the start itself." : `The signer hashes the start ${repetitions[position]} to reach the opening.`
        : position === 3 ? "The opening is already the end." : `The verifier hashes the opening ${repetitions[3 - position]} to reach the end.`;
      byId("end-explanation").textContent = `Chain ${i} opens at position ${position}. ${work}`;
      byId("end-title").textContent = `${showSigner ? "Start" : "End"} of chain ${i}`;
      byId("end-value").textContent = showSigner ? trace.chains[e][i][0] : (sample.chains?.[i] || trace.chains[e][i]).at(-1);
    }
    for (const box of document.querySelectorAll(".readout")) {
      box.querySelector("span").textContent = title;
      box.querySelector("code").textContent = openingAt(i);
    }
    for (const range of byId("world").querySelectorAll("[data-group]")) range.classList.toggle("highlight-group", Number(range.dataset.group) === group);
  }

  lesson.addEventListener("pointerover", event => {
    const button = event.target.closest("[data-opening]");
    if (!button || event.pointerType === "touch") return;
    const i = Number(button.dataset.opening);
    const id = chainNode(i, sample.digits[i]);
    notation.close();
    tree.highlight(id);
    reflectOpening(id, true);
  });
  lesson.addEventListener("pointerout", event => {
    if (!event.target.closest("[data-opening]") || event.pointerType === "touch") return;
    tree.highlight("");
    reflectOpening(byId("tree").querySelector(".selected")?.dataset.id);
  });

  function handleChoice(event) {
    const button = event.target.closest("button, [data-field], [data-fold]");
    if (!button || button.hasAttribute("data-tip")) return;
    const data = button.dataset;
    if ("target" in data) {
      targetIndex = Number(data.target);
      button.closest(".distribution").outerHTML = distribution();
      document.querySelector('[data-target][aria-pressed="true"]').focus({preventScroll: true});
      return;
    }
    if ("pick" in data) return pickSecret(Number(data.pick));
    if ("opening" in data) return tree.inspect(chainNode(data.opening, sample.digits[data.opening]), false);
    if ("increment" in data) {
      trial++;
      refresh(trial === trials.length - 1 ? `[data-trial="${trial}"]` : "[data-increment]");
      return;
    }
    if ("fold" in data) {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      go(steps.findIndex(s => s.scene === "fold"));
      setLevel(Number(data.fold));
      revealContent(lesson.querySelector(".loop-control"));
      return;
    }
    if (button.id === "toggle-group") {
      setBank(fullLeaf === null ? "all" : String(first));
      byId("toggle-group").focus({preventScroll: true});
      return;
    }
    if ("slotMode" in data) {
      lesson.querySelector(".signature-values").dataset.mode = data.slotMode;
      for (const choice of button.parentElement.children) choice.setAttribute("aria-pressed", String(choice === button));
      return;
    }
    if ("row" in data) {
      exampleRow = Number(data.row);
      mix = [...examples()[exampleRow]];
    } else if ("mix" in data) {
      const n = Number(data.mix);
      mix[Math.floor(n / 2)] = n % 2;
      exampleRow = 2;
    } else if ("byte" in data) {
      first = Number(data.byte) * 4;
      fullLeaf = null;
    } else if ("proof" in data) showProof = data.proof === "true";
    else if ("demo" in data) demoDigit = Number(data.demo);
    else if ("role" in data) role = Number(data.role);
    else if ("sum" in data) sumStep = Number(data.sum);
    else if ("hashStep" in data) hashStep = Number(data.hashStep);
    else if ("reserve" in data) reservation = Number(data.reserve);
    else if ("trial" in data) trial = Number(data.trial);
    else if ("field" in data) wireField = Number(data.field);
    else if ("case" in data) {
      verification = cases[Number(data.case)];
      if (steps[current].scene === "check") first = 0;
    }
    else if ("side" in data) showSigner = data.side === "0";
    else if ("jump" in data) level = Number(data.jump);
    else return;
    const attr = button.getAttributeNames().find(name => name.startsWith("data-"));
    refresh(`button[${attr}="${button.getAttribute(attr)}"]`);
    if ("proof" in data && showProof) revealContent(lesson.querySelector(".proof-pair").parentElement);
  }
  lesson.addEventListener("click", handleChoice);
  modelTools.addEventListener("click", handleChoice);

  lesson.addEventListener("keydown", event => {
    if (event.target.name === "answer" && event.key === "Enter") {
      event.preventDefault();
      if (!event.target.checked) event.target.click();
      return byId("next").click();
    }
    if (!event.target.matches(".signature-values [data-opening], .digest-bytes [data-byte]")) return;
    const buttons = event.target.parentElement.children;
    const columns = getComputedStyle(event.target.parentElement).gridTemplateColumns.split(" ").length;
    const offsets = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns};
    if (!(event.key in offsets)) return;
    event.preventDefault();
    event.stopPropagation();
    const currentButton = Array.from(buttons).indexOf(event.target);
    const next = buttons[Math.max(0, Math.min(buttons.length - 1, currentButton + offsets[event.key]))];
    next.focus();
    next.click();
  });

  lesson.addEventListener("change", event => {
    if (event.target.name !== "answer") return;
    quiz.select(Number(event.target.value));
    byId("next").disabled = false;
    if (steps[current].layout === "sequences") drawScene(false);
  });

  byId("compare-attempt").onclick = () => {
    quiz.toggleAttempt();
    drawScene(false);
  };
  byId("retake").onclick = () => go(steps.indexOf(quiz.restart(false)));

  function expandLeaf(n) {
    fullLeaf = n;
    drawScene(true);
    overviewLeaf.focus({preventScroll: true});
  }

  function drawScene(animate) {
    notation.close();
    const step = steps[current], overview = step.scene === "overview";
    const wire = step.op === "sign" && step.scene === "signature";
    const scene = wire ? ["digest", "signature", "fold"][wireField] : step.scene;
    const whole = fullLeaf !== null && (!wire || wireField === 1);
    const figure = step.op === "quiz" ? quiz.figure(step) : null;
    const compare = byId("compare-attempt");
    compare.hidden = !figure?.compare;
    if (figure?.compare) compare.textContent = figure.showAttempt ? "Show correct answer" : "Show my answer";
    const primer = ["choose", "reveal", "reuse"].includes(scene);
    const preview = scene === "choose", reuse = scene === "reuse";
    byId("view-title").textContent = overview && whole ? "One-time key" :
      wire ? ["Digest positions", step.view, "Sibling " + siblingIndex][wireField] : step.view;
    byId("primer-legend").hidden = !primer;
    byId("chain-legend").hidden = primer;
    byId("public-key").hidden = !["merkle", "check"].includes(scene);
    byId("slot-readout").hidden = !["byte", "open", "finish", "signature"].includes(scene);
    const subtitle = byId("view-subtitle");
    introMessages.hidden = scene !== "intro";
    subtitle.setAttribute("aria-live", scene === "intro" ? "polite" : "off");
    let model = null;
    if (primer) {
      const words = examples(), bits = reuse ? words[exampleRow] : message;
      model = {bits, message, second: reuse && exampleRow > 0 ? words[1] : null, pickSecret, proof: scene === "reveal" && showProof};
      const caption = reuse ? exampleLabels[exampleRow] : preview ? "Preview" : "Signature";
      subtitle.textContent = `Toy model · ${caption} ${bits.join("")}`;
      byId("node-hint").textContent = preview ? "Select a lock to change a bit." : "Select a node to inspect its role.";
      byId("proof-key").hidden = !model.proof;
      byId("preview-key").hidden = !preview && !reuse;
      byId("preview-key").lastChild.textContent = reuse ? "In use" : "Selected";
      byId("reveal-key").hidden = preview;
      byId("reuse-key").hidden = !model.second;
      if (preview) byId("next-label").textContent = "Reveal " + bits.join("");
    } else if (scene === "intro") {
      introButtons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === introIndex)));
      subtitle.textContent = introIndex ? "The signer uses a fresh key. The root stays the same." : "Each green block represents a key you can use once.";
      byId("node-hint").textContent = "Select a block to inspect it.";
    } else {
      subtitle.textContent = overview && whole ? "80 chains, one green leaf, one use" :
        scene === "finish" && showSigner ? "Signer’s steps up to each white ring" :
        scene === "addresses" ? `${roles[role].name} · type ${roles[role].words[0]} · ${role === 0 ? "SHAKE256" : "Keccak-256"}` :
        scene === "reserve" ? ["Next free leaf · 612", "Leaf 612 reserved · next free 613", "After restart · next free 613"][reservation] :
        wire ? ["The verifier uses these 20 bytes to recover the digits", step.subtitle, `Hash the pair at height ${siblingIndex}`][wireField] :
        step.subtitle;
      if (step.scene === "digest" || scene === "check" && sample !== signed) {
        subtitle.textContent = `${sample.label} · digit sum ${sample.sum}${sample.sum === target ? "" : ", required " + target}`;
      } else if (sample !== signed) {
        subtitle.textContent = `${sample.label} · ${subtitle.textContent}`;
      }
      byId("node-hint").textContent = scene === "inputs" ? "Select an input or one of the first 20 digest bytes." : scene === "addresses" ? "Select an operation to inspect its address." : "Select a node to inspect its value.";
    }
    byId("overview-control").hidden = !overview;
    byId("back-tree").hidden = !(overview && whole);
    overviewLeaf.value = whole && overview ? String(fullLeaf) : "";
    overviewLeaf.options[0].textContent = whole ? "Merkle tree" : "Inspect a leaf…";
    byId("bank-control").hidden = wire || !["starts", "chains", "join", "digest", "open", "check", "finish"].includes(scene);
    bank.value = whole ? "all" : String(first);
    if (figure) {
      byId("node-hint").textContent = "Select a block to inspect it.";
      if (figure.compare) subtitle.textContent = figure.showAttempt ? "Your choice" : "Correct sequence";
    }
    tree.update(scene, {figure, probabilities, introLeaf: e + introIndex, start: first, pathLevel: wire ? siblingIndex : level, step: hashStep, leaf: whole ? fullLeaf : null,
      sample, failed: sample.sum !== target, showSigner, startIndex, reservation, showCache: scene === "merkle" || scene === "path",
      demoDigit, role,
      proposal: scene === "sum" ? proposal() : null, primer: model}, animate);
  }

  function setLevel(value, control) {
    level = Math.max(0, Math.min(height - 1, value));
    drawLesson();
    const focus = byId(control);
    if (focus) (focus.disabled ? byId("level") : focus).focus({preventScroll: true});
    drawScene(false);
  }

  function drawMarks(step) {
    const inQuiz = step.op === "quiz";
    const chapter = inQuiz ? quiz.questions : steps.filter(s => s.op === step.op);
    const number = chapter.indexOf(step) + 1;
    byId("step-count").textContent = number ? String(number).padStart(2, "0") + " / " + String(chapter.length).padStart(2, "0") : "";
    const marks = byId("step-marks");
    marks.setAttribute("aria-label", inQuiz ? "Quiz questions" : "Steps in this walkthrough");
    const focusedMark = marks.contains(document.activeElement);
    marks.replaceChildren(...chapter.map((s, i) => {
      const button = document.createElement("button");
      const status = inQuiz ? quiz.status(s) : "";
      button.title = (i + 1) + ". " + s.title + (status ? ", " + status : "");
      button.setAttribute("aria-label", button.title);
      if (s === step) button.setAttribute("aria-current", "step");
      if (inQuiz) button.className = status;
      else if (i + 1 < number) button.className = "past";
      button.onclick = () => go(steps.indexOf(s));
      return button;
    }));
    if (focusedMark && number) marks.children[number - 1].focus({preventScroll: true});
    return number;
  }

  function show(index, animate) {
    const step = steps[index];
    if (index === current) return;
    if (step.scene === "one-key" || step.scene === "sum" && digits.slice(first, first + 4).every(d => d === 3)) first = 0;
    const fromResults = steps[current] === quiz.results;
    current = index;
    introIndex = 0;
    demoDigit = message[0] * 2 + message[1];
    role = 1;
    trial = 0;
    if (step.op !== "verify" || step.scene !== "check" && verification.sum !== target) verification = signed;
    showSigner = false;
    wireField = 1;
    siblingIndex = 0;
    reservation = 0;
    startIndex = first;
    level = 0;
    hashStep = 0;
    sumStep = 0;
    targetIndex = targets.length - 1;
    exampleRow = 0;
    showProof = false;
    const whole = ["starts", "join", "signature"].includes(step.scene);
    fullLeaf = whole ? e : null;
    const inQuiz = step.op === "quiz";
    if (inQuiz) quiz.enter(step);
    const resume = quiz.resume();
    const back = byId("resume-quiz");
    const reviewing = fromResults ? quiz.questions.some(q => q.lesson === step) : quiz.graded(resume) && resume.lesson === step;
    back.hidden = inQuiz || !reviewing;
    back.textContent = resume === quiz.results ? "Return to quiz results" : "Return to question " + (resume.number + 1);
    back.href = pathFor(resume);
    const number = drawMarks(step);
    contents.value = String(index);
    byId("chapter").textContent = opNames[step.op];
    for (const button of byId("operations").children) button.setAttribute("aria-pressed", String(button.dataset.op === step.op));
    byId("previous").disabled = index === 0 || index === quizStart;
    drawLesson();
    lesson.scrollTop = 0;
    drawScene(animate);
    if (inQuiz && animate && !byId("step-marks").contains(document.activeElement)) byId("step-title").focus({preventScroll: true});
    byId("announcement").textContent = step === quiz.results ? byId("step-title").textContent :
      `${opNames[step.op]}, ${inQuiz ? "question" : "step"} ${number} of ${byId("step-marks").childElementCount}. ${step.title}.`;
    if (animate && matchMedia("(max-width: 790px)").matches) {
      const bench = document.querySelector(".workbench");
      if (bench.getBoundingClientRect().top < -40) bench.scrollIntoView({block: "start"});
    }
  }

  function fromHash(animate = true) {
    let index = steps.findIndex(step => pathFor(step) === location.hash);
    if (location.hash === "#quiz" || index === resultsIndex && !quiz.complete()) {
      index = steps.indexOf(quiz.resume());
      history.replaceState(null, "", pathFor(steps[index]));
    }
    show(index < 0 ? 0 : index, animate);
  }

  function go(index) {
    if (index < 0 || index >= steps.length) return;
    if (location.hash !== pathFor(steps[index])) location.hash = pathFor(steps[index]);
    show(index, true);
  }

  byId("previous").onclick = () => go(current - 1);
  byId("next").onclick = () => {
    const step = steps[current], scene = step.scene;
    if (step === quiz.results) return go(steps.indexOf(quiz.restart(quiz.score() < quiz.questions.length)));
    if (step.op === "quiz") {
      if (quiz.graded(step)) return go(steps.indexOf(quiz.next(step)));
      quiz.grade(step);
      drawMarks(step);
      refresh();
      const feedback = byId("quiz-feedback");
      feedback.focus({preventScroll: true});
      revealContent(feedback);
      return;
    }
    if (scene === "reveal" && !showProof) showProof = true;
    else if (scene === "reuse" && exampleRow === 0) {
      exampleRow = 1;
      mix = [...examples()[1]];
    } else if (scene === "reuse" && exampleRow === 1) {
      exampleRow = 2;
      mix[0] = message[0];
    } else if (scene === "reserve" && !reservation) reservation = 1;
    else if (scene === "digest" && sample !== signed) trial = trials.length - 1;
    else if (scene === "check" && sample.sum !== target) verification = signed;
    else if (scene === "compare") {
      message = [...initialBits];
      first = 0;
      return go(0);
    } else return go(current + 1);
    refresh();
    const change = {reveal: ".proof-pair + p", reuse: exampleRow === 1 ? ".reuse-rows + p" : ".mix-result + p",
      reserve: ".allocator + p", digest: ".sum-check", check: ".sum-check"};
    revealContent(lesson.querySelector(change[scene]));
  };
  for (const button of byId("operations").children) button.onclick = () =>
    go(button.dataset.op === "quiz" ? steps.indexOf(quiz.resume()) : steps.findIndex(step => step.op === button.dataset.op));
  overviewLeaf.onchange = () => expandLeaf(overviewLeaf.value === "" ? null : Number(overviewLeaf.value));
  byId("back-tree").onclick = () => expandLeaf(null);
  function setBank(value) {
    fullLeaf = value === "all" ? e : null;
    if (fullLeaf === null) first = Number(value);
    if (steps[current].scene === "starts" && fullLeaf === null && first !== startIndex - startIndex % 4) startIndex = first;
    drawLesson();
    drawScene(true);
  }
  bank.onchange = () => setBank(bank.value);
  const dialog = byId("example-dialog");
  byId("example-open").onclick = () => dialog.showModal();
  byId("example-close").onclick = () => dialog.close();
  byId("example-values").innerHTML = [["Teaching seed", trace.seed], ["Message", trace.message], ["Public parameter", trace.parameter], ["Merkle root", trace.root], ["Leaf index (separate input)", e], ["Randomizer", signed.randomizer]].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
  document.addEventListener("keydown", event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest("select, input, textarea")) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const step = steps[current];
      if (event.key === "ArrowLeft") byId("previous").click();
      else if (step.scene === "compare") byId("take-quiz").click();
      else if (step.op !== "quiz" || quiz.graded(step)) byId("next").click();
    }
  });
  window.addEventListener("hashchange", () => fromHash());
  fromHash(false);
}

if (typeof trace === "undefined" || !trace.trials) {
  document.getElementById("lesson").innerHTML = '<h2>Worked example unavailable</h2><p>For a local copy, run <code>python3 serve.py --build</code> from the repository root, then reload this page.</p>';
} else {
  startExplorer(trace);
}
