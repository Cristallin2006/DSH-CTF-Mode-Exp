# Experimental CTF method library: completeness report

- Generated: 2026-12-18T08:25:13.468119+00:00
- Skills markdown files: 241 (method entries 215, skill entries 18, case libraries 8, unclassified 0)
- WP writeups: 41 (PWN 17), all PWN WPs mapped: True
- PWN method-card references: 48 (17 original cards preserved: True; new 3 cards present: True)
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

## All WP cases

| category | cases | PWN mapped |
|---|---|---|
| PWN | 17 | 17 |
| Web | 9 | 9 |
| Crypto | 6 | 6 |
| Misc | 6 | 6 |
| Reverse | 3 | 3 |

## Notes

- The method catalog indexes every skill markdown reference file that is not a skill entry or a private case library; this includes the 17 original PWN cards, the 3 newly added PWN cards, all other skill references, and the analysis/engineering references.
- WP entries store paths and hashes, not WP content; no WP flag or writeup is returned by method_lookup.
- The 17 original card bodies are preserved unchanged; this pass adds the three missing PWN cards and the catalog/audit rather than rewriting existing methods.
