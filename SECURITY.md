# Local prototype security report

Trust boundaries are the browser, loopback Python service, offline curator, remote publishers and optional model training environment. Protect client facts, court identities, archive bytes and review history.

| STRIDE | Control | Remaining risk |
|---|---|---|
| Spoofing | Loopback Host check, fixed HTTPS source list and no watcher redirects | Publisher trust and domain ownership still require review |
| Tampering | SHA-256 of originals, browser checks exported PDF copies against manifest | No signed trust root. A local writer could replace both |
| Repudiation | Offline review.py hash chain | Single writer only. Save the head independently to detect truncation |
| Disclosure | No query logging, analytics, accounts or cookies. File text remains in the tab | Browser history, extensions, clipboard, downloads, local bookmarks and clicked source links can disclose information |
| Denial of service | Size limits, fixed routes, basic request window, optional watcher budget | No production-grade connection limits or isolated PDF parser |
| Privilege escalation | Read-only service, CSP, textContent rendering, no model tools | Never feed untrusted PDFs to developer tools. Browser PDF viewer policy varies |

Use only public test material. Raw archive contains externally supplied data including a saved HTML snapshot. Never open the HTML as a web application. Never publish the archive or expose the Python development server to a network. Test paper copies may contain more information than the selected spans. Review every page and any anonymity or publication orders before sharing.

The watcher is off by default. Review access terms before enabling an individual source. A STOP file in the project root blocks new requests. One sequential operator only. Robots parsing is conservative on fetch errors but does not interpret every nonstandard directive. One attempt per hour, one robots request and at most one source request. No credentials, retries, forms or login. No publication. A match establishes byte equality only. Watch results are printed, not applied to UI. Manual review proposals have a separate local chain.

Bandit report covers run.py and tools. Browser smoke test includes literal HTML pasted in Lint. Automated dependency auditing, Semgrep, gitleaks, ZAP, adversarial evaluation, accessibility certification and load testing remain open. No runtime npm or pip dependencies for Reader. HSTS requires HTTPS at deployment. A local HTTP loopback application cannot test that deployment control.

Version 0.2 adds local GET endpoints for original PDFs and evidence bundles. Only known source IDs are resolved. Sections, dates and matched case identifiers are part of local download requests. Browser download history can retain them. Export contents include complete source files and may contain unrelated pages or personal data. Review before sharing. BNS HTML is shipped in the evidence ZIP with a .txt extension. Do not execute source content.

Version 0.5 permits WebAssembly compilation through wasm-unsafe-eval for local ONNX Runtime. Search uses bundled assets and one thread. Treat model files as executable dependencies and review upstream licences and hashes before redistribution. Bandit covers run.py, exports.py and tools. Its result gives no assurance about JavaScript or third-party binaries.

Version 0.6 stores deliberately saved matter names, passage offsets, document fingerprints, lookup dates and personal notes in a separate local IndexedDB database. The data is unencrypted. A user of the same browser profile and origin can read it. The notes JSON contains quoted source text and private writing. Do not use confidential material. Pinned searches are in memory. Personal notes are excluded from the evidence bundle. No sync or multi-writer coordination is implemented.

## 0.7 additions

Catalog access is read-only with parameterised SQL. Registry and review files originate outside the app and remain untrusted. Candidate PDF downloads use a fixed ID pattern, membership check, digest verification and attachment disposition. Hashes do not prove authenticity or publication rights. Never deploy this corpus as a public service.

Lint reads TXT, DOCX and PDF in a new module Worker per file. Its response policy blocks outbound connections and nested workers. Imports are same-origin. The worker terminates on completion, cancellation or 12 seconds. Limits are 4 MiB for a PDF or DOCX, 60 PDF pages, 256 KiB for TXT, 2 MiB for decompressed main XML, and 262144 UTF-16 code units of extracted text. Only text is displayed. Extraction is incomplete for scans, tables, revisions, embedded objects and other structures. The worker is not an OS-level sandbox and cannot guarantee a hard memory ceiling. Browser extensions and crash recovery are outside Kaal's control. Clear the editor and close the tab. Use public test inputs only.

Vendored PDF.js 5.4.624 legacy ESM, fflate 0.8.2 and sax 1.4.4 run locally. The SAX module is wrapped as an ES module. See docs for licenses and asset hashes. Recheck security advisories and licenses before distribution. Bandit covers Python only.

## 1.0 changes

Use only public test documents. OCR uses local workers, a 90-second application timeout and a six-page OCR cap. A worker is not a hardened OS sandbox. Large embedded images may still exhaust memory. The watchlist persists selected keys and fingerprints in this browser. Ask Kaal uses a locally available model or rules and sends no prompt through a Kaal API. Treat its selection as untrusted. Only whitelisted actions and unique input IDs pass the validator. External source links disclose navigation to the publisher. Do not expose this service to a network. Offline curators must isolate TAR and PDF processing. Watcher observations now append to the single-writer review chain. No observation authorizes publication. See docs/bandit.txt for the Python scan. Full deployment security testing and privacy review remain outstanding.

## 2.0 local edition

The loopback server limits requests across the whole process. During intensive repeated use a download may be cancelled. Wait for the 10-second window to reset before retrying. This is not a production service. Use only public examples. Trust Centre checks 635 signed entries via an Ed25519 manifest and a local SHA-256 recomputation. This is a release-specific key generated at packaging. No signing key is shipped. A compromised machine can replace the verification UI or code. Verify the archive checksum independently. Tests, prose and scan logs are outside the in-app manifest.

Private notebook exports use browser Web Crypto, PBKDF2 with SHA-256, a random 16-byte salt, 600,000 iterations and AES-256-GCM with a fresh 12-byte IV. The encrypted export does not modify plaintext local storage. UI clearing is not secure memory erasure. The masking preview is a convenience, not anonymisation. Machine matches and uploads have no automatic publication route.

The ZIP parser is now fflate 0.8.3. The optional PyMuPDF build pin is 1.26.7. The pip-audit report covers three pinned direct build packages only. The npm report covers the lockfile under docs/audit only. Bandit covers the Python application and tools. Semgrep uses three local rules in tools/policy.yml. These are limited checks. Gitleaks, ZAP, independent penetration testing, incident response, hardened parsing, authenticated deployment, secure backups and a full privacy assessment are outstanding.

## Judgment uploads in 2.1

Use only public, non-sensitive PDFs. The upload path passes bytes to a local browser worker. It does not send the PDF to a model or server. PDF parsing has a 4 MiB file cap, 60-page cap, 262,144 extracted character limit and a 90-second extraction deadline. English OCR may run on up to six sparse pages. A browser worker has no guaranteed process isolation or hard memory quota. Keep the browser patched. Avoid untrusted or confidential files. Clear document closes the working view without secure memory erasure. Downloads remain on disk. Export includes the entire original file and extracted pages even when only one passage was selected. Never redistribute private or restricted material.

The signed list can detect local changes against its embedded manifest. It does not establish who published this ZIP or whether any source is legally current. Older reports in docs are historical. Bandit and the three local Semgrep rules have limited coverage.

## Version 2.5

Quick Find stores up to three feature names on this device. Clear recent removes those names. Recent documents keeps up to five archive records in tab memory, excludes uploads and can be cleared from Workspace. Downloaded files and ordinary saved notes remain separate. AI Lab loads numeric JSON locally. Load only your own export. Lab files, pip installation and Python training run outside the web service. The 635 signed files include the training inputs, scripts and VS Code tasks. Mutable training outputs and user reviews are excluded. A local integrity check does not verify upstream authenticity.

The current Bandit scan in docs/bandit25.txt reported seven low-severity findings. Two flag seeded dataset shuffling, three concern the setup script's subprocess import and fixed argument lists, and two flag the word tokenisation pattern as a possible hard-coded password. The setup script uses the local interpreter and pip. Review those commands and dependencies before running them. Earlier audit reports are historical. This release has no independent penetration test.

## Version 2.6

Use a fresh folder and keep your personal training output separate. The website has no model import or AI Lab controls. The standard server startup validates archive receipts, source ownership, original file hashes, page hashes and selected indexes before serving. This can detect inconsistent local files. Trust Centre separately checks the signed 638-entry list. Neither mechanism establishes the identity of a publisher or verifies current law. The embedded public key can be replaced by someone controlling the installation. Mutable reports and user training outputs are outside the manifest. The local server is for development only. Bandit recorded seven low findings and zero medium or high findings in docs/bandit26.txt. No independent security audit was performed.
