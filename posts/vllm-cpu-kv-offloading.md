---
title: "vLLM Offloading: Model Weights vs. KV Cache"
date: "2026-11-30"
category: "Language Models"
description: "What moves into CPU RAM, when it returns, and why capacity is not bandwidth. Explore weight offloading and KV reuse with byte-proportional memory diagrams."
draft: false
---

Offloading means keeping data in another memory tier instead of requiring all of it to reside in GPU VRAM. In a typical GPU server, CPU RAM provides that larger tier. But **what is being stored there?** Moving model weights and storing a KV cache solve different problems.

In vLLM, `--cpu-offload-gb` refers to **model weight offloading**. `--kv-offloading-size` configures **KV cache offloading**. Both use host memory, but their data, access patterns, and performance trade-offs differ.

<link rel="stylesheet" href="/assets/vllm-offloading.css">
<script type="module" src="/assets/vllm-offloading.js"></script>

## 1. What occupies GPU memory?

| Data | What it contains | How its size behaves |
| --- | --- | --- |
| Model weights | The learned parameters of the model | Generally fixed for a given model, precision, and parallel layout |
| KV cache | Attention keys and values for previously processed tokens | Grows with retained tokens and concurrent requests, subject to the architecture and cache policy |
| Activations and working memory | Intermediate results and execution buffers | Varies with batching, execution strategy, and implementation |

Weight offloading changes where the **parameters** live. KV offloading changes where **previously computed attention state** can be retained. Neither should be confused with having the CPU perform the main Transformer computation.

## 2. Weight offloading: making room for the model

Suppose a GPU has **24 GB of VRAM**, but the model weights require **30 GB**. Ignore other allocations for the initial capacity comparison: even the weights alone do not fit.

If **10 GB of weights** are kept in CPU RAM, only **20 GB** need permanent GPU residency in this simplified example. This leaves **4 GB** for other GPU allocations. That is a capacity illustration, not a guarantee that a real model will run: KV cache, activations, runtime allocations, and any transfer staging must also fit.

<div class="offload-viz" data-offload="weights"><p>Before offloading: 30 GB of weights exceed 24 GB of VRAM by 6 GB. After offloading: 20 GB remain GPU-resident and 10 GB reside in CPU RAM, leaving 4 GB of GPU headroom.</p></div>

### What happens during computation?

Imagine six equally sized Transformer layers, each with **5 GB of weights**. Layers 1–4 have GPU-resident weights; layers 5–6 have CPU-resident weights. The GPU can process the first four layers using local weights. When it reaches the last two, it must obtain their weights across the CPU–GPU interconnect.

The next generated token requires another forward pass, so access to the offloaded weights happens again. This is not a one-time model-loading cost. In batched decoding, a forward pass can process multiple sequences together; it should not be interpreted as a separate full transfer for every individual user token.

**The storage location changes; the main computation still runs on the GPU.** The six-layer partition is a teaching model, not a promise about which layers vLLM selects. Current vLLM documentation describes `--cpu-offload-gb` through a UVA (Unified Virtual Addressing) backend with zero-copy access to host-resident data. Explicit asynchronous layer prefetching is another weight-offloading backend. Consequently, “bring in the weights” does not always mean copying an entire layer into a temporary VRAM buffer. Either way, accessing host data consumes interconnect bandwidth.

## 3. KV cache offloading: keeping computed work for reuse

Now suppose the model weights already fit. As more requests arrive or their contexts become longer, the **KV cache** becomes the capacity problem.

For ordinary attention:

```math
\operatorname{Attention}(Q,K,V)=\operatorname{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V.
```

Here, \(Q\) contains queries, \(K\) contains keys, \(V\) contains values, and \(d_k\) is the key dimension. During autoregressive decoding, the new token's query needs keys and values for previous tokens. Keeping those K and V tensors avoids recomputing the entire preceding context at every step.

Weights stay broadly fixed while retained KV state grows. More users therefore consume more memory even when they all use the same model.

<div class="offload-viz" data-offload="users"><p>Illustrative 24 GB GPU: 14 GB of weights plus 2 GB of KV state per request. One, three, and five requests consume 16, 20, and 24 GB respectively, before any other allocations.</p></div>

### A 20,000-token document

1. **Prefill:** a request containing a 20,000-token document arrives. The GPU processes the prompt and computes its KV state.
2. **Store:** completed cache blocks can be copied into CPU RAM. The GPU and CPU can both retain a copy.
3. **Reuse:** a later request shares the same token prefix. If its blocks are no longer on the GPU but remain in CPU memory, the connector loads them back rather than recomputing that matched prefix.

The document's token count does not by itself imply a particular number of GB: KV size also depends on the model architecture, KV precision, and parallelism. The memory examples below use explicitly assumed sizes instead.

vLLM's native **OffloadingConnector** supports asynchronous storage and loading, allowing transfers to overlap model work. It is useful to think of its CPU tier as a larger backing cache for GPU KV blocks.

This is **not** a scheme that automatically streams the entire CPU cache through the GPU on every decoding step. Loaded active KV blocks are used on the GPU. Adding 32 GiB of host cache does not simply add 32 GiB to the space available for one active attention computation or guarantee a longer supported context.

Prefix reuse is not its only use. Offloading can also reduce recomputation when a request is **preempted** due to GPU memory pressure and later resumed, provided the relevant blocks were retained and the installed version supports that path. Even requests with no shared prefix can benefit in that situation.

## 4. Why not keep everything in CPU RAM?

**Capacity and bandwidth are different resources.** CPU RAM may hold more data, but accessing it from a discrete GPU normally crosses a much slower interconnect than reading local GPU memory.

For an illustrative comparison, use **3,350 GB/s** for H100 SXM local-memory bandwidth and rounded one-direction PCIe x16 bandwidths of **16, 32, and 64 GB/s** for generations 3, 4, and 5. These are reference bandwidth assumptions, not a benchmark of a particular installed system.

```math
t_{\mathrm{transfer}}=\frac{\text{bytes transferred}}{\text{bytes per second}}.
```

Reading **10 GB** at 3,350 GB/s takes approximately **2.99 ms** in this idealized calculation. Transferring 10 GB at 32 GB/s takes **312.5 ms**, roughly **105 times longer**.

<div class="offload-viz" data-offload="transfer"><p>At the assumed bandwidths, 10 GB / 3,350 GB/s = 2.99 ms, while 10 GB / 32 GB/s = 312.5 ms.</p></div>

These estimates exclude protocol overhead, effective-bandwidth losses, computation, contention, batching, and overlap. They are **not predicted token latency**. A zero-copy access pattern also need not achieve the same throughput as a large contiguous DMA copy.

Weight offloading can make an otherwise impossible model fit, but repeatedly accessing its offloaded weights can reduce inference speed substantially. KV offloading can instead save time when **loading retained KV blocks costs less than recomputing their prefix**. Asynchronous execution can hide part of a transfer; it cannot make its bandwidth demand disappear.

## 5. The vLLM options

### Model weights

```bash
vllm serve MODEL \
    --cpu-offload-gb 10
```

Despite the option's `gb` spelling, the documented unit is **GiB**, and its scope is **per GPU**. The value above permits up to 10 GiB of weight offloading per GPU. It is not the same as the 10 decimal GB used in the earlier round-number illustration.

### KV cache

```bash
vllm serve MODEL \
    --enable-prefix-caching \
    --kv-offloading-size 32 \
    --kv-offloading-backend native
```

This configures a **32 GiB KV offloading buffer**. The documented backend choices include `native` and `lmcache`. When tensor parallelism is greater than one, the documented size is the **total across TP ranks**, not 32 GiB for each rank. This scope differs from `--cpu-offload-gb`.

The two features can be combined when the installed version, model, hardware, and backend support them. Check `vllm --version` and `vllm serve --help` before applying examples; connector configuration and support have changed across releases. A configured host buffer is not the total process RAM requirement, and other allocations still need headroom.

## 6. The core distinction

| Question | Model weight offloading | Native KV cache offloading |
| --- | --- | --- |
| What is stored? | Model parameters | Previously computed keys and values |
| Primary purpose | Fit weights while freeing GPU residency | Retain more computed state for reuse or resumption |
| When is host data accessed? | During forward passes that use those weights | When saving blocks or restoring retained blocks |
| Decode performance | Can suffer from repeated host-weight access | Depends on cache hits, preemption, transfer cost, and contention |
| Prefill performance | Can slow down because weights must be accessed | Matched cached prefixes can avoid recomputation |
| Numerical effect | Storage relocation is not itself quantization | Storage relocation is not itself quantization |
| Capacity option | `--cpu-offload-gb` | `--kv-offloading-size` |

Moving data without changing its representation is intended to preserve the computation. That does not promise bit-identical generated text across different execution settings, kernels, or sampling runs.

## 7. When is it useful in a serving system?

Consider a single GPU serving multiple users. A long prefill can compete with ongoing decoding for compute resources, increasing inter-token latency.

If weights already fit comfortably, adding weight offloading is usually not the first remedy: it introduces extra host-memory traffic without directly solving prefill–decode interference.

KV offloading is worth testing when long system prompts or common document prefixes recur. For example, a root-cause-analysis assistant may repeatedly use the same instructions and analysis context. A higher effective cache hit rate can avoid duplicate prefill work, indirectly reducing competition with decoding.

If most inputs are unique and requests are not preempted, reuse benefits may be small. If memory pressure causes preemptions, retained per-request state can still help. Offloading itself does not isolate prefill and decoding compute. Compare cache hit rate, TTFT, inter-token latency, throughput, preemption frequency, and CPU–GPU transfer traffic under a representative workload.

## 8. What does a 32 GiB CPU cache actually do?

Does `--kv-offloading-size 32` mean keeping a reusable pool of KV state in CPU RAM and replacing its contents over time? **Yes, with an important correction:** it is not necessarily a move that happens only when the GPU deletes a block. Copies can already exist in both tiers.

### Follow A, B, and A again

Assume **10 GB of GPU KV capacity**, **32 GiB of CPU KV capacity**, and example caches **A = 6 GB** and **B = 8 GB**. The GPU row below represents only its KV allocation, not its entire VRAM; weights and other allocations are excluded.

**Every row uses the same byte scale.** One decimal GB is \(10^9\) bytes; one GiB is \(2^{30}\) bytes. Thus 32 GiB is **34.359738368 GB**, not 32 GB. The CPU capacity bar is approximately **3.436 times** the GPU capacity bar. A 6 GB block has the same physical length in either row.

<div class="offload-viz" data-offload="timeline"><p>Step 1: GPU A = 6 GB; CPU A = 6 GB. Step 2: GPU B = 8 GB; CPU A + B = 14 GB. Step 3: GPU A = 6 GB restored from CPU; CPU A + B = 14 GB. GPU KV capacity is 10 GB; CPU KV capacity is 32 GiB = 34.359738368 GB.</p></div>

1. **A is processed.** GPU prefill produces A's 6 GB of KV state. Completed blocks are copied to CPU memory. After storage completes, both tiers contain A. Copying does not immediately free the GPU copy.
2. **B is processed.** A has finished and its GPU blocks are reclaimable. In this simplified snapshot they have been evicted to make room for B's 8 GB. CPU memory retains A and, after storage completes, B: **14 GB in total**. A finished request's GPU cache does not necessarily disappear immediately; reclamation depends on pressure and policy.
3. **A's prefix returns.** Assume B has finished, its GPU blocks can be reclaimed, and A is still in CPU memory. A's 6 GB is restored to the GPU. The matched prefix avoids most of its prefill recomputation; any uncached suffix and boundary work still need computation. The CPU can retain both A and B.

The animation shows completed transfers and simplified whole-request groups. Actual vLLM caching works with blocks or configured chunks, not a separate indivisible cache object per user. The conceptual order does not imply every request is fully copied before any other work can run. A cache hit depends on matching token prefixes and the relevant cache identity, **not the identity of the user**.

### What happens when CPU memory fills up?

The cache evicts eligible entries to make room for new ones. The documented default primary-tier eviction policy is **LRU, least recently used**; the current guide also documents alternatives such as ARC. “Evict the oldest user” is therefore the wrong mental model: policy operates on cache units, with in-use entries protected as required by the implementation.

In a simplified 34.36 GB pool, retaining A (6 GB), B (8 GB), C (10 GB), and D (10 GB) uses 34 GB. Adding another 8 GB cannot fit without evicting at least about 7.64 GB. A real block-level policy can evict eligible cache units across those groups rather than deleting exactly one whole user's state.

### The lookup path

- **GPU hit:** use the existing GPU blocks.
- **GPU miss, CPU hit:** restore the matching retained blocks, provided GPU space can be allocated.
- **Miss in both tiers:** compute the missing KV state with prefill.

| Common interpretation | Correct? |
| --- | --- |
| KV state still exists on the GPU | Yes, for active GPU computation |
| The same KV data can exist in both tiers | Yes |
| The CPU buffer replaces old entries as needed | Yes, according to its eviction policy |
| A 32 GiB host buffer automatically reduces VRAM usage by 32 GiB | No |
| A hit can avoid recomputing the matched prefix | Yes, not necessarily the entire new request |
| Every decode step fetches the entire CPU cache | No |

Because CPU storage can duplicate GPU-resident blocks, a host cache larger than the aggregate GPU KV cache can retain more history beyond those duplicates. This is a useful sizing consideration, not a universal guarantee of improvement or a hard validity rule. Real benefit depends on the working set, eviction behavior, cache layout, and transfer cost.

The simplest summary is: **weight offloading borrows RAM to fit model parameters; KV offloading borrows RAM to retain computed state. Both exchange scarce GPU residency for host-memory traffic, but only a useful reuse pattern makes that exchange profitable.**

## Sources

Documentation checked November 30, 2026. Stable and latest documentation can evolve; verify the installed release before deploying a configuration.

- [vLLM model weight offloading configuration](https://docs.vllm.ai/en/stable/api/vllm/config/offload/): GiB-per-GPU scope, UVA access, and prefetch backend.
- [vLLM cache configuration](https://docs.vllm.ai/en/latest/api/vllm/config/cache/): KV buffer units, TP scope, and backend options.
- [vLLM KV Offloading Usage Guide, v0.34.0](https://docs.vllm.ai/en/v0.34.0/features/kv_offloading_usage/): host storage, block/chunk configuration, and eviction policies.
- [Inside vLLM's New KV Offloading Connector](https://vllm.ai/blog/2026-01-08-kv-offloading-connector): asynchronous transfers, prefix reuse, preemptions, and implementation trade-offs.
