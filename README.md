# Lodestar Academy

[Lodestar Academy](https://chainsafe.github.io/lodestar-academy/) is a collection of interactive lessons for engineers who want to understand how Ethereum clients work. Follow a diagram step by step, change the inputs to a worked example, and test your understanding with a quiz.

## Lessons

### leanXMSS · One-time signatures and Merkle trees

How can a validator sign many messages under one public key when each signing key is safe to use only once? Start with a four-bit toy model, explore a tree of one-time keys, then follow a signature through key generation, signing and verification.

[Start the lesson](https://chainsafe.github.io/lodestar-academy/leanxmss/) · [Take the quiz](https://chainsafe.github.io/lodestar-academy/leanxmss/#quiz) · [Inspect the worked example](tools/leanxmss-trace/)

## Adding a lesson

Each lesson lives in its own directory under `site/` with an `index.html` and its own assets. This gives each topic a stable URL. For example, a future lesson on Simple Serialize (SSZ) could live at `site/ssz/` and a lesson on Ethereum consensus at `site/consensus/`.

List new lessons here and link them from [the Academy homepage](site/index.html). With one lesson available, the homepage opens leanXMSS directly.

## Run locally

Install Python 3 and a current stable Rust toolchain with Cargo. The leanXMSS lesson uses Rust to generate its example data. From the repository root, run

```sh
python3 serve.py
```

Open [localhost:8001](http://localhost:8001/). To preview on a phone on the same network, run `python3 serve.py --lan` and open the computer’s LAN address on port 8001. Pass a different port as a positional argument, for example `python3 serve.py 8080 --lan`.

## Build the static site

```sh
python3 serve.py --build
```

Open `site/index.html` offline or serve the contents of `site/` from any static host. The [Pages workflow](.github/workflows/pages.yml) runs this build on pushes to `main` and publishes only `site/`.
