---
title: "vLLM Offloading: Model Weights vs. KV Cache"
date: "2026-11-30"
category: "Language Models"
description: "Weights help a model fit. KV cache saves work already done. Simple diagrams explain what moves, when, and why."
draft: false
---

**Offloading means using CPU RAM to hold data that would otherwise occupy GPU memory.**

But which data? That is the difference:

- **Weight offloading:** store part of the model in CPU RAM.
- **KV cache offloading:** store previously computed attention state in CPU RAM.

The CPU provides storage. **The GPU still does the main computation.**

<link rel="stylesheet" href="/assets/vllm-offloading.css?v=2">
<script type="module" src="/assets/vllm-offloading.js?v=2"></script>

## 1. What is in GPU memory?

| Data | Think of it as… | Size |
| --- | --- | --- |
| Model weights | What the model has learned | Mostly fixed |
| KV cache | Attention state for previous tokens | Grows with retained tokens and requests |
| Working memory | Space for intermediate calculations | Depends on the workload |

Weights are the model. The KV cache is work the model has already done.

## 2. Weight offloading: “The model does not fit.”

Suppose the GPU has **24 GB**, but the weights need **30 GB**.

They do not fit. Keep **10 GB** in CPU RAM instead:

- GPU: **20 GB of weights**.
- CPU: **10 GB of weights**.
- GPU space left: **4 GB** for other allocations.

<div class="offload-viz" data-offload="weights"><p>Before: 30 GB of weights cannot fit in 24 GB. After: 20 GB on the GPU, 10 GB in CPU RAM.</p></div>

Imagine six layers. Layers 1–4 have their weights on the GPU. Layers 5–6 have their weights in CPU RAM.

When the GPU reaches layers 5–6, it must access those weights across the interconnect. **The next generated token needs another forward pass, so that access happens again.**

That is the trade-off: **a bigger model can fit, but repeated host-memory access can slow it down.**

```bash
vllm serve MODEL --cpu-offload-gb 10
```

This option uses **GiB per GPU**, not decimal GB. The round-number diagram is a simplified capacity example; real execution also needs KV cache and working memory.

## 3. KV offloading: “Keep the work, not just the model.”

When generating a token, attention uses keys and values from previous tokens. The **KV cache** keeps them so they do not need to be computed again each time.

More users and longer contexts mean more KV state, even when everyone uses the same model.

<div class="offload-viz" data-offload="users"><p>With 14 GB of weights and 2 GB of KV state per request, one request uses 16 GB; five use 24 GB. Other allocations are omitted.</p></div>

Suppose a request contains a **20,000-token document**:

1. The GPU processes it and computes its KV state. This is **prefill**.
2. Completed KV blocks are copied to CPU RAM.
3. A later request has the same token prefix. Its cached state can be loaded back instead of recomputed.

**GPU and CPU can both have a copy.** Offloading does not mean “delete from the GPU, then move to the CPU.”

```bash
vllm serve MODEL \
    --enable-prefix-caching \
    --kv-offloading-size 32 \
    --kv-offloading-backend native
```

This sets up **32 GiB of CPU KV storage**. It does not add 32 GiB of VRAM, and it does not fetch the entire CPU cache on every decoding step.

### Follow A → B → A

Assume **10 GB of GPU KV space**, with caches **A = 6 GB** and **B = 8 GB**. The CPU buffer is **32 GiB ≈ 34.36 GB**.

<div class="offload-viz" data-offload="timeline"><p>A arrives: both tiers keep A. B arrives after A finishes: GPU holds B; CPU keeps A and B. A returns after B finishes: restore A from CPU.</p></div>

- **A arrives:** compute 6 GB on the GPU and copy it to CPU RAM.
- **B arrives:** A has finished. Reclaim its GPU space for B; keep A in CPU RAM.
- **A returns:** B has finished. Restore A from CPU and skip recomputing the matched prefix.

The bars share one GB scale: **A is the same length in both memories.** Gray is unused capacity. The GPU bar shows only its KV space, not total VRAM.

If CPU storage fills up, eligible older entries are evicted. The native connector's documented default is **LRU: least recently used**. Real caching operates on blocks or chunks, not whole users.

The lookup is simple:

<div class="ov-lookup" aria-label="Cache lookup"><div><strong>GPU hit</strong><span>Use it directly</span></div><div><strong>GPU miss, CPU hit</strong><span>Copy back to GPU</span></div><div><strong>Both miss</strong><span>Compute the missing KV state</span></div></div>

## 4. Why not use CPU RAM for everything?

**It holds more, but the GPU cannot read it as quickly.**

On a typical discrete-GPU server, CPU data crosses PCIe. Local GPU memory has much higher bandwidth.

<figure class="ov-hardware" aria-label="CPU RAM connects over PCIe at 32 GB per second to GPU VRAM. GPU compute reads local memory at an illustrative 3350 GB per second.">
<div class="ov-hw-path">
<div class="ov-hw-node ov-cpu"><strong>CPU RAM</strong><span>Host storage</span></div>
<div class="ov-hw-link ov-pcie"><span>PCIe</span><i aria-hidden="true"></i><strong>32 GB/s</strong><small>PCIe 4.0 x16</small></div>
<div class="ov-hw-node ov-vram"><strong>GPU VRAM</strong><span>Local storage</span></div>
<div class="ov-hw-link ov-local"><span>Local memory</span><i aria-hidden="true"></i><strong>3,350 GB/s</strong><small>GPU memory bandwidth</small></div>
<div class="ov-hw-node ov-compute"><strong>GPU</strong><span>Compute cores</span></div>
</div>
<p class="ov-hw-takeaway">About <strong>105×</strong> more bandwidth from local GPU memory.</p>
<figcaption>Illustrative H100 SXM and rounded PCIe 4.0 x16 peak bandwidths. Link thickness is schematic, not to scale.</figcaption>
</figure>

For **10 GB**, the ideal transfer-time calculation gives:

- Local GPU read: **about 3 ms**.
- Across PCIe: **about 313 ms**.

<div class="offload-viz" data-offload="transfer"><p>Time = data size ÷ bandwidth. 10 GB / 3,350 GB/s ≈ 3 ms; 10 GB / 32 GB/s ≈ 313 ms.</p></div>

These are bandwidth-only estimates, not measured token latency.

**Weights:** accessing host weights repeatedly adds cost.  
**KV cache:** a transfer can still be a win if it is cheaper than repeating prefill.

## 5. Which one should be used?

| Problem | What to consider |
| --- | --- |
| Model weights do not fit | Weight offloading |
| Long prefixes recur | KV offloading |
| Requests are preempted and later resumed | KV offloading may avoid recomputation |
| Weights fit and there is little cache reuse | Offloading may add cost without much benefit |

For an assistant that repeatedly uses a long system prompt or shared document, KV reuse can reduce duplicate prefill work. It does **not** directly separate prefill and decoding compute.

**Remember: weight offloading helps a model fit. KV offloading helps keep useful work. Both pay for data movement.**

<details>
<summary>Implementation details and caveats</summary>
<ul>
<li>The six-layer example is conceptual. Current vLLM documentation describes <code>--cpu-offload-gb</code> using UVA host-memory access; an entire layer need not be copied into a temporary VRAM buffer. A separate prefetch backend is also available.</li>
<li>The native KV connector can overlap transfers with computation. Active attention still needs GPU-accessible state; host cache capacity does not automatically extend the supported active context.</li>
<li>Only matching cached prefixes avoid recomputation. Uncached suffixes and boundary work still need computation. Cache identity depends on tokens and relevant settings, not the user.</li>
<li>The A/B/A snapshots show completed transfers and reclaimable GPU blocks. Actual scheduling and eviction are block- or chunk-based.</li>
<li><code>--kv-offloading-size</code> is in GiB, summed across tensor-parallel ranks. <code>--cpu-offload-gb</code> is in GiB per GPU. 1 GB = 10⁹ bytes; 1 GiB = 2³⁰ bytes.</li>
<li>Backend and model support vary by version. Check <code>vllm --version</code> and <code>vllm serve --help</code>. Other CPU and GPU allocations need headroom.</li>
</ul>
</details>

## Sources

Official documentation checked November 30, 2026:

- [Weight offloading configuration](https://docs.vllm.ai/en/stable/api/vllm/config/offload/)
- [KV cache configuration](https://docs.vllm.ai/en/latest/api/vllm/config/cache/)
- [KV Offloading Usage Guide, v0.34.0](https://docs.vllm.ai/en/v0.34.0/features/kv_offloading_usage/)
- [Inside vLLM's New KV Offloading Connector](https://vllm.ai/blog/2026-01-08-kv-offloading-connector)
