// A choice without a correction is the correct answer. Each question links back to its lesson.
function createQuiz(revision, lessons, pathFor, chapters) {
  const questions = [
    {
      id: "toy-model", review: "#concepts/reuse",
      title: "How many new messages?", view: "One key, two signatures", subtitle: "Toy model · the same four pairs of secrets",
      prompt: "In the toy model, the signer used the same key for <code>0111</code> and <code>1011</code>. How many <strong>other</strong> messages can an observer sign by combining the revealed secrets?",
      layout: "numbers",
      choices: [
        ["0", "Each disclosed secret comes with the sibling hash needed to prove that choice. Those pairs can be reused."],
        ["2"],
        ["4", "Four combinations are possible, but two were already signed."],
        ["14", "The last two bits are fixed. The observer has only seen a secret for 1 in each of those pairs."]
      ],
      explanation: "The first two bits can vary independently. The last two stay at 11. Mixing the revealed secrets gives two new messages, 0011 and 1111."
    },
    {
      id: "chain-length", review: "#concepts/one-time-key",
      title: "Longer chains", view: "Two ways to encode 160 bits", subtitle: "Each chain contributes one 20-byte opening",
      prompt: "Suppose each chain has 16 positions instead of four. For the same 160 bits, how would the total size of the openings and the number of hashes needed to build the chains change?",
      choices: [
        ["Fewer bytes, more hashes"],
        ["Fewer bytes, fewer hashes", "Halving the number of chains saves space. Each remaining chain takes five times as many hashes to build."],
        ["More bytes, fewer hashes", "The signature carries one value per chain. A longer chain packs more bits into that same value."],
        ["Same number of bytes, more hashes", "The width of one opening stays fixed, but the number of openings changes."]
      ],
      explanation: "Four bits select one of 16 positions. That halves the number of 20-byte openings from 80 to 40. Each chain now takes 15 hashes to build, raising the total from 240 to 600."
    },
    {
      id: "digest-byte", review: "#concepts/digest-byte",
      title: "Read a digest byte", view: "Four chains, one byte", subtitle: "Chain positions run from 0 to 3",
      prompt: "The digest begins with <code>0x93</code>, or <code>10010011</code> in binary. Which positions does the signer open on chains 0 through 3?",
      layout: "sequences",
      choices: [
        ["3 0 1 2", "That reads the pairs from the low end of the byte first."],
        ["1 2 3 0", "Those are the numbers of hashes left for the verifier on each chain."],
        ["2 1 0 3"],
        ["1 2 0 3", "That reverses the bits inside each pair. The first bit in a pair has weight two."]
      ],
      explanation: "Read from the most significant bit. The pairs 10, 01, 00 and 11 select positions 2, 1, 0 and 3. Chain 2 reveals its start, and chain 3 reveals its end."
    },
    {
      id: "forward", review: "#concepts/fixed-sum",
      title: "Moving an opening", view: "Two sequences with the same sum", subtitle: "The other 76 digits stay fixed",
      prompt: "An observer has openings at <code>[1, 3, 1, 3]</code> and wants <code>[2, 3, 0, 3]</code>. Both sum to eight. What prevents the observer from computing the new openings?",
      choices: [
        ["The hash parameter is secret.", "The public key supplies the hash parameter. Anyone can use it."],
        ["They need different Merkle siblings.", "The siblings depend on the leaf index, which is unchanged."],
        ["They cannot advance chain 0.", "Anyone can hash the opening at position 1 to reach position 2 on chain 0."],
        ["They need an earlier value on chain 2."]
      ],
      explanation: "Advancing chain 0 raises its digit by one. Balancing the sum here requires the start of chain 2. Recovering it from position 1 would require finding a hash preimage."
    },
    {
      id: "challenge", review: "#concepts/fixed-sum",
      title: "Combine two disclosures", view: "One key, two sets of openings", subtitle: "Four-chain example · target sum 8",
      prompt: "A signer reuses a one-time key. On four chains, the signatures open positions <code>[1, 3, 1, 3]</code> and <code>[2, 2, 3, 1]</code>. Which other set of positions can an observer reach by hashing forward?",
      layout: "sequences",
      choices: [
        ["0 3 2 3", "Chain 0 would need position 0. The earliest opening there is at position 1."],
        ["3 1 2 2", "Chain 1 would need position 1. Its earliest opening is at position 2."],
        ["2 2 2 2"],
        ["3 3 2 0", "Chain 3 would need position 0. Its earliest opening is at position 1."]
      ],
      explanation: "The second signature gives position 2 on chains 0 and 1. For chain 2, hash once from the first signature’s opening. For chain 3, hash once from the second signature’s opening. A forgery still needs a message and randomizer that select these digits."
    },
    {
      id: "target", review: "#concepts/fixed-sum",
      title: "What if the target were 120?", view: "Probability of a digit sum", subtitle: "80 independent, uniformly distributed digits",
      prompt: "Suppose the target dropped from 160 to 120. How would the signer’s average number of digest trials and the verifier’s number of chain hashes change?",
      choices: [
        ["Fewer trials, fewer hashes", "A lower target leaves more of the 240 chain steps for the verifier."],
        ["More trials, fewer hashes", "The search ends sooner on average at the peak of the distribution. The verifier also has more steps left."],
        ["Fewer trials, more hashes"],
        ["Same number of trials, more hashes", "The sums have very different probabilities. More sequences add to 120 than to 160."]
      ],
      explanation: "An exact sum of 120 takes about 25 trials on average, compared with 84,352 for 160. The verifier finishes 120 chain steps instead of 80."
    },
    {
      id: "addresses", review: "#keygen/addresses",
      title: "The same value twice", view: "Two chains at one leaf", subtitle: "Suppose both chains reach the same value",
      prompt: "Chains 0 and 1 happen to contain the same 20-byte value at position 1. What should we expect at position 2?",
      choices: [
        ["The values must still match.", "The current chain value is only one part of the input to Keccak-256."],
        ["The values will almost certainly differ."],
        ["The signer must discard this leaf.", "There is no duplicate-value check. Each step already identifies the chain it belongs to."],
        ["They can differ only under different roots.", "The root is absent from the chain step. The address can change even within a single leaf."]
      ],
      explanation: "The type 0 address includes the chain number. Even with the same value at position 1, the two inputs to Keccak-256 differ. Matching outputs would be a collision."
    },
    {
      id: "cache", review: "#keygen/merkle",
      title: "Lost Merkle cache", view: "What survived the restart?", subtitle: "The signer still has the seed, key parameters and signing record",
      prompt: "After a restart, the signer has its seed, key parameters and record of spent leaves. Its cached Merkle nodes are gone. What has it lost?",
      choices: [
        ["The time saved by caching nodes"],
        ["The ability to sign under this key", "The seed and key parameters are enough to reconstruct the signing material."],
        ["The ability to reproduce the same root", "The same seed and parameters regenerate the same chain ends and Merkle nodes."],
        ["All unused one-time keys", "The signing record still distinguishes unused leaves from spent ones."]
      ],
      explanation: "The signer can rebuild the missing nodes, at substantial computational cost. The record of spent leaves is the part it cannot recover from the seed."
    },
    {
      id: "reservation", review: "#sign/reserve",
      title: "A crash during signing", view: "Reservation log", subtitle: "Delivery is uncertain after a crash",
      prompt: "A signer saves the reservation for leaf 612 to disk, then crashes. It cannot tell whether the signature left the machine. When may it use 612 for a different message?",
      choices: [
        ["If the first signature is absent on-chain", "A peer could have received the signature even if it never appeared on-chain."],
        ["After the original duty expires", "The disclosed values remain usable after a slot or duty ends."],
        ["If it picks a fresh randomizer", "A new randomizer changes the digits. It leaves the underlying one-time key unchanged."],
        ["Never. Keep the leaf spent."]
      ],
      explanation: "The reservation survives the crash. The signer can resend the original signature bytes, but a new message needs a fresh index."
    },
    {
      id: "almost", review: "#sign/digest",
      title: "One step short", view: "A candidate with sum 159", subtitle: "The remaining 76 digits sum to 152",
      prompt: "The digest digits sum to 159. The signer proposes moving the first opening from position 0 to 1. Why would the verifier still reject?",
      choices: [
        ["The digest fixes the opening positions."],
        ["An extra hash would make the signature too long.", "An opening always occupies 20 bytes, whatever its position."],
        ["Moving the opening changes the public key.", "The chain still has the same end. The public key already commits to that end."],
        ["The signer would have to rebuild the tree.", "The signer can try another randomizer under the same leaf and root."]
      ],
      explanation: "The verifier reads the first digit from the digest, so it still gets 0 and the sum stays at 159. The signer must increment the randomizer and hash again."
    },
    {
      id: "verifier-hash", review: "#verify/finish",
      title: "Hashes in verification", view: "The verifier’s work", subtitle: "Four of the 80 chains are shown",
      prompt: "Which cryptographic hash function does an Ethereum client need to verify a leanXMSS signature?",
      choices: [
        ["SHA-256", "A leanXMSS parent uses the same Keccak-256 primitive as a chain step. An SSZ hash helper would give a different result."],
        ["Keccak-256"],
        ["SHAKE256", "SHAKE256 expands secret material. The verifier receives an opening for every chain."],
        ["Both Keccak-256 and SHAKE256", "The verifier receives all 80 openings, even when a digit is zero. It never regenerates chain starts."]
      ],
      explanation: "Keccak-256 alone covers the message digest, the remaining chain steps, the join and all 32 Merkle parents. Only the signer uses SHAKE256 to derive secret values."
    },
    {
      id: "changed-opening", version: 2, review: "#verify/compare",
      title: "When can you reject?", view: "What can the verifier check?", subtitle: "The verifier sees only the received copy",
      prompt: "A signer sends a valid signature. In transit, one bit flips in the opening for chain 0. Your client sees only the damaged copy. Which step detects the error?",
      choices: [
        ["Summing the digest digits", "The digest excludes the openings. The digits still sum to 160."],
        ["Finishing chain 0", "Your client can hash any 20-byte opening forward. It has no trusted chain end to compare the result with."],
        ["Joining the 80 chain ends into a leaf", "The signature supplies sibling hashes for the path. Neither the signature nor the public key gives your client a trusted value for leaf 612."],
        ["Checking the root against the public key"]
      ],
      explanation: "After 32 parent hashes, your client gets a different root from the one in the public key. It rejects the signature. The mismatch alone does not identify the faulty byte."
    },
    {
      id: "same-index", review: "#verify/compare",
      title: "Two valid signatures", view: "The same leaf twice", subtitle: "Two distinct messages · one public key",
      prompt: "Two different messages verify under the same public key and leaf index. Assuming both signatures came from the signer, what does this establish?",
      choices: [
        ["The signer reused a one-time key."],
        ["The verifier must have a bug.", "The verifier checks each signature independently of the signer’s history."],
        ["The two digests must be identical.", "Different valid sequences can select different positions on the same chains."],
        ["Someone found a hash collision.", "The signer knows the starts and can produce multiple openings on the same chain without a collision."]
      ],
      explanation: "Both signatures can reconstruct the same leaf and root. Each passes in isolation. Preventing a second use of that leaf requires durable signing state."
    }
  ];

  const letters = "ABCD";
  const key = "leanxmss-quiz-v1-" + revision;
  const ids = questions.map(q => q.id);
  const versions = questions.map(q => q.version ?? 1);
  let answers = questions.map(() => null), cursor = 0, firstScore = null;
  let pending = null, showAttempt = false;

  // Only checked answers count. Session storage keeps them on reload in this tab.
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(saved?.answers) && saved.answers.length === questions.length && saved.answers.every(a => a === null || [0, 1, 2, 3].includes(a))) {
      // Saves without question IDs use the order with "challenge" last.
      const savedIds = saved.ids ?? [...ids.filter(id => id !== "challenge"), "challenge"];
      const order = ids.map(id => savedIds.indexOf(id));
      answers = order.map((j, i) => j >= 0 && (saved.versions?.[j] ?? 1) === versions[i] ? saved.answers[j] : null);
      cursor = saved.cursor === questions.length ? questions.length : Math.max(0, order.indexOf(saved.cursor));
      const sameAttempt = answers.every((a, i) => a === saved.answers[order[i]]);
      if (sameAttempt && Number.isInteger(saved.firstScore) && saved.firstScore >= 0 && saved.firstScore <= questions.length) firstScore = saved.firstScore;
    }
  } catch { /* Private file viewers can disable storage. */ }

  function save() {
    try {
      sessionStorage.setItem(key, JSON.stringify({ids, answers, versions, cursor, firstScore}));
    } catch { /* The quiz also works in memory. */ }
  }

  const complete = () => !answers.includes(null);
  const graded = q => answers[q.number] != null;
  const correct = q => answers[q.number] === q.correct;
  const score = () => questions.filter(correct).length;
  const status = q => !graded(q) ? "" : correct(q) ? "correct" : "missed";

  // The small diagrams in the answer choices use the same bottom-to-top positions as the main view.
  function sequence(value) {
    const digits = value.split(" ");
    const columns = digits.map((digit, i) => `<path d="M${6 + i * 14} 5v24"/><circle cx="${6 + i * 14}" cy="${29 - digit * 8}" r="3.5"/>`).join("");
    return `<svg viewBox="0 0 54 34" aria-hidden="true">${columns}</svg><code>[${digits.join(", ")}]</code>`;
  }

  const reviewLink = q => `<a class="quiz-review" href="${q.review}"><svg class="icon small" aria-hidden="true"><use href="#i-book"/></svg>Lesson · ${q.lesson.title}</a>`;
  function questionBody(q) {
    const done = graded(q);
    const chosen = done ? answers[q.number] : pending;
    const buttons = q.choices.map(([answer], i) => {
      const outcome = !done ? "" : i === q.correct ? "right" : i === chosen ? "wrong" : "";
      const mark = outcome === "right" ? "✓" : "×";
      return `<label class="quiz-choice ${outcome}">
        <input type="radio" name="answer" value="${i}" ${i === chosen ? "checked" : ""} ${done ? "disabled" : ""}>
        <span class="quiz-letter">${letters[i]}</span>
        <span class="quiz-value">${q.layout === "sequences" ? sequence(answer) : answer}</span>
        ${outcome ? `<span class="quiz-mark" aria-hidden="true">${mark}</span><span class="sr-only">${outcome === "right" ? "Correct answer" : "Your incorrect answer"}</span>` : ""}
      </label>`;
    }).join("");
    let feedback = "";
    if (done) {
      const correction = q.choices[chosen][1];
      feedback = `<section class="quiz-feedback ${status(q)}" id="quiz-feedback" tabindex="-1" aria-labelledby="quiz-verdict">
        <h3 id="quiz-verdict">${correct(q) ? "Correct" : `You chose ${letters[chosen]}. ${letters[q.correct]} is correct.`}</h3>
        ${correction ? `<p>${correction}</p>` : ""}
        <p>${q.explanation}</p>
        ${reviewLink(q)}
      </section>`;
    }
    return `<p id="quiz-prompt">${q.prompt}</p>
      <div class="quiz-choices ${q.layout || ""}" role="radiogroup" aria-labelledby="quiz-prompt">${buttons}</div>
      ${feedback}`;
  }

  function resultBody() {
    const missed = questions.filter(q => !correct(q));
    const first = firstScore !== null && firstScore !== score() ? `You scored ${firstScore} out of ${questions.length} on your first pass. ` : "";
    const list = items => `<ul class="quiz-list">${items.map(q => `<li>
      <a href="${pathFor(q)}"><span class="quiz-number">${String(q.number + 1).padStart(2, "0")}</span>${q.title}</a>
      ${reviewLink(q)}
    </li>`).join("")}</ul>`;
    return `<p>${first}${missed.length ? "Select a question to see its explanation, or retry the ones you missed. Your correct answers carry over." :
      "You completed every question. Revisit any answer below or take the quiz again."}</p>
      ${missed.length ? `<h3 class="quiz-list-title">To review · ${missed.length}</h3>${list(missed)}` : ""}
      ${score() ? `<h3 class="quiz-list-title">Answered correctly · ${score()}</h3>${list(questions.filter(correct))}` : ""}`;
  }

  questions.forEach((q, number) => {
    q.op = "quiz";
    q.scene = "quiz";
    q.number = number;
    q.correct = q.choices.findIndex(choice => choice.length === 1);
    q.lesson = lessons.find(step => pathFor(step) === q.review);
    q.topic = chapters[q.lesson.op];
    q.body = () => questionBody(q);
  });
  const results = {op: "quiz", scene: "quiz", id: "results", number: questions.length, topic: "Results",
    title: "Quiz results", view: "Results by topic", subtitle: "Select a block to inspect a question", body: resultBody};
  const resume = () => cursor < questions.length ? questions[cursor] : complete() ? results : questions[answers.indexOf(null)];

  function enter(step) {
    if (cursor !== step.number) pending = null;
    showAttempt = false;
    cursor = step.number;
    save();
  }

  function select(value) {
    if (!graded(resume())) pending = value;
  }

  function grade(q) {
    if (graded(q) || pending === null) return;
    answers[q.number] = pending;
    pending = null;
    if (complete() && firstScore === null) firstScore = score();
    save();
  }

  function next(q) {
    if (complete()) return results;
    return questions.slice(q.number + 1).find(item => !graded(item)) || questions[answers.indexOf(null)];
  }

  function restart(onlyMissed) {
    if (!onlyMissed) firstScore = null;
    answers = answers.map((choice, i) => onlyMissed && correct(questions[i]) ? choice : null);
    pending = null;
    cursor = answers.indexOf(null);
    save();
    return resume();
  }

  function figure(q) {
    if (q === results) return {id: "results", questions, correct};
    const done = graded(q);
    const compare = q.layout === "sequences" && done && !correct(q);
    const selected = done ? (showAttempt ? answers[q.number] : q.correct) : pending;
    const sequence = q.layout === "sequences" && selected != null ? q.choices[selected][0].split(" ").map(Number) : null;
    return {id: q.id, done, sequence, compare, showAttempt};
  }

  function action(q) {
    if (q === results) return score() === questions.length ? "Retake quiz" : `Retry missed (${questions.length - score()})`;
    if (!graded(q)) return "Check answer";
    if (complete()) return "View results";
    return q.number === questions.length - 1 ? "Next unanswered" : "Next question";
  }

  return {questions, results, action, complete, enter, figure, grade, graded, next, restart, resume, score, select, status,
    canAdvance: q => q === results || graded(q) || pending !== null,
    answered: () => answers.filter(a => a !== null).length,
    toggleAttempt: () => { showAttempt = !showAttempt; }};
}
