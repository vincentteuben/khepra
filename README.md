<p align="center"><img src="design/khepra.svg" width="220" alt="KHEPRA eye of awakening"></p>

# KHEPRA

**Universal WebAssembly bootstrap loader for LLM execution environments.**

*From nothing into existence.*

KHEPRA isolates the transport and boot problem from RAITH, RASTA, KEHMRA and PocketOS. Stage 0 has one contract: execute a real WASM function and observe `0x1337`.

```c
uint16_t khepra_boot(void) { return 0x1337; }
```

## Build and test

Requires Clang with the wasm32 target, wasm-ld and Node.js (no Emscripten or npm dependencies).

```sh
bash build.sh
node test/boot.test.mjs
```

Open `dist/khepra.html` in a browser, or use the checked-in [stage-0 demo](demo/khepra.html) or the [LLM instructions](llms.txt). Click BOOT KHEPRA. Success is shown only after the actual exported function returns the expected value. The generated page contains the compiler-produced bytes, not a simulated result.

## Architecture

Host -> transport adapter -> WASM compile -> instantiate -> boot contract -> future kernel handoff.

Stage 0 uses inline byte transport only: no network requests, storage, canvas, installer, or RAITH dependencies. Host support must be measured, not inferred from the host name.

| Host | Status |
| --- | --- |
| Node.js | Local real WASM execution verified |
| Browser | Demo provided; device test pending |
| ChatGPT desktop / Android / iPad | Pending |
| Claude / Gemini | Pending |

The checked-in demo uses a 69-byte compiler output; different Clang versions may emit different valid bytes. Future work: transport negotiation, size sweeps, integrity verification, optional storage and generic kernel handoff. No claim of cross-host persistence or universal execution until verified.
