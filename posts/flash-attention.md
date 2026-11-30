---
title: "FlashAttention: Why Moving Less Data Can Beat Doing Less Math"
date: "2026-11-26"
category: "Language Models"
description: "Original paper figures and playable GPU-memory animations explain the bottleneck, tiling, online softmax, and recomputation."
draft: false
---

Linformer compresses the sequence dimension with low-rank projections. Longformer uses local windows and selected global connections. Both pursue a natural idea: **make attention cheaper by computing less of it**.

But fewer operations do not guarantee a faster GPU program. Memory transfers and hardware utilization also matter. These methods are not failures; approximate methods can win at longer sequence lengths. FlashAttention asks a different question:

> Can the same dense attention run faster by moving less data, even if training requires more arithmetic?

Start with the paper's measured runtime. Then play the memory-flow animations: **what crosses the HBM boundary, and what stays on chip?**

<figure class="fa-paper">
<h3 class="fa-paper-title">The expensive part is not just matrix multiplication</h3>
<a class="fa-paper-image" href="https://arxiv.org/pdf/2205.14135v2#page=2" target="_blank" rel="noopener"><img src="/assets/papers/flashattention/figure1-runtime.png" width="970" height="1020" alt="Original Figure 1 runtime breakdown: PyTorch spends much of its GPT-2 attention time on masking, softmax and dropout between two matrix multiplications; FlashAttention uses a much shorter fused kernel." loading="eager"></a>
<div class="fa-paper-reading"><p><b>Read the tall bar</b>Mask, softmax and dropout occupy much of the time, although they do less arithmetic than the matrix multiplications.</p><p><b>Ask what each stage moves</b>Separate stages read and write large arrays. Low arithmetic per transferred byte makes memory traffic expensive.</p></div>
<figcaption><strong>Original Figure 1, right panel.</strong> Dao et al., FlashAttention (2022), PDF p. 2. Cropped from the source, not redrawn. The paper reports 7.6× attention speedup here, not 7.6× whole-model training speedup. Stage duration includes computation and memory effects; it is not a direct measurement of idle time. <a href="https://arxiv.org/pdf/2205.14135v2#page=2">Read the original figure and caption.</a></figcaption>
</figure>

## 1. GPU Memory Hierarchy

**Memory stores numbers. Compute units perform arithmetic.** A large store holds all the materials; a small nearby working area makes repeated use cheaper.

On a CPU, RAM holds working data and a cache keeps nearby copies. On a GPU, HBM is large DRAM-based device memory. SRAM is the technology behind small on-chip stores, including shared memory and caches.

<div class="explainer" data-explainer="fa-hardware"></div>

**SRAM does not mean cache.** A cache is mostly managed automatically; shared memory is explicitly managed by the kernel. Registers hold live operands and accumulators. Local storage belongs to individual SMs, not one enormous shared workbench. The diagram omits cache layers.

Capacity is how much fits. Bandwidth is bytes moved per second. A memory-bound stage does little arithmetic for each byte it must move: faster arithmetic cannot remove that transfer cost. The animation illustrates this dependency, not measured GPU utilization or exact timing.

## 2. Standard Attention and Memory Traffic

For one head, the familiar computation is:

```math
S=\frac{QK^\top}{\sqrt d},\qquad P=\operatorname{softmax}(S),\qquad O=PV.
```

S and P are \(N\times N\); O is \(N\times d\). A separated implementation writes S to HBM, reads it for softmax, writes P, then reads P for the multiplication by V.

<div class="explainer" data-explainer="fa-traffic"></div>

A single FP16 score matrix at \(N=4096\) occupies **32 MiB per head and batch element**. Repeatedly moving that intermediate can cost more than its arithmetic. Modern attention APIs may already select a fused implementation; this diagram compares against the separated baseline.

## 3. Tiling

Bring in Q/K/V blocks that fit locally. Compute a small score tile, consume it into the output summary, then discard it. Reuse the freed space for the next tile.

<figure class="fa-paper">
<h3 class="fa-paper-title">The paper's loop, before pressing Play</h3>
<a class="fa-paper-image" href="https://arxiv.org/pdf/2205.14135v2#page=2" target="_blank" rel="noopener"><img src="/assets/papers/flashattention/figure1-tiling.png" width="900" height="880" alt="Original FlashAttention tiling diagram: red outer-loop arrows move through K and V blocks; blue inner-loop arrows visit Q and output blocks; the full score matrix remains unmaterialized." loading="lazy"></a>
<figcaption><strong>Original Figure 1, center panel.</strong> Red: one K/V block remains local while blue visits each Q block. The dotted score matrix is not stored in HBM. Dao et al. (2022), PDF p. 2. <a href="https://arxiv.org/pdf/2205.14135v2#page=2">Source and full caption.</a></figcaption>
<details><summary>View all three original Figure 1 panels</summary><img src="/assets/papers/flashattention/figure1-full.png" width="1720" height="680" alt="Complete original Figure 1 with memory hierarchy, tiled attention diagram, and GPT-2 runtime breakdown." loading="lazy"><p>The memory pyramid shows aggregate GPU SRAM figures, not one SM's capacity. The physical animation labels per-SM resources separately.</p></details>
</figure>

<div class="explainer" data-explainer="fa-original-loop"></div>

The key is not merely slicing a matrix. It is keeping **score calculation, softmax updates, and multiplication by V together**, without writing the full S or P to HBM.

The animation follows the original loop order: **K/V outside, Q inside**. Each visit reads and rewrites that Q block's partial output and row statistics. Watch the output blocks become complete only after all three K/V blocks. The progress fill means processed blocks, not the magnitude of the answer. Larger tiles must still fit local memory and register budgets.

But softmax needs the whole row's denominator. How can one tile be finished before the next arrives?

## 4. Online Softmax

Tiling reads only part of a row at a time, but softmax needs a denominator covering **the whole row**. Online softmax solves this by keeping a small running summary instead of every probability.

### Rescaling and Normalization

Start with exponentiated weights \(\left[1,2,4,8\right]\). Two divisions serve different purposes:

- **Divide by the largest weight:** make the numbers smaller without changing their ratios.
- **Divide by the sum of weights:** turn them into probabilities that add up to one.

Figure 6 keeps this entire path visible. Follow one weight through the highlighted boxes; the maximum-based division does **not** finish softmax.

<div class="explainer" data-explainer="fa-normalize" data-mode="0"></div>

In code, subtract the maximum score **before** exponentiating. This avoids creating huge numbers in the first place:

```math
e^{s_j-m}=\frac{e^{s_j}}{e^m}.
```

### Delayed Normalization

Attention needs the weighted average, not a stored list of probabilities. Because every term shares a denominator, divide only after adding the weighted values:

```math
\frac{1}{3}\times10+\frac{2}{3}\times20
=\frac{1\times10+2\times20}{1+2}
=\frac{50}{3}.
```

Keep just the **numerator \(u\)** (sum of weight times value) and **denominator \(\ell\)** (sum of weights). Shrinking both by the same factor leaves the answer unchanged. For vector values, the numerator is a vector and the denominator is still one number.

### Blockwise Accumulation

The example below processes two blocks: A has original weights \(\left[1,2\right]\) and values \(\left[10,20\right]\); B has weights \(\left[4,8\right]\) and values \(\left[30,40\right]\).

A initially uses a largest-weight divisor of 2. When B raises that divisor to 8, **A's old totals must be multiplied by \(\frac{2}{8}=\frac14\) before B is added**. No old weight array is needed: applying a common multiplier to every term is the same as applying it to their sum.

<div class="explainer" data-explainer="fa-online" data-mode="1"></div>

The diagram keeps A, B, and the running summary connected. Orange marks the active calculation; its result moves into the summary. **Rescale the old totals, add the new block, then divide once at the end.** Do not normalize each block independently: that would erase their relative importance.

“Online” means updating this summary as blocks arrive. Each query row retains its largest score \(m\), weight sum \(\ell\), and weighted-value sum \(u\). The final output is \(O=\frac{u}{\ell}\).

<details>
<summary>Update equations and implementation details</summary>

```math
m'=\max(m,\max s_{\mathrm{new}}),\qquad \alpha=e^{m-m'}.
```

```math
\ell'=\alpha\ell+\sum_{j\in\mathrm{new}}e^{s_j-m'},
\qquad
u'=\alpha u+\sum_{j\in\mathrm{new}}e^{s_j-m'}V_j.
```

If the maximum does not increase, the multiplier is one. Initialize from the first valid block; masked blocks require appropriate handling. These equations omit dropout: with dropout, the denominator uses undropped weights while the numerator applies the mask and its scaling. Implementations may keep an equivalent normalized output accumulator instead of the numerator.

</details>

## 5. Backward Pass

Forward computes the output; backward determines how each input affects the loss. If the output mixes two values with probabilities \(\frac14\) and \(\frac34\), those same probabilities determine how an incoming gradient reaches the values. **Backward therefore needs the mixing weights again.** The full calculation also produces gradients for Q and K.

### Tilewise Probability Recomputation

The comparison is **standard attention versus FlashAttention**, not two FlashAttention settings:

- **Standard attention:** save the full probability matrix P in HBM during forward, then read the required tile during backward.
- **FlashAttention:** do not save full P. Read Q/K and the saved row-normalization information, rebuild a small P tile, use it for gradients, and discard it.

**Both temporarily use a small P tile on chip.** One fetches it from HBM; the other recreates it. Neither keeps the full matrix cached in SRAM between forward and backward.

<div class="explainer" data-explainer="fa-recompute"></div>

Follow the first two entries of a four-key row. The saved normalization information describes **all four keys**, even when only two probabilities are rebuilt. Normalizing just the current tile would give different probabilities. The scalar inputs and incoming gradient are illustrative; displayed decimals are rounded.

### Computation–Memory Trade-off

Recomputing does extra arithmetic, but can avoid an even more expensive write and read of the large probability matrix. Q/K reads and gradient writes still remain; dropout requires consistently regenerated masks. **The gain is less intermediate memory traffic, not zero memory traffic.**

## 6. Performance Analysis

The paper's A100 experiment increases arithmetic but sharply reduces memory traffic. Switch metrics to see why FLOPs alone tell the wrong story.

<div class="explainer" data-explainer="fa-benchmark"></div>

The attention comparison is Figure 2's forward-plus-backward benchmark, not a whole-model benchmark. Table 2's training times use different baselines and report the same perplexity. **Traffic in GB is not peak allocated memory, and these results do not promise a universal tenfold speedup over modern kernels.**

Three boundaries remain:

- **Dense arithmetic is still quadratic.** Less intermediate storage is not linear-time attention.
- **Exact is not bitwise identical.** Floating-point reduction order changes.
- **Hardware and workload matter.** Tile sizes, masks, precision, head dimension, and sequence length affect the result. Approximate methods remain useful.

Tiling keeps intermediates local. Online softmax keeps only the needed summary. Recomputation extends that saving to backward. **The central optimization is the lifetime and location of data, not skipping the dense attention function.**

## References

- [FlashAttention](https://arxiv.org/abs/2205.14135), 2022: Sections 2–3, Figure 2, Table 2, Appendix B.
- [Linformer](https://arxiv.org/abs/2006.04768) and [Longformer](https://arxiv.org/abs/2004.05150), 2020.
- [NVIDIA Ampere Tuning Guide](https://docs.nvidia.com/cuda/ampere-tuning-guide/index.html): memory hierarchy and shared-memory limits.
- [CODER X DOX's FlashAttention discussion](https://www.youtube.com/watch?v=vL0d9in1Y-I): the video motivating this explanation.
