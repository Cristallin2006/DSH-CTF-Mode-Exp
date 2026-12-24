# Experimental CTF method library: completeness report

- Generated: 2026-12-24T12:26:26.194164+00:00
- Skills markdown files: 338 (method entries 312, skill entries 18, case libraries 8, unclassified 0)
- WP writeups: 41 (PWN 17), all PWN WPs mapped: True
- Non-PWN WP writeups: 24, all mapped: True
- No-substantive-WP cases (unsolved/trivial; mapped to generic base methods): Crypto6_crp-11741, Misc6_问卷调查, Web1_BlindReview
- PWN method-card references: 67 (17 original cards preserved: True; new 3 cards present: True)
- Injects with skill_plan references/*.md: 247; non-injectable root files (retained in catalog for discovery): 65
- Duplicate method IDs: 0; dangling method paths: 0

## Method/case boundary

The `method_lookup` tool uses only `method-index.json` entries. WP writeups and the historical WP/case libraries are kept in the private `case-ledger.json`; they are not returned by `method_lookup`.

Case-library files (excluded from method_lookup):

- `skills/ctf-crypto/historical.md` — CTF Crypto - Historical Ciphers
- `skills/ctf-web/field-notes.md` — CTF Web Field Notes
- `skills/pwn-exploit/references/advanced-exploits-2.md` — CTF Pwn - Advanced Exploit Techniques (Part 2)
- `skills/pwn-exploit/references/advanced-exploits-3.md` — CTF Pwn - Advanced Exploit Techniques (Part 3)
- `skills/pwn-exploit/references/advanced-exploits-4.md` — CTF Pwn - Advanced Exploit Techniques (Part 4)
- `skills/pwn-exploit/references/advanced-exploits-5.md` — CTF Pwn - Advanced Exploit Techniques (Part 5)
- `skills/pwn-exploit/references/advanced-exploits.md` — CTF Pwn - Advanced Exploit Techniques
- `skills/pwn-exploit/references/field-notes.md` — Pwn Field Notes

## PWN WP coverage

| WP | method card(s) |
|---|---|
| `PWN10_HESEUS` | `pwn-exploit/references/blind-forgery` |
| `PWN11_oldsvr` | `pwn-exploit/references/big-endian-uclibc` |
| `PWN12_ez_qemu` | `pwn-exploit/references/qemu-device` |
| `PWN13_CanonicoPWN` | `pwn-exploit/references/kernel-no-attachment` |
| `PWN14_hexachord` | `pwn-exploit/references/constrained-polyglot` |
| `PWN15_What The Fox!` | `pwn-exploit/references/browser-pwn` |
| `PWN16_shadowledger` | `pwn-exploit/references/kvm-ioctl`, `pwn-exploit/references/kvm-guest-receipts` |
| `PWN17_Ironclad` | `pwn-exploit/references/windows-driver-ring`, `pwn-exploit/references/windows-pwn` |
| `PWN1_babel` | `pwn-exploit/references/gc-managed-runtime` |
| `PWN2_babyark` | `pwn-exploit/references/js-engine-bytecode` |
| `PWN3_babysilent` | `pwn-exploit/references/blind-oracle` |
| `PWN4_babystar` | `pwn-exploit/references/protocol-data-only` |
| `PWN5_Babyv8` | `pwn-exploit/references/jit-sandbox` |
| `PWN6_bad_puppet` | `pwn-exploit/references/threaded-queue` |
| `PWN7_Blackout` | `pwn-exploit/references/two-stage-service` |
| `PWN8_drywell` | `pwn-exploit/references/heap-nibble` |
| `PWN9_easytl` | `pwn-exploit/references/tls-callback-psk` |

## Non-PWN WP coverage

| WP | method card(s) |
|---|---|
| `Web1_BlindReview` | `ctf-web/references/core-observations`, `ctf-web/references/differential-diagnostics` |
| `Web2_cwp` | `ctf-web/references/web-batch-trust-boundaries` |
| `Web3_ezphp` | `ctf-web/references/php-ssrf-session-pop`, `ctf-web/references/web-decoy-identification` |
| `Web4_ezstar` | `ctf-web/references/web-proxy-internal-binary` |
| `Web5_ezcms` | `ctf-web/references/web-parser-trust-and-upload`, `ctf-web/references/web-decoy-identification` |
| `Web6_Crack a Little Smile` | `ctf-web/references/php-unserialize-lifecycle`, `ctf-web/references/web-decoy-identification` |
| `Web7_fault_web_and_fault_hash` | `ctf-web/references/web-auth-config-ci-cache`, `ctf-web/references/web-decoy-identification` |
| `Web8_vaultlink` | `ctf-web/references/url-parse-ssrf`, `ctf-web/references/web-decoy-identification` |
| `Web9_vaultlink_revenge` | `ctf-web/references/gateway-session-boundary`, `ctf-web/references/web-decoy-identification` |
| `Crypto1_frozen` | `ctf-crypto/references/falcon-tree-noisy-ls` |
| `Crypto2_vmshare` | `ctf-crypto/references/custom-cipher-lane-mitm` |
| `Crypto3_hoRRibleRing` | `ctf-crypto/references/ring-lwe-search` |
| `Crypto4_zkRSA` | `ctf-crypto/references/zk-proof-record-recovery` |
| `Crypto5_crp-12025` | `ctf-crypto/references/rsa-known-bits-fault` |
| `Crypto6_crp-11741` | `ctf-crypto/references/crypto-attack-contracts` |
| `Misc1_宇宙微波背景辐射` | `ctf-misc/references/time-correlation-frame-order` |
| `Misc2_0perator` | `ctf-misc/references/kiosk-totp-component-build` |
| `Misc3_NeuronShuffle` | `ctf-misc/references/predictable-seed-weight-placement` |
| `Misc4_谍影重重7` | `ctf-misc/references/traffic-console-credential-chain` |
| `Misc5_Dreambound` | `ctf-misc/references/blackbox-model-discovery` |
| `Misc6_问卷调查` | `ctf-misc/quick-reference` |
| `Reverse1_ELFStudy` | `ghidra-static/references/elf-loader-slack-iframe` |
| `Reverse2_firmware` | `re-triage/references/firmware-keymat-ota` |
| `Reverse3_license` | `re-dynamic/references/trap-trace-instruction-decrypt`, `re-dynamic/references/unicorn-sigtrap-trace-gates`, `re-dynamic/references/whitebox-cipher-vm-hybrid` |

## All WP cases

| category | cases | PWN mapped |
|---|---|---|
| PWN | 17 | 17 |
| Web | 9 | 9 |
| Crypto | 6 | 6 |
| Misc | 6 | 6 |
| Reverse | 3 | 3 |

## Notes

- The method catalog indexes every skill markdown reference file that is not a skill entry or a private case library; this includes the 17 original PWN cards, the 24 newly added WP method cards (3 PWN + Web 8 / Crypto 5 / Misc 5 / Reverse 3), the reverse cross-cut verification-decoy triage card, the Web cross-cut decoy/ground-truth identification card (added in the 2026-12-24 QWB 2026 Web WP audit), the Web B1-B4 injectable conversion cards (auth/access, JWT/JWE, OAuth/SAML/CORS, SQLi/NoSQL; SSTI, XXE, LFI/path traversal, GraphQL; client-side XSS/CSP, cache/smuggling, Java/Python/.NET deserialization, Node prototype pollution, language code execution, multi-stage auth chain, CVE patterns, Web3), the Wave A external high-difficulty cards (HTTP desync/HTTP2-3, XS-Leaks, framework cache chains, ORM leaks, error-based SSTI, parser/Unicode differentials), the Wave B external high-difficulty cards (OAuth/SAML advanced, single-packet race, account takeover/business logic, .NET/SOAP, DB protocol/JDBC/Cypher, client signing/WebAuthn), the Wave C realtime/cloud/supply-chain/extension cards (WebSocket/SSE, cloud SSRF/internal chains, dependency confusion/CI supply chain, browser extension reverse), the crypto/misc conversion cards (RSA, ECC/isogeny, lattice/LWE/PQ, PRNG/LFSR/stream, block/hash, classic/DH/exotic, ZKP/solvers, encodings/media, Python/Bash jails, games/VMs, DNS/Linux privesc, RF/SDR/tooling), the license-failure postmortem cards (Unicorn SIGTRAP trace/gates; whitebox cipher + protected VM hybrid), the GCTF 2025 Web session/WP cards (local Web lab isolation, Python class pollution + Perl symbol table, JS safe/DevTools anti-debug, XSSI Error prototype/file://, shared secure-origin shim salt race, response charset XSS, Java custom readObject gadget), all other skill references, and the analysis/engineering references.
- WP entries store paths and hashes, not WP content; no WP flag or writeup is returned by method_lookup.
- The 17 original PWN card bodies are preserved unchanged; the WP pass adds 24 WP method cards plus reverse cross-cut triage, and the catalog/audit rather than rewriting existing methods. Web B1-B4 add curated injectable references from root legacy material; Wave A adds modern external-research cards with version/applicability boundaries; root legacy files remain non-injectable discovery/case sources.
- Web1/Crypto6 have no solved writeup content and Misc6 is a survey; they remain ledger entries with generic top-level method links (no fabricated WP method).
- The 2026-12-24 QWB 2026 Web WP audit adds one cross-cut decoy/ground-truth card plus concrete bypass/decoy refinements to existing Web cards; Web3/5/6/7/8/9 map to it as a secondary card. Web1 BlindReview still has no public WP; it is not fabricated.
- 2026-12-24 remediation Step 1 added 3 GCTF 2025 hard-solve cards (inflate Huffman stale table; Game Boy/SM83+MAME; state-derived encrypted flag). Step 2 aligned the first batch of 24 cards (16 Web + 3 hard-solve + 5 QWB Pwn/Rev) with capdist sidecars, knowledge-catalog evidence/scope/verification/review projection, install-manifest paths (12 previously missing) and formal evals (60 positive/47 negative). Catalog is 113 cards (56 with evidence metadata); 256 cards remain legacy/inferred; 65 root unchanged; no bulk root conversion.
