// A symbol is [label, name, explanation, optional diagram node IDs, optional hex bytes].
// Local entries let the same numeral name a chain, a height or a byte count.
function createNotation(trace, randomizer, highlight) {
  const glossary = {
    "=": ["Equality", "The expressions on the two sides give the same value."],
    "→": ["Produces", "Read from left to right. The inputs on the left give the result on the right."],
    "∥": ["Concatenate", "Append the bytes on the right to those on the left, in order, with no separator."],
    "+": ["Add", "Add the two terms on either side."],
    "−": ["Subtract", "Subtract the term on the right from the term on the left."],
    "×": ["Multiply", "Multiply the two quantities to get the total."],
    "÷": ["Divide", "Divide the quantity on the left by the one on the right."],
    "Σ": ["Sum over chains", "Add one term for each of the 80 chains, from index 0 through 79."],
    "[": ["Inclusive lower bound", "The first index belongs to the range."],
    "]": ["Inclusive upper bound", "The last index also belongs to the range."],
    ",": ["Separate entries", "Read the arguments or indices in order. The comma does not add a byte."],
    "…": ["Continue in order", "Include every intervening value in increasing index order."],
    "S": ["Secret seed", "This 32-byte seed determines the keys for the chosen range. The example seed is public for teaching.", "", trace.seed],
    "⌊": ["Round down", "Keep the integer part after dividing the nonnegative leaf index."],
    "⌋": ["End of rounding", "The result is the parent’s index at this height."],
    "mod": ["Modulo", "Take the remainder. Here this keeps the incremented randomizer within 20 bytes."],
    "e": ["Leaf index", "The signer selects a fresh one-time key. The verifier receives its 32-bit index separately from the signature.", "leaf-612"],
    "P": ["Public hash parameter", "These 20 bytes distinguish this key’s hash inputs. They follow the root in the public key.", "parameter", trace.parameter],
    "SK.prf": ["Private randomizer key", "The signer uses these 32 secret bytes to derive its first randomizer. These bytes come from the public teaching seed.", "", trace.prf],
    "root": ["Published root", "The 20-byte commitment to the tree. It comes first in the trusted public key.", "root", trace.root],
    "M": ["Message", "The signing protocol supplies a 40-byte input. The signature does not carry the message.", "", trace.message],
    "M′": ["Framed message", "The prime marks the 60-byte input after adding the mode byte, context length and scheme context to the message.", "message", trace.frame + trace.message],
    "R": ["Randomizer", "The signer can vary these 20 bytes to try a different digest for the same message. The chosen value travels with the signature.", "randomizer", randomizer],
    "BE32": ["Big-endian integer", "Write the index in four bytes, most significant first. This is the order used inside the message hash.", "", "00000264"],
    "SHAKE256": ["Extendable-output function", "Read as many bytes as needed from one SHAKE256 call. The subscript, when present, counts output bytes."],
    "Keccak-256": ["Ethereum’s hash function", "This produces 32 bytes. Ethereum’s Keccak-256 and SHA3-256 use different padding."],
    "H": ["Addressed hash", "Hash the public parameter, address and input bytes with Keccak-256. Keep the first 20 bytes."],
    "A": ["Hash address", "A 22-byte label identifies the operation and where it occurs. The address is part of the hash input."],
    "start": ["Chain-start address", "Address type 5 identifies the single expansion that supplies all 80 starts for this leaf."],
    "join": ["Leaf address", "Address type 1 identifies the hash that joins the 80 ends at this leaf.", "leaf-612"],
    "starts": ["Secret chain starts", "Split the output into 80 consecutive 20-byte values. The first starts chain 0.", "starts"],
    "v": ["Input bytes", "The bytes to hash after the public parameter and the address. One chain step takes one 20-byte value."],
    "i": ["Chain index", "The chains are numbered 0 through 79, in the same order as the digest digits."],
    "C": ["Chain value", "A 20-byte value. The first index selects the chain and the second selects its position."],
    "x": ["Digest digit", "Two bits select the position to reveal on this chain. The possible positions are 0, 1, 2 and 3.", "openings"],
    "y": ["Opening", "The signer sends the 20-byte value at the selected position on this chain.", "openings"],
    "X": ["Merkle node", "A 20-byte tree value. Read the first index as height and the second as the node number at that height."],
    "ℓ": ["Height", "Count edges up from the leaves. A leaf has height 0 and the root has height 32."],
    "k": ["Node index", "Number the nodes from left to right at this height, starting at 0."],
    "σ": ["Signature", "The complete 2,260 bytes sent by the signer in this leanXMSS parameter set."],
    "π": ["Path sibling", "One 20-byte sibling hash from the signature. Its index is the height above the leaves.", "siblings"],
    "2": ["Two choices", "Each binary choice doubles the number of possibilities."],
    "3": ["Steps per chain", "Three hashes take a chain from position 0 to its end at position 3."],
    "4": ["Number of bits", "The toy model has four independent bit positions."],
    "8": ["Bits per byte", "Each byte contains eight bits."],
    "16": ["Possible messages", "Four independent binary choices give sixteen different strings."],
    "20": ["Digest bytes used", "The signer reads the first 20 of the 32 digest bytes, giving 160 bits."],
    "32": ["Tree height", "Every path to the root contains 32 parent hashes."],
    "80": ["Chain count", "This parameter set uses 80 chains per one-time key, one per two-bit digit."],
    "160": ["Required sum", "The 80 digits must total 160. Each unit is one hash step for the signer."],
  };

  function escape(text) {
    return String(text).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  }

  function definition(entry) {
    const [glyph, name, explanation, nodes = "", hex = ""] = Array.isArray(entry) ? entry : [entry, ...(glossary[entry] || [])];
    if (!name || !explanation) throw new Error("Missing definition for " + glyph);
    return {glyph, name, explanation, nodes, hex};
  }

  // Only parse notation explicitly marked by the author. A missing definition is an authoring error.
  function math(parts, ...entries) {
    let index = 0, length = 0;
    function token(entry) {
      if (entry === "(" || entry === ")") {
        length++;
        return entry;
      }
      const {glyph, name, explanation, nodes, hex} = definition(entry);
      const label = escape(glyph);
      length += label.length;
      return `<button type="button" class="term" tabindex="${index++ ? -1 : 0}" data-tip="${escape(name)}" data-meaning="${escape(explanation)}" data-nodes="${nodes}" data-value="${hex}" aria-label="${label}, ${escape(name)}">${label}</button>`;
    }
    const pattern = /<\/?su[bp]>|\s+|SK\.prf|Keccak-256|BE32|SHAKE256|M′|[a-zA-Z]+|\d+|./gu;
    // Allow wrapping only at spaces, never between a symbol and its indices or arguments.
    const units = [[]];
    parts.forEach((part, i) => {
      for (const word of part.match(pattern) || []) {
        if (!word.trim()) units.push([]);
        else units.at(-1).push(word.startsWith("<") ? word : token(word));
      }
      if (i < entries.length) units.at(-1).push(token(entries[i]));
    });
    const body = units.map(unit => unit.length === 1 ? unit[0] : `<span class="math-unit">${unit.join("")}</span>`).join(" ");
    return `<span class="expression${length < 15 ? " short" : ""}" role="group" aria-description="Use the left and right arrow keys to explore the symbols.">${body}</span>`;
  }

  // Use the same definitions and controls on equations drawn in the SVG.
  function annotate(label, entries) {
    label.classList.add("expression");
    label.setAttribute("role", "group");
    let first = true;
    for (const entry of entries) {
      if (typeof entry === "string" && !glossary[entry]) {
        label.append(entry);
        continue;
      }
      const {glyph, name, explanation, nodes, hex} = definition(entry);
      const span = document.createElementNS(label.namespaceURI, "tspan");
      span.textContent = glyph;
      span.setAttribute("tabindex", first ? 0 : -1);
      span.setAttribute("role", "button");
      span.setAttribute("aria-label", glyph + ", " + name);
      Object.assign(span.dataset, {tip: name, meaning: explanation, nodes, value: hex});
      label.append(span);
      first = false;
    }
    return label;
  }

  const tip = document.getElementById("definition");
  const title = tip.querySelector("strong"), text = tip.querySelector("p"), value = tip.querySelector("code");
  const previous = tip.querySelector("#term-prev"), next = tip.querySelector("#term-next");
  let active, pinned, timer, touch;

  function terms(term) {
    return Array.from(term.closest(".expression").querySelectorAll("[data-tip]"));
  }

  function close() {
    clearTimeout(timer);
    if (!active) return;
    active.classList.remove("explained");
    active.removeAttribute("aria-describedby");
    active = null;
    pinned = false;
    tip.hidden = true;
    highlight("");
  }

  function show(term) {
    clearTimeout(timer);
    if (active === term) return;
    close();
    active = term;
    const data = term.dataset;
    title.textContent = term.textContent + " · " + data.tip;
    text.textContent = data.meaning;
    value.hidden = !data.value;
    value.textContent = data.value || "";
    tip.hidden = false;
    term.setAttribute("aria-describedby", "meaning");
    term.classList.add("explained");
    highlight(data.nodes || "");
    tip.classList.toggle("touch", touch);
    const group = terms(term), i = group.indexOf(term);
    previous.disabled = i === 0;
    next.disabled = i === group.length - 1;
    tip.querySelector("#term-count").textContent = (i + 1) + " / " + group.length;
    place();
  }

  function place() {
    const rect = active.getBoundingClientRect(), gap = 9;
    const {width, height} = tip.getBoundingClientRect();
    const bounds = active.closest(".lesson")?.getBoundingClientRect();
    const left = Math.max((bounds?.left || 0) + gap, Math.min(rect.left + (rect.width - width) / 2, (bounds?.right || innerWidth) - gap - width));
    const top = rect.top > height + 2 * gap ? rect.top - height - gap : rect.bottom + gap;
    tip.style.left = left + "px";
    tip.style.top = Math.max(gap, Math.min(top, innerHeight - height - gap)) + "px";
  }

  function leave() {
    if (!pinned && active && !active.matches(":focus-visible")) timer = setTimeout(close, 140);
  }
  document.addEventListener("pointerover", event => {
    if (event.pointerType === "touch") return;
    const term = event.target.closest("[data-tip]");
    if (term) show(term);
  });
  document.addEventListener("pointerout", event => {
    if (active && event.target.closest("[data-tip]") === active) leave();
  });
  tip.addEventListener("pointerenter", () => clearTimeout(timer));
  tip.addEventListener("pointerleave", leave);
  document.addEventListener("focusin", event => {
    if (event.target.matches("[data-tip]")) {
      for (const t of terms(event.target)) t.setAttribute("tabindex", t === event.target ? 0 : -1);
      show(event.target);
    } else if (!tip.contains(event.target)) close();
  });
  document.addEventListener("focusout", event => {
    if (active === event.target && !tip.contains(event.relatedTarget)) close();
  });
  document.addEventListener("pointerdown", event => {
    if (tip.contains(event.target)) {
      if (event.target.closest("button")) event.preventDefault();
      return;
    }
    touch = event.pointerType === "touch";
    if (event.target.closest("[data-tip]") !== active) close();
  });
  document.addEventListener("click", event => {
    const term = event.target.closest("[data-tip]");
    if (!term || !term.isConnected) return;
    if (pinned && active === term) return close();
    show(term);
    pinned = true;
  });
  function moveTo(term) {
    term.focus({preventScroll: true});
    show(term);
    pinned = touch;
  }
  for (const button of [previous, next]) button.onclick = () => {
    if (!active) return;
    const group = terms(active);
    moveTo(group[group.indexOf(active) + (button === next ? 1 : -1)]);
  };
  tip.querySelector("#term-close").onclick = close;
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && active) {
      close();
      event.stopPropagation();
      return;
    }
    if (!event.target.matches("[data-tip]") || event.altKey || event.ctrlKey || event.metaKey) return;
    const group = terms(event.target);
    const index = group.indexOf(event.target);
    const target = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: group.length - 1, Enter: index, " ": index}[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    touch = false;
    moveTo(group[Math.max(0, Math.min(group.length - 1, target))]);
  }, true);
  document.addEventListener("scroll", event => {
    if (!active || event.target === tip) return;
    if (!touch && active.matches(":focus-visible")) {
      const rect = active.getBoundingClientRect();
      if (document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === active) return place();
    }
    close();
  }, true);
  window.addEventListener("resize", close);
  return {math, annotate, close};
}
