---
title: "Linear Attention: Turning O(L²) into O(L)"
date: "2026-11-30"
category: "Language Models"
description: "Why attention is quadratic, how associativity removes the L × L matrix, why softmax gets in the way, and what the original paper actually measured."
draft: false
---

<link rel="stylesheet" href="/assets/linear-attention.css">
<script type="module" src="/assets/linear-attention.js"></script>

Lightweight "Flash" LLMs are everywhere now, and many of them share one ingredient: **Linear Attention**.

Open the paper, though, and you are greeted by kernel feature maps and a mysterious \(\phi\). It looks far harder than it is. Strip away the notation and Linear Attention is one idea: **change the order of a matrix multiplication**. Everything else follows from making that reordering legal.

This post follows the explanation in Imcommit's two videos ([part 1](https://youtu.be/znXc4YQ7g5U), [part 2](https://youtu.be/JQqXaCjW6Rw)) and fills in the equations and experiments from the original paper, [Katharopoulos et al., *Transformers are RNNs* (ICML 2020)](https://proceedings.mlr.press/v119/katharopoulos20a).

## 1. What exactly is "linear"?

The *linear* in Linear Attention refers to **computational complexity with respect to sequence length**.

Standard attention grows with the *square* of the context length \(L\). For LLMs this is the painful part: context windows keep getting longer. Linear Attention brings that cost down from quadratic to linear.

So where does the square come from? Take one attention head. Every token produces a query, a key, and a value vector of dimension \(D\). Stack them as rows and you get

```math
Q,\;K,\;V\in\mathbb{R}^{L\times D}.
```

<div class="la-viz" data-la="shape"></div>

Attention is

```math
\operatorname{Attention}(Q,K,V)=\operatorname{softmax}\!\left(\frac{QK^\top}{\sqrt D}\right)V.
```

The weights come from \(QK^\top\). Multiplying an \(L\times D\) matrix by a \(D\times L\) matrix makes the inner dimension \(D\) disappear and leaves

```math
\underbrace{Q}_{L\times D}\;\underbrace{K^\top}_{D\times L}=\underbrace{QK^\top}_{L\times L}.
```

Every query is compared with every key: one score per token pair, \(L^2\) scores in total. Then exp is applied to each of them. **This \(L\times L\) matrix is the \(O(L^2)\) bottleneck.** Linear Attention wants to get rid of it.

<div class="la-viz" data-la="grid"></div>

## 2. The core trick: associativity

Look only at the shapes:

```math
\underbrace{Q}_{L\times D}\;\underbrace{K^\top}_{D\times L}\;\underbrace{V}_{L\times D}.
```

Matrix multiplication is associative, so we may multiply the *right* pair first:

```math
(QK^\top)V = Q(K^\top V).
```

Now the intermediate result is different:

```math
\underbrace{K^\top}_{D\times L}\underbrace{V}_{L\times D}=\underbrace{K^\top V}_{D\times D},
\qquad
\underbrace{Q}_{L\times D}\underbrace{(K^\top V)}_{D\times D}=\underbrace{\text{output}}_{L\times D}.
```

The output is still \(L\times D\), but the intermediate is \(D\times D\) instead of \(L\times L\). \(L\) is never squared; it stays linear. The cost goes from \(O(L^2D)\) to \(O(LD^2)\).

<div class="la-viz" data-la="order"></div>

Squaring \(D\) instead might look worrying, but it is a much better deal. A model's full hidden size is usually under ten thousand, and multi-head attention splits it further, so a head's \(D\) is typically 64 or 128. \(L\), on the other hand, is the context length, and modern models support up to a million tokens. Since \(L\gg D\), trading \(L\times L\) for \(D\times D\) is a huge win.

## 3. The catch: exp inside softmax

There is a problem. Real attention is not \((QK^\top)V\). The scores pass through softmax, which means **exp wraps around \(QK^\top\)**:

```math
\exp\!\left(QK^\top\right)V.
```

With plain matrix products we could reorder freely. Once exp encloses the product of \(Q\) and \(K\), associativity no longer applies: there is no way to pull \(K\) out and pair it with \(V\) first.

To use associativity, \(\exp(q^\top k)\) would have to split into a function of \(q\) times a function of \(k\):

```math
\exp(q^\top k)\overset{?}{=}f(q)^\top g(k).
```

The paper explains, in kernel language, that this is not feasible: the exact feature map for the exponential kernel is infinite-dimensional (Section 3.2.1). In plain words, **exp cannot be separated**, so it has to go.

Before removing it, ask why it was there in the first place. If we know what exp does for us, we can replace it with something else that does the same job.

## 4. Why exp? To make weights positive

Attention weights express **relevance**. exp turns any real number into a positive one, so every weight is positive. That removes an awkward question: what would a *negative* relevance even mean?

<div class="la-viz" data-la="expsign"></div>

Softmax then divides by the sum, so each query's weights add up to 1:

```math
a_{ij}=\frac{\exp(q_i^\top k_j)}{\sum_{m}\exp(q_i^\top k_m)}.
```

(The \(\sqrt D\) scaling is omitted from here on for readability.)

So the requirement is simply: **relevance must be non-negative.** If we can achieve that without wrapping the dot product in exp, associativity becomes available again.

## 5. Linear Attention: apply the function first, then take the dot product

The paper writes attention with a general similarity function:

```math
y_i=\frac{\sum_{j=1}^{L}\operatorname{sim}(q_i,k_j)\,v_j}{\sum_{j=1}^{L}\operatorname{sim}(q_i,k_j)}.
```

Softmax attention is the special case \(\operatorname{sim}(q,k)=\exp(q^\top k)\). Linear Attention chooses instead

```math
\operatorname{sim}(q,k)=\phi(q)^\top\phi(k).
```

That is the whole content of the intimidating notation. \(\phi\) is just a function (not the empty set). **Apply the function to \(q\) and \(k\) separately first, and only then take the dot product.** Because the function is applied before the dot product, nothing wraps around the product anymore, and associativity works:

```math
\big(\phi(Q)\,\phi(K)^\top\big)V=\phi(Q)\,\big(\phi(K)^\top V\big).
```

Compare the two orders:

- **Usual order:** apply \(\phi\) to \(Q\) and \(K\), take \(\phi(Q)\phi(K)^\top\) (an \(L\times L\) matrix), normalize, multiply by \(V\).
- **Reordered:** apply \(\phi\) to \(Q\) and \(K\), compute \(\phi(K)^\top V\) first (a \(D\times D\) matrix), then multiply by \(\phi(Q)\).

The second order produces the same attention output without ever building the \(L\times L\) matrix.

<div class="la-viz" data-la="pipeline"></div>

### The condition on \(\phi\)

One constraint remains, and it comes straight from the previous section: **the dot product of the function outputs must be non-negative.** The paper states this as the only requirement on \(\operatorname{sim}\).

The simplest way to guarantee it is to make every output coordinate of \(\phi\) positive. Then the dot product of two such vectors is a sum of positive terms. The paper uses

```math
\phi(x)=\operatorname{elu}(x)+1
=\begin{cases}x+1,&x>0,\\ e^{x},&x\le 0.\end{cases}
```

ELU looks like ReLU, but on the negative side it flattens out just above \(-1\) instead of at 0. Adding 1 shifts the whole curve above zero. The paper prefers ELU to ReLU because ReLU's gradient is zero for all negative inputs.

<div class="la-viz" data-la="phi"></div>

So instead of *dot product, then exp* to make relevance positive, Linear Attention picks *a function whose dot product is guaranteed to be positive*.

This leaves two natural questions:

1. Softmax also **normalizes** the weights so they sum to 1. If we compute \(\phi(K)^\top V\) first, how do we normalize? Each query needs the sum over all keys, which seems to bring \(L^2\) back.
2. If Linear Attention is this efficient, **why not replace every attention layer** with it?

## 6. Why not replace all attention? Because exp was doing more

Associativity is an exact identity, so it is tempting to think nothing is lost. But the reordering is not where things change. **Swapping exp for \(\phi\) changes how weights are computed**, and that does cost quality.

Standard attention first measures relevance with a dot product, *then amplifies it with exp*. Exponentiation turns differences in scores into ratios of weights:

```math
\frac{a_{a}}{a_{b}}=\frac{e^{s_a}}{e^{s_b}}=e^{\,s_a-s_b}.
```

A score gap of 3 means a weight ratio of about 20. Strongly related query-key pairs receive most of the attention, and weakly related ones are pushed toward zero, effectively ignored. That sharp focus is exp's hidden strength.

<div class="la-viz" data-la="weights"></div>

Linear Attention's \(\phi(q)^\top\phi(k)\) has no exp applied to the score, so strongly related pairs are not amplified in the same way.

Could we simply use exp as \(\phi\)? That is awkward too. Exponentiating \(q\) and \(k\) *before* they are compared amplifies the raw ingredients of relevance, not relevance itself. Two vectors that have little to do with each other can still yield a large dot product after both are blown up. In general,

```math
\exp(q^\top k)\neq\exp(q)^\top\exp(k).
```

<div class="la-viz" data-la="amplify"></div>

This is why Linear Attention tends to perform somewhat worse than standard attention. Section 9 shows how large the gap was in the paper's own experiments.

## 7. Normalization in linear time: sum first

Back to the first question. The denominator for query \(i\) is

```math
\sum_{j=1}^{L}\phi(q_i)^\top\phi(k_j).
```

Computed naively, every query visits every key again: \(O(L^2)\).

The fix is a small trick: **add up the keys ahead of time.** In standard attention this is impossible, because exp is still waiting to be applied after each dot product. In Linear Attention, it does not matter whether we take the dot products and then sum, or sum and then take one dot product. The distributive law gives

```math
\sum_{j=1}^{L}\phi(q_i)^\top\phi(k_j)=\phi(q_i)^\top\underbrace{\sum_{j=1}^{L}\phi(k_j)}_{z}.
```

Sum the transformed keys once into a single \(D\)-dimensional vector \(z\). Every query's denominator is then one dot product with \(z\). The quadratic denominator becomes \(O(LD)\).

<div class="la-viz" data-la="denominator"></div>

Putting numerator and denominator together gives the paper's Equation (5):

```math
y_i^\top=\frac{\phi(q_i)^\top S}{\phi(q_i)^\top z},
\qquad
S=\sum_{j=1}^{L}\phi(k_j)\,v_j^\top,\quad z=\sum_{j=1}^{L}\phi(k_j).
```

\(S\) is the \(D\times D\) key-value summary from Section 2, and \(z\) is its normalization counterpart. Both are computed once and reused by every query.

## 8. From the paper: attention becomes an RNN

The sums above run over the whole sequence. A language model, however, must not look at future tokens. The paper handles this by summing only up to the current position, which turns the computation into a recurrence:

```math
S_i=S_{i-1}+\phi(k_i)\,v_i^\top,\qquad
z_i=z_{i-1}+\phi(k_i),\qquad
y_i^\top=\frac{\phi(q_i)^\top S_i}{\phi(q_i)^\top z_i}.
```

Each new token updates a fixed-size state \((S_i,z_i)\), and its query reads from that state. This is an RNN, which is where the title *Transformers are RNNs* comes from.

The practical difference shows up in generation. With softmax attention and a KV cache, each new token attends over every cached key and value, so per-token work grows with the context. With Linear Attention, each new token only touches a \(D\times D\) state, no matter how long the context is.

## 9. From the paper: what the experiments showed

The paper evaluates image generation and speech recognition. Lower bits/dim and lower phoneme error rate (PER) are better.

| Task | Method | Quality | Speed |
|---|---|---:|---:|
| MNIST generation | Softmax | 0.621 bits/dim | 0.45 images/s |
| MNIST generation | Linear | 0.644 bits/dim | 142.8 images/s (317×) |
| CIFAR-10 generation | Softmax | 3.47 bits/dim | 0.004 images/s |
| CIFAR-10 generation | Linear | 3.40 bits/dim | 17.85 images/s (4,462×) |
| WSJ speech recognition | Softmax | 5.12 PER | 2,711 s/epoch |
| WSJ speech recognition | Linear | 8.08 PER | 824 s/epoch |

Sources: main paper, Tables 1 to 3.

The pattern matches Section 6:

- **MNIST:** nearly the same quality, slightly worse, with far higher throughput.
- **CIFAR-10:** all models were trained for the same **7 days**. Linear Attention completed about three times as many epochs in that time and ended up with better bits/dim. This shows what speed buys under a fixed budget; it is not an equal-epoch comparison.
- **Speech:** about 3.3× faster per epoch, but clearly worse accuracy than softmax.

The headline 4,462× needs context. It is measured against softmax *without* a KV cache. The supplement adds a softmax baseline that caches keys and values; against it, Linear Attention is about 56× faster on CIFAR-10 (17.85 versus 0.32 images/s). Generating one image at batch size 1 on a GPU, the gap shrinks to about 1.15× (61.3 s versus 70.4 s). Still a win, but the size of the win depends on the baseline and on how the GPU is used.

## 10. Summary

Linear Attention in one chain of reasoning:

1. Attention is quadratic because \(QK^\top\) is an \(L\times L\) matrix.
2. Associativity lets us compute \(K^\top V\) first, which is only \(D\times D\).
3. exp wraps \(QK^\top\) and blocks that reordering.
4. exp was there to keep relevance positive, so replace it with a positive feature function \(\phi\), applied *before* the dot product.
5. The normalizer is handled by summing the keys first.
6. The cost is quality: without exp, strongly related pairs are not amplified, so Linear Attention usually performs somewhat worse than softmax attention.

That trade-off explains why modern LLMs do not swap every attention layer for Linear Attention. Instead, each model uses its own tricks to keep the speed and recover the lost quality, which is a topic for the next post.

## References

- Imcommit, [가벼운 LLM 구조의 핵심](https://youtu.be/znXc4YQ7g5U) (Linear Attention, part 1).
- Imcommit, [Linear attention으로 꺼드럭 준비](https://youtu.be/JQqXaCjW6Rw) (Linear Attention, part 2).
- A. Katharopoulos, A. Vyas, N. Pappas, F. Fleuret. [Transformers are RNNs: Fast Autoregressive Transformers with Linear Attention](https://proceedings.mlr.press/v119/katharopoulos20a). ICML 2020. [PDF](https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf), [supplement](https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a-supp.pdf).
