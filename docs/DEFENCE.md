# Interview guide

## Explain the demo in three lines

A dated event table determines which stored spans to show.
A citation link narrows the candidate judgments and hybrid retrieval ranks only court passages.
A source pointer reconstructs each passage and a page digest checks the exported copy.

## Questions to practise

**Why can a later judgment matter to an earlier query?** A court may interpret an earlier version or discuss prospective operation. Show the decision date separately. Verify the version from explicit language or abstain.

**Why use BM25 before a transformer?** It provides a reproducible baseline for legal terminology. Rare matching terms receive greater weight, repeated matches saturate and passage length is normalised. It misses paraphrases and cannot infer agreement.

**Does SHA-256 prove the statute is correct?** It detects byte differences against a recorded digest. Authority, faithful extraction, complete amendment history and legal applicability are separate questions.

**Where is the AI?** MiniLM represents queries and passages as vectors. Hybrid search combines their cosine ranking with BM25 using reciprocal ranks. InLegalBERT suggests roles offline for review. No generative model runs. Evidence links provide traceability. They do not explain neural internals.

## Five points to remember

1. Source bytes are preserved separately from extracted text.
2. Dates outside coverage produce an explicit abstention.
3. An interpreted version requires its own evidence.
4. Court passages and party submissions occupy different fields.
5. Automated tests check implementation behaviour. Expert evaluation remains outstanding.

## Pilot

Use one public example with a willing reviewer. Ask how they last established commencement, what sources they checked, what they missed and how long it took. Compare the same task manually on Indian Kanoon, with keyword search, a general chatbot and licensed access to SCC Online, CaseMine and LeXi where available. Record outcome, evidence quality, elapsed time and reviewer notes without client facts. Conduct five to ten interviews before pricing. No pilot or pricing results are claimed.
