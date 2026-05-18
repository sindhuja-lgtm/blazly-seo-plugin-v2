# Bulk Blog Generation — Scalability & Performance Redesign

## 1. Current state, in one diagram

```
Browser tab (must stay open)
  └─ articles[] (React state)
  └─ generationQueue (ref)
        └─ processQueue() — serial loop, 1 article at a time
              └─ generateBlogMutation
                    ├─ generateBlogPost          [LLM call 1]
                    ├─ analyzeOnPageSEO          [LLM call 2]
                    ├─ enhanceSeo                [LLM call 3]
                    ├─ advancedHumanizeText      [LLM call 4]
                    ├─ analyzeOnPageSEO (again)  [LLM call 5]
                    └─ addBlogPost → Firestore
```

For a 10-article Pro batch at ~30 s/call this is **~25 minutes wall-clock** and dies the moment the tab closes. The 100-article enterprise cap is **~4 hours**.

## 2. Three bottlenecks, three fixes

The redesign attacks all three independently so each can be shipped on its own:

**A. Pipeline compression** removes LLM calls per article. Current pipeline averages 4–5 LLM round-trips. Target: 1–2. Same article, ~60% fewer tokens, ~60% lower latency, proportional cost savings.

**B. Bounded concurrency** runs N articles in parallel instead of one at a time. Target: 5 concurrent (tunable). For a 10-article batch this alone is a ~5× wall-clock win.

**C. Server-side durable queue** moves the loop off the browser and onto Firestore + Cloud Tasks. The user can close the tab, reopen tomorrow, and watch the same batch finish.

Multiplied together: a Pro 10-article batch goes from ~25 min (tab-bound, fragile) to ~2 min (durable, tab-optional). An enterprise 100-article batch goes from ~4 hours to ~20 min.

## 3. Pipeline compression

### 3.1 What each step actually contributes

Reading `generate-blog-post.ts`, `analyze-seo-onpage.ts`, `enhance-seo.ts`, and `advanced-humanize-text.ts`, the four LLM calls have heavy semantic overlap:

The generation prompt already enforces tone ("Storytelling"), language, target word count, meta tag length, and a human-written example. It produces well-structured HTML.

`analyzeOnPageSEO` then asks an LLM to score the same article it just generated. Most of what it scores — meta title/description length, heading hierarchy, primary-keyword presence in H1/H2/first paragraph, word count, internal link count — is **deterministically computable**, no LLM needed.

`enhanceSeo` takes that analysis and rewrites for SEO. Half the work overlaps with what the generation prompt was already asked to do.

`advancedHumanizeText` is mostly a list of anti-AI-tell rules: vary sentence length, drop hedging, avoid certain transitions, no em-dashes, etc. Those rules can be folded into the generation system prompt at zero extra cost.

The second `analyzeOnPageSEO` call exists only to produce `seoScore` for display. It's a measurement, not a transformation.

### 3.2 Proposed pipeline (1 LLM call + 1 local pass)

```
generateOptimizedBlog (1 LLM call) — merged generate + SEO + humanize prompt
  → { htmlContent, metaTitle, metaDescription }

scoreOnPageSEO (local, no LLM) — deterministic scorer
  → { seoScore, breakdown }
```

The merged prompt is the existing `generateBlogPostPrompt` plus the SEO rules from `enhanceSeo` plus the humanization rules from `advancedHumanizeText`, with explicit sections so the model handles each concern. This is what large-scale content systems converge on: one well-engineered prompt beats three chained mediocre ones, because each chain hop loses information and amplifies generic LLM tells (the humanizer keeps undoing what enhanceSeo just did, and vice versa).

The deterministic scorer (~150 lines of TypeScript) computes:
- Meta title length in `[50, 60]` characters (binary)
- Meta description length in `[140, 160]` characters (binary)
- Primary keyword in: meta title, H1, first 100 words, ≥1 H2, slug (5 binary checks)
- Heading hierarchy validity — H1 unique, no H3 before H2 (binary)
- Word count within ±15 % of target (binary)
- Keyword density 0.5–2.5 % (binary)
- Total internal anchor count ≥ 2 (binary)

Each check contributes a weight; sum → 0–100. Output matches the existing `seoScore: number` shape, no UI changes needed.

### 3.3 Quality safety net

Pipeline compression is the highest-quality risk in this redesign. Recommended rollout: ship the merged flow behind a feature flag (`useCompressedPipeline: boolean` in the user profile or a remote config). Run a small A/B for the first week, scoring 50 articles from each pipeline on (a) the deterministic SEO scorer above and (b) a one-shot Gemini "rate this article 1–10" judge. If quality is within 5 % at ~25 % of cost, flip the flag on for all users.

If quality regresses meaningfully, fall back to a 2-call variant: keep the merged generate+SEO prompt, restore `advancedHumanizeText` as a second pass. Still half the cost of today.

## 4. Bounded concurrency

A simple semaphore-style throttler — no library needed for this scale. Conceptual shape:

```ts
async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let cursor = 0;
  const pumps = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = cursor++;
      if (i >= items.length) return;
      results[i] = await Promise.allSettled([worker(items[i])]).then(r => r[0]);
    }
  });
  await Promise.all(pumps);
  return results;
}
```

Default limit: **5**. Tunable via a constant. Rationale: Gemini's free-tier RPM is generous but the Perplexity fallback model is the binding constraint; 5 is well under typical per-key quotas while still capturing most of the parallelism win (diminishing returns past 5 because each call is ~30 s wall-clock — 5 in flight already saturates user-perceived progress).

In the server-side world (Section 5) this limit moves to the Cloud Tasks queue's `maxConcurrentDispatches`, which gives global-per-user enforcement instead of per-browser-tab.

## 5. Server-side durable queue

### 5.1 Why move it off the browser

Three reasons, in priority order: (1) tab closure kills enterprise batches mid-run; (2) the user's machine can't be retried — if their wifi blips during article 47 of 100, that article is gone; (3) progress isn't shareable — they can't start a batch on desktop and check it on their phone.

### 5.2 Data model

Two new Firestore collections, scoped under the user document so existing security rules patterns apply directly:

```
/users/{uid}/blogBatches/{batchId}
  createdAt: Timestamp
  status: 'queued' | 'processing' | 'completed' | 'partial' | 'failed'
  language: string
  tone: string
  targetWordCount: number
  knowledgeBaseContent: string   // resolved once, snapshotted here
  totalCount: number
  completedCount: number
  errorCount: number
  startedAt: Timestamp | null
  finishedAt: Timestamp | null

/users/{uid}/blogBatches/{batchId}/articles/{articleId}
  title: string
  primaryKeyword: string
  secondaryKeywords: string
  status: 'queued' | 'processing' | 'completed' | 'error'
  blogId: string | null          // set on success, points at the existing blogs collection
  seoScore: number | null
  errorMessage: string | null
  retryCount: number
  enqueuedAt: Timestamp
  startedAt: Timestamp | null
  finishedAt: Timestamp | null
```

The `knowledgeBaseContent` is **resolved and frozen at batch creation time**. Today the client re-stringifies the same Brain content into every flow call — for a 100-article batch with a 50 KB brain that's 5 MB of redundant payload. Snapshot once, reference by `batchId` from the worker.

### 5.3 Components and flow

```
┌──────────┐   POST /enqueueBatch   ┌──────────────────────┐
│ Browser  │ ─────────────────────▶ │ Cloud Function       │
└──────────┘                        │ enqueueBatch         │
     ▲                              │ - validates CSV      │
     │ onSnapshot                   │ - writes batch doc   │
     │ (real-time)                  │ - writes N article   │
     │                              │   docs (status=queued)│
     │                              │ - creates N Cloud    │
     │                              │   Tasks              │
     │                              └──────────┬───────────┘
     │                                         │
     │                                         ▼
     │                              ┌──────────────────────┐
     │                              │ Cloud Tasks queue    │
     │                              │ blog-generation      │
     │                              │ maxConcurrent=5      │
     │                              │ maxRetries=3         │
     │                              │ exp. backoff         │
     │                              └──────────┬───────────┘
     │                                         │
     │                                         ▼ HTTP POST per article
     │                              ┌──────────────────────┐
     │                              │ Cloud Function       │
┌────┴─────┐ writes  ┌───────────┐  │ processArticle       │
│ Firestore│◀────────│           │◀─│ - idempotency check  │
└──────────┘         │           │  │ - merged Genkit flow │
                     └───────────┘  │ - score locally      │
                                    │ - addBlogPost        │
                                    │ - update article doc │
                                    └──────────────────────┘
```

`enqueueBatch` is a callable Cloud Function (auth handled by Firebase Auth context, same as existing API routes). It writes the batch + article docs in a single transaction, then fans out Cloud Tasks. Cloud Tasks is preferred over Pub/Sub here because it gives per-task retries, deadlines, and an explicit concurrency cap — Pub/Sub would need a separate rate limiter.

`processArticle` is the worker. Runs as a 2nd-gen Cloud Function with `timeoutSeconds: 540` (the practical Genkit ceiling for one article is well under this; the long timeout exists only to absorb Gemini cold starts and Perplexity fallback latency). Idempotency is enforced by reading the article doc first — if `status != 'queued'` the worker returns immediately, so a Cloud Tasks duplicate dispatch doesn't double-bill the user.

The browser does not poll. It calls `enqueueBatch`, gets back a `batchId`, then `onSnapshot`s `/users/{uid}/blogBatches/{batchId}` and its `articles` subcollection. Every status transition the worker writes is pushed to the UI in real time. This is also why mobile / cross-device works for free — any client logged in as the same user gets the same stream.

### 5.4 Failure & retry

Cloud Tasks handles the easy half: transient 5xx and 429 from the LLM provider trigger automatic retries with exponential backoff (start 10 s, double up to 5 min, max 3 attempts — tunable). After the final retry, the worker catches and writes `status: 'error'` with the exception message; Cloud Tasks doesn't retry past `maxAttempts`.

The hard half — non-transient failures like bad input or content-policy refusals — gets a single retry with a sanitized prompt, then surfaces the error verbatim to the user with the existing "Retry" UI. The retry endpoint just resets the article doc to `queued` and re-enqueues one Cloud Task.

A small batch-completion watcher (`onDocumentWritten` Firestore trigger on `articles/{articleId}`) recomputes the parent batch's `completedCount` / `errorCount` and transitions batch status to `completed` (all done, no errors) or `partial` (done with some errors) or `failed` (zero completed). This avoids racey client-side aggregation.

## 6. Client-side changes

The bulk-generator page becomes considerably simpler. The `generationQueue` ref, `processQueue` recursive loop, `isProcessingQueue` guard, and the entire generation mutation move to the server. What remains:

1. CSV parsing and limit enforcement (unchanged — `handleFileUpload`).
2. Brain selection and knowledge base concatenation (unchanged — `handleConfirmBrainSelection`).
3. `handleStartGeneration` → calls `enqueueBatch` Cloud Function with the parsed articles + frozen knowledge base content, gets a `batchId`.
4. A `useBatch(batchId)` hook that opens two `onSnapshot` listeners (batch doc + articles subcollection) and returns the same `articles[]` shape the current UI consumes.
5. Per-article `Retry` button calls a `retryArticle({ batchId, articleId })` Cloud Function instead of mutating local state.

The publish-to-Webflow and publish-to-WordPress flows stay on the client. They're per-article, user-driven, and don't benefit from server orchestration — they're cheap, synchronous, and the user is staring at the UI for the dialog anyway.

## 7. Migration plan (4 phases, shippable independently)

**Phase 1 — Quick wins (1 PR, ~1 day).** Add bounded concurrency (limit=5) to the existing client-side queue using the throttler from §4. Add exponential backoff to the mutation with jitter. Estimated effort: ~80 LOC. Expected wall-clock improvement: ~4× on a 10-article batch (limited by client and by 4-call pipeline). No infra changes, no quality risk. Ship this first.

**Phase 2 — Pipeline compression (1 PR + feature flag, ~3 days).** Add `generateOptimizedBlog` flow as a merged prompt. Add `scoreOnPageSEO` deterministic scorer in `src/lib/seo-score.ts`. Gate behind `userProfile.useCompressedPipeline` flag, default off. Internal QA: generate 50 articles each path, score both ways, eyeball outputs. Roll out by tier (enterprise → pro → trial) over a week.

**Phase 3 — Server-side queue (~1 week).** Add the two Firestore collections + security rules. Implement `enqueueBatch`, `processArticle`, `retryArticle` as Cloud Functions. Set up the Cloud Tasks queue with the params from §5.3. Wire the `useBatch` hook on the client. Run dual-write for the first day (client still does its own queue, but also writes server-side) to verify parity, then flip the client over.

**Phase 4 — Cleanup (~1 day).** Remove the client-side `generationQueue` / `processQueue` machinery. Remove the dual-write. Document the new architecture in `docs/`.

## 8. Open questions & risks

The merged prompt may underperform on edge cases — very long articles (2000+ words), multilingual output, or comparison-table generation. Recommended mitigation: keep the 4-call pipeline available behind the same feature flag as a fallback. Cost is only paid when the flag flips.

Cloud Tasks adds a Firebase IAM surface: the queue's service account needs `roles/cloudtasks.enqueuer` for the enqueuer function and `roles/cloudfunctions.invoker` for the worker. Document this in `firebase.json` deployment notes.

Genkit's flow-level auth assumes a Firebase Auth context on the request. The worker runs without one. Either (a) pass `userId` as a flow input and skip auth assertions when called from the worker, or (b) mint a custom token in the worker. Option (a) is simpler and matches how `validate-license-key` already works.

Firestore listener fan-out: if a user runs a 100-article batch and has the dashboard open in 5 tabs, that's 5 active listeners. Firestore's listener limit is generous (1 M concurrent per project) but billing is per-document-read on update. For a 100-article batch with ~5 status transitions per article, that's 500 doc updates × 5 listeners = 2500 reads. Negligible at this scale, but worth noting if bulk batches scale to thousands of articles.

The deterministic SEO scorer is approximate. If product wants to keep an LLM "expert review" as an upsell, the merged-pipeline output can still feed `analyzeOnPageSEO` on demand from the per-article detail page — not the bulk path.

## 9. Expected outcomes

| Scenario | Today | After Phase 1 | After Phase 2 | After Phase 3 |
|---|---|---|---|---|
| Pro, 10 articles | ~25 min, tab-bound | ~6 min, tab-bound | ~3 min, tab-bound | ~2 min, tab-optional |
| Enterprise, 100 articles | ~4 hr, tab-bound | ~50 min, tab-bound | ~25 min, tab-bound | ~20 min, tab-optional |
| LLM calls per article | 4–5 | 4–5 | 1 (or 2 in fallback) | 1 (or 2 in fallback) |
| Survives tab close | no | no | no | yes |
| Survives wifi blip | no | no (full retry) | no (full retry) | yes (per-article retry) |
| Cost per article | 1× | 1× | ~0.25× | ~0.25× |

Each phase is independently shippable and independently valuable. Phase 1 alone is a meaningful UX win for a day of work.
