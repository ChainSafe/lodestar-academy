# leanXMSS worked example

The [lesson](../../site/leanxmss/) follows the [leanXMSS specification at revision 5856693](https://github.com/ethereum/lean-xmss/blob/5856693ec1e5c07dab91dc6ec0325c71898e652d/formal/Scheme/Spec.lean). This revision uses 80 chains per one-time key and a digit sum of 160.

The [Rust generator](src/main.rs) recreates the [leaf 612 test vector](https://github.com/ethereum/lean-xmss/blob/5856693ec1e5c07dab91dc6ec0325c71898e652d/formal/Tests/Spec.lean), checks the signature bytes and reconstructed root, and computes the altered inputs used in the verification lesson. The example seed is public. Use it only for learning and testing.

Run `python3 serve.py --build` from the repository root to regenerate `site/leanxmss/trace.js`. The preview server and GitHub Pages build both run the generator, so Git ignores the output.
