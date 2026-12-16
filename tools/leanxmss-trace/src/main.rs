//! Reconstructs the lowSignature vector in ethereum/lean-xmss, formal/Tests/Spec.lean.
//! The seed, message and alternate inputs are public teaching data.

use std::fmt::Write;

use sha3::{Digest as _, Keccak256, Shake256, digest::ExtendableOutput};

const REVISION: &str = "5856693ec1e5c07dab91dc6ec0325c71898e652d";
const N: usize = 20;
const V: usize = 80;
const T: usize = 160;
const H: usize = 32;
const CACHED: usize = 10;
const E: usize = 612;
// Message mode, context length and context.
const FRAME: [u8; 20] = *b"\x00\x12leanXMSS:h32w4T160";
const ADRS_CHAIN: u8 = 0;
const ADRS_WOTS_PK: u8 = 1;
const ADRS_TREE: u8 = 2;
const ADRS_WOTS_PRF: u8 = 5;
const ADRS_SURROGATE: u8 = 8;
const ADRS_KEYS: u8 = 9;

type Digest = [u8; N];
type Message = [u8; 40];
type Chain = [Digest; 4];

fn hex(bytes: &[u8]) -> String {
    bytes.iter().fold(String::new(), |mut out, b| {
        write!(out, "{b:02x}").unwrap();
        out
    })
}

fn keccak(parts: &[&[u8]]) -> [u8; 32] {
    let mut state = Keccak256::new();
    for part in parts {
        state.update(part);
    }
    state.finalize().into()
}

fn shake256(parts: &[&[u8]], output: &mut [u8]) {
    use sha3::digest::Update;
    let mut state = Shake256::default();
    for part in parts {
        state.update(part);
    }
    state.finalize_xof_into(output);
}

fn truncate(hash: [u8; 32]) -> Digest {
    hash[..N].try_into().unwrap()
}

// The layer and tree number are zero for this single tree.
fn adrs(kind: u8, leaf: usize, word2: usize, word3: usize) -> [u8; 22] {
    let mut address = [0; 22];
    address[9] = kind;
    for (slot, word) in address[10..].chunks_exact_mut(4).zip([leaf, word2, word3]) {
        slot.copy_from_slice(&(word as u32).to_be_bytes());
    }
    address
}

fn th(p: &Digest, address: &[u8; 22], input: &[u8]) -> Digest {
    truncate(keccak(&[p, address, input]))
}

fn step(p: &Digest, e: usize, i: usize, j: usize, value: &Digest) -> Digest {
    th(p, &adrs(ADRS_CHAIN, e, i, j), value)
}

fn join(p: &Digest, e: usize, ends: &[Digest; V]) -> Digest {
    th(p, &adrs(ADRS_WOTS_PK, e, 0, 0), ends.as_flattened())
}

fn chains(p: &Digest, seed: &[u8; 32], e: usize) -> [Chain; V] {
    let mut starts = [[0; N]; V];
    shake256(
        &[p, &adrs(ADRS_WOTS_PRF, e, 0, 0), seed],
        starts.as_flattened_mut(),
    );
    core::array::from_fn(|i| {
        let mut chain = [starts[i]; 4];
        for j in 0..3 {
            chain[j + 1] = step(p, e, i, j, &chain[j]);
        }
        chain
    })
}

fn parent(p: &Digest, z: usize, j: usize, children: &[Digest; 2]) -> Digest {
    th(p, &adrs(ADRS_TREE, 0, z, j), children.as_flattened())
}

fn levels(p: &Digest, leaf: Digest, path: &[Digest; H]) -> [Digest; H + 1] {
    let mut nodes = [[0; N]; H + 1];
    nodes[0] = leaf;
    for (z, &sibling) in path.iter().enumerate() {
        let index = E >> z;
        let mut pair = [sibling; 2];
        pair[index & 1] = nodes[z];
        nodes[z + 1] = parent(p, z + 1, index >> 1, &pair);
    }
    nodes
}

fn digits(digest: &[u8; 32]) -> [usize; V] {
    core::array::from_fn(|i| usize::from((digest[i / 4] >> (6 - 2 * (i % 4))) & 3))
}

fn main() {
    let seed: [u8; 32] = core::array::from_fn(|i| 0x80 + i as u8);
    let message: Message = core::array::from_fn(|i| 0x21 + i as u8);
    let last = (1u32 << CACHED) - 1;
    let mut keys = [0; N + 32];
    shake256(
        &[
            b"leanXMSS",
            &[0; 4],
            &0u32.to_be_bytes(),
            &last.to_be_bytes(),
            &adrs(ADRS_KEYS, 0, 0, 0),
            &seed,
        ],
        &mut keys,
    );
    let (p, prf) = keys.split_first_chunk::<N>().unwrap();
    println!("const trace = {{");
    println!("  revision: {REVISION:?}, e: {E}, cached: {CACHED}, target: {T},");
    println!(
        "  seed: {:?}, message: {:?}, frame: {:?},",
        hex(&seed),
        hex(&message),
        hex(&FRAME)
    );
    println!("  parameter: {:?}, prf: {:?},", hex(p), hex(prf));

    // The fixture builds one complete subtree of height CACHED. Show the four leaves under E >> 2.
    let mut path = [[0; N]; H];
    let mut nodes: Vec<_> = (0..=last as usize)
        .map(|e| join(p, e, &chains(p, &seed, e).map(|c| c[3])))
        .collect();
    let leaf = nodes[E];
    for (z, sibling) in path.iter_mut().enumerate() {
        if z < 2 {
            let field = if z == 0 { "leaves" } else { "pairs" };
            println!("  {field}: {{");
            let first = E >> z;
            for (offset, node) in nodes[first..first + (4 >> z)].iter().enumerate() {
                println!("    {}: {:?},", first + offset, hex(node));
            }
            println!("  }},");
        }
        if z < CACHED {
            *sibling = nodes[(E >> z) ^ 1];
        } else {
            // The reference test key uses a surrogate for each subtree outside 0..=1023.
            shake256(&[p, &adrs(ADRS_SURROGATE, 0, z, 1), &seed], sibling);
            nodes.push(*sibling);
        }
        nodes = nodes
            .as_chunks::<2>()
            .0
            .iter()
            .enumerate()
            .map(|(j, pair)| parent(p, z + 1, j, pair))
            .collect();
    }
    let root = nodes[0];
    let fold = levels(p, leaf, &path);
    assert_eq!(fold[H], root);
    println!(
        "  root: {:?}, siblings: {:?},",
        hex(&root),
        path.map(|v| hex(&v))
    );
    println!("  fold: {:?}, chains: {{", fold.map(|v| hex(&v)));
    for e in E..E + 4 {
        println!("    {e}: [");
        for chain in chains(p, &seed, e) {
            println!("      {:?},", chain.map(|v| hex(&v)));
        }
        println!("    ],");
    }
    println!("  }},");

    let mut r = truncate(keccak(&[
        prf,
        p,
        &FRAME,
        &message,
        &(E as u32).to_be_bytes(),
    ]));
    let hash = |r: &Digest, e: usize, m: &Message| {
        keccak(&[r, p, &root, &FRAME, m, &(e as u32).to_be_bytes()])
    };
    println!("  trials: [");
    for attempt in 1..=8 {
        let d = hash(&r, E, &message);
        println!("    {{randomizer: {:?}, digest: {:?}}},", hex(&r), hex(&d));
        if digits(&d).iter().sum::<usize>() == T {
            assert_eq!(attempt, 8);
            break;
        }
        for byte in r.iter_mut().rev() {
            *byte = byte.wrapping_add(1);
            if *byte != 0 {
                break;
            }
        }
    }
    println!("  ],");
    let d = hash(&r, E, &message);
    let positions = digits(&d);
    assert_eq!(positions.iter().sum::<usize>(), T);
    let signed = chains(p, &seed, E);
    let openings: [Digest; V] = core::array::from_fn(|i| signed[i][positions[i]]);
    let sig = [r.as_slice(), openings.as_flattened(), path.as_flattened()].concat();
    // Keccak-256 of the exact lowSignature bytes in the pinned test.
    assert_eq!(
        hex(&keccak(&[&sig])),
        "57e7754015b6e58f0a5f3822054541ab9c4a648946d9bf9a230e7cd395291470"
    );
    println!("  signature: {:?},", hex(&sig));

    let wrong_index = hash(&r, E - 1, &message);
    assert_ne!(digits(&wrong_index).iter().sum::<usize>(), T);
    println!("  wrongIndexDigest: {:?},", hex(&wrong_index));

    // Both cases pass the sum check. Only compute the suffixes available to the verifier.
    let mut other = message;
    other[36..].copy_from_slice(&[0, 0, 0x5b, 0xe4]);
    let mut edited = openings;
    edited[0][0] ^= 1;
    for (name, input, values) in [
        ("otherMessage", &other, &openings),
        ("otherOpening", &message, &edited),
    ] {
        let d = hash(&r, E, input);
        let positions = digits(&d);
        assert_eq!(positions.iter().sum::<usize>(), T);
        println!(
            "  {name}: {{message: {:?}, digest: {:?}, chains: [",
            hex(input),
            hex(&d)
        );
        let ends = core::array::from_fn(|i| {
            let mut value = values[i];
            let mut suffix = vec![hex(&value)];
            for j in positions[i]..3 {
                value = step(p, E, i, j, &value);
                suffix.push(hex(&value));
            }
            println!("    {suffix:?},");
            value
        });
        let candidate = join(p, E, &ends);
        assert_ne!(candidate, leaf);
        let fold = levels(p, candidate, &path);
        assert_ne!(fold[H], root);
        println!("  ], fold: {:?}}},", fold.map(|v| hex(&v)));
    }
    path[0][0] ^= 1;
    let fold = levels(p, leaf, &path);
    assert_ne!(fold[H], root);
    println!(
        "  alteredSibling: {:?}, alteredFold: {:?}",
        hex(&path[0]),
        fold.map(|v| hex(&v))
    );
    println!("}};");
}
