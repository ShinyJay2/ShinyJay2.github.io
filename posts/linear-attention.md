---
title: "Linear Attention: Turning O(L²) into O(L)"
date: "2026-11-30"
category: "Language Models"
description: "Where attention's quadratic cost comes from, how reordering a matrix product removes it, why softmax must be replaced, and how causal Linear Attention becomes an RNN."
draft: false
---

<link rel="stylesheet" href="/assets/linear-attention.css?v=3">
<script type="module" src="/assets/linear-attention.js?v=3"></script>

Self-attention compares every token with every other token. For a context of \(L\) tokens that means \(L^2\) comparisons: doubling the context quadruples the work. As context windows grow toward hundreds of thousands of tokens, this quadratic term dominates the cost of the model.

Linear Attention removes it with a small change: **compute the same product in a different order**. Softmax does not permit the reordering, so the method replaces softmax's exponential with a feature map \(\phi\). Everything else follows from basic matrix algebra.

The article follows that chain: where the quadratic cost comes from, why reordering removes it, why softmax blocks the reordering, what replaces softmax, and what the replacement costs in quality. Two extensions from the original paper follow: causal generation, where Linear Attention turns into a recurrent network, and the paper's experiments.

The explanation sequence and the block-style equation diagrams are adapted from Imcommit's videos ([part 1](https://youtu.be/znXc4YQ7g5U), [part 2](https://youtu.be/JQqXaCjW6Rw)). Equations and results come from [Katharopoulos et al., *Transformers are RNNs* (ICML 2020)](https://proceedings.mlr.press/v119/katharopoulos20a).

## 1. Where the quadratic cost comes from

Consider a single attention head. Each token produces a query, a key, and a value, each a vector of dimension \(D\). Stacking one row per token gives three \(L\times D\) matrices.

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"Q","r":"L","c":"D","k":1},{"t":"K","r":"L","c":"D","k":2},{"t":"V","r":"L","c":"D","k":3}]]'></div>

<div class="la-viz" data-la="shape"></div>

Attention is

```math
\operatorname{Attention}(Q,K,V)=\operatorname{softmax}\!\left(\frac{QK^\top}{\sqrt D}\right)V.
```

The weights come from \(QK^\top\). Multiplying \(Q\) by \(K^\top\) sums away the shared dimension \(D\) and leaves one score for every query-key pair:

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"Q","r":"L","c":"D","k":1},"\\times",{"t":"K^\\top","r":"D","c":"L","k":2},"=",{"t":"QK^\\top","r":"L","c":"L","k":4}]]'></div>

Softmax then exponentiates and normalizes each of these \(L^2\) scores. Time and memory for this matrix both grow as \(O(L^2)\). This is the term Linear Attention removes.

<div class="la-viz" data-la="grid"></div>

## 2. Reordering the product

Set softmax aside for a moment and keep only the matrix products. Matrix multiplication is associative:

```math
(QK^\top)V = Q(K^\top V).
```

Both sides produce the same result, but they pass through different intermediate matrices:

<div class="la-blocks" data-la="blocks" data-spec='[["#Query-key product first"],[{"t":"Q","r":"L","c":"D","k":1},"\\times",{"t":"K^\\top","r":"D","c":"L","k":2},"=",{"t":"QK^\\top","r":"L","c":"L","k":4}],[{"t":"QK^\\top","r":"L","c":"L","k":4},"\\times",{"t":"V","r":"L","c":"D","k":3},"=",{"t":"Y","r":"L","c":"D","k":6}],["#Key-value product first"],[{"t":"K^\\top","r":"D","c":"L","k":2},"\\times",{"t":"V","r":"L","c":"D","k":3},"=",{"t":"K^\\top V","r":"D","c":"D","k":5}],[{"t":"Q","r":"L","c":"D","k":1},"\\times",{"t":"K^\\top V","r":"D","c":"D","k":5},"=",{"t":"Y","r":"L","c":"D","k":6}]]'></div>

Multiplying the query and key first creates an \(L\times L\) intermediate. Multiplying the key and value first creates a \(D\times D\) intermediate, and \(L\) is never squared. The cost changes from \(O(L^2D)\) to \(O(LD^2)\).

<div class="la-viz" data-la="order"></div>

\(D\) is now squared instead, but the trade is favorable. Head dimensions are typically 64 or 128, while context lengths reach hundreds of thousands of tokens and beyond. With \(L\gg D\), a \(D\times D\) intermediate is far smaller than an \(L\times L\) one.

## 3. Why softmax blocks the reordering

Real attention does not multiply \(QK^\top\) by \(V\) directly. Softmax first applies an exponential to every entry of \(QK^\top\) (normalization omitted):

```math
\exp\!\left(QK^\top\right)V.
```

Associativity applies to products of matrices, not to a product enclosed in a nonlinear function. Switch the score grid in Section 1 to the exponentiated view: every cell holds \(\exp(q_i^\top k_j)\), with the query and the key locked together inside the exponential. \(K\) cannot be detached from \(Q\) and paired with \(V\) first.

Reordering would require the exponential to split into separate functions of the query and the key:

```math
\exp(q^\top k)\overset{?}{=}f(q)^\top g(k).
```

For the exponential, an exact split of this kind requires an infinite-dimensional feature map (paper, Section 3.2.1), so it cannot be computed this way. The exponential has to be replaced. Choosing a replacement starts with what the exponential contributes.

## 4. What the exponential contributes

Attention weights measure relevance. The exponential maps every real score to a positive number, so no key ever receives a negative weight. A negative relevance would have no sensible interpretation.

<div class="la-viz" data-la="expsign"></div>

Softmax then divides by the row sum so that each query's weights add up to one:

```math
a_{ij}=\frac{\exp(q_i^\top k_j)}{\sum_{m}\exp(q_i^\top k_m)}.
```

The \(1/\sqrt D\) scaling is omitted from here on.

The essential requirement is therefore **non-negative similarity**. A similarity that satisfies it and also splits into a query part and a key part makes the reordering legal.

## 5. Linear Attention: transform first, then compare

Attention can be written with a general similarity function:

```math
y_i=\frac{\sum_{j=1}^{L}\operatorname{sim}(q_i,k_j)\,v_j}{\sum_{j=1}^{L}\operatorname{sim}(q_i,k_j)}.
```

Softmax attention uses

```math
\operatorname{sim}(q,k)=\exp(q^\top k).
```

Linear Attention uses

```math
\operatorname{sim}(q,k)=\phi(q)^\top\phi(k),
```

where \(\phi\) is a function applied to each vector separately. Because \(\phi\) acts on the query and the key individually, nothing encloses their product, and associativity applies again:

```math
\big(\phi(Q)\,\phi(K)^\top\big)V=\phi(Q)\,\big(\phi(K)^\top V\big).
```

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"\\phi(K)^\\top","r":"D","c":"L","k":2},"\\times",{"t":"V","r":"L","c":"D","k":3},"=",{"t":"S","r":"D","c":"D","k":5}],[{"t":"\\phi(Q)","r":"L","c":"D","k":1},"\\times",{"t":"S","r":"D","c":"D","k":5},"=",{"t":"Y","r":"L","c":"D","k":6}]]'></div>

The \(D\times D\) matrix \(S=\phi(K)^\top V\) summarizes all keys and values. Every query reads from it, and no \(L\times L\) matrix is ever formed.

<div class="la-viz" data-la="pipeline"></div>

### Choosing \(\phi\)

The paper places a single requirement on the similarity: it must be non-negative. Making every output coordinate of \(\phi\) positive guarantees this, because the dot product of two positive vectors is a sum of positive terms. The paper uses

```math
\phi(x)=\operatorname{elu}(x)+1
=\begin{cases}x+1,&x>0,\\ e^{x},&x\le 0.\end{cases}
```

ELU equals the identity for positive inputs and decays smoothly toward \(-1\) for negative inputs. Adding one moves the whole curve above zero. The paper prefers ELU to ReLU, whose gradient is zero for every negative input.

<div class="la-viz" data-la="phi"></div>

Two questions remain. Softmax also normalizes the weights: with \(\phi(K)^\top V\) computed first, how is each query's denominator obtained without returning to \(L^2\) work? And if this formulation is cheaper, why is softmax attention still in use? Section 6 answers the second question, and Section 7 the first.

## 6. The cost: weaker focus

The reordering itself is exact. The loss comes from the step before it: replacing the exponential with \(\phi\) changes how weight is distributed across keys.

In softmax attention, the exponential is applied after the dot product, so differences in score become ratios of weight:

```math
\frac{a_{a}}{a_{b}}=\frac{e^{s_a}}{e^{s_b}}=e^{\,s_a-s_b}.
```

A score gap of 3 already gives a weight ratio of about 20. Strongly matching keys absorb most of the weight, and weak matches are effectively ignored.

<div class="la-viz" data-la="weights"></div>

\(\phi(q)^\top\phi(k)\) applies no comparable amplification to the score.

Using the exponential as \(\phi\) does not restore it. Exponentiating the query and the key separately, before comparison, amplifies their coordinates rather than their agreement:

```math
\exp(q^\top k)\neq\exp(q)^\top\exp(k).
```

<div class="la-viz" data-la="amplify"></div>

In the example, a key pointing opposite to the query still receives a substantial score once both vectors are exponentiated first. This loss of focus is the main reason Linear Attention generally trails softmax attention in quality. Section 9 shows the size of the gap in the original experiments.

## 7. Computing it fast: pre-summing keys and values

The goal has not changed. For each query, the output is a weighted average of the values, weighted by how well the query matches each key:

```math
y=\frac{\text{score}_1\,v_1+\text{score}_2\,v_2+\cdots+\text{score}_L\,v_L}{\text{score}_1+\text{score}_2+\cdots+\text{score}_L},
\qquad
\text{score}_j=\phi(q)\cdot\phi(k_j).
```

This section is about computing that same number with less work. The running example uses three tokens and \(D=2\). All vectors are shown after \(\phi\) has been applied.

| Token \(j\) | \(\phi(k_j)\) | \(v_j\) |
|---|---|---|
| 1 | \([1,2]\) | \([1,0]\) |
| 2 | \([2,1]\) | \([0,1]\) |
| 3 | \([1,1]\) | \([2,2]\) |

### The direct way

Take the query \(\phi(q)=[1,2]\). Compute each token's score, scale its value, and add:

| Token \(j\) | \(\text{score}_j=\phi(q)\cdot\phi(k_j)\) | \(\text{score}_j\,v_j\) |
|---|---|---|
| 1 | \(1\cdot1+2\cdot2=5\) | \(5\,[1,0]=[5,0]\) |
| 2 | \(1\cdot2+2\cdot1=4\) | \(4\,[0,1]=[0,4]\) |
| 3 | \(1\cdot1+2\cdot1=3\) | \(3\,[2,2]=[6,6]\) |
| Sum | \(12\) | \([11,10]\) |

The output is \([11,10]/12\).

The problem appears when the next query arrives: every score changes, so the whole table must be rebuilt. With 1,000 queries and 1,000 tokens, that is a million score computations.

### What changes and what does not

In the table, only the query changes from one computation to the next. The keys \(\phi(k_j)\) and values \(v_j\) are the same for every query. The idea is therefore to **combine the parts that never change ahead of time, and use the query only once, to read the combined result**.

### The denominator: sum the keys

The denominator is a sum of scores, and every term contains the same \(\phi(q)\):

```math
\phi(q)\cdot\phi(k_1)+\phi(q)\cdot\phi(k_2)+\phi(q)\cdot\phi(k_3).
```

A common factor can be pulled out, just as \(2\times3+2\times5=2\times(3+5)\):

```math
=\phi(q)\cdot\big(\phi(k_1)+\phi(k_2)+\phi(k_3)\big)=\phi(q)\cdot z.
```

\(z\) is simply the keys added together:

```math
z=[1,2]+[2,1]+[1,1]=[4,4],\qquad \phi(q)\cdot z=[1,2]\cdot[4,4]=12.
```

This is the same 12 as the sum of the three separate scores. Whatever query arrives, its denominator is now a single dot product with \(z\). Summing the keys takes \(O(LD)\) work once, and each query's dot product takes \(O(D)\), so all \(L\) denominators together cost \(O(LD)\) instead of \(O(L^2D)\).

Softmax cannot do this. Its score \(e^{q\cdot k}\) cannot be split into the query times something that depends only on the key, so the query cannot be pulled out of the sum, and no pre-summed \(z\) exists. Every query must be compared with every key again.

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"\\phi(q_i)^\\top","r":"1","c":"D","k":1},"\\times",{"t":"z","r":"D","c":"1","k":2},"=",{"t":"d_i","r":"1","c":"1","k":6}]]'></div>

<div class="la-viz" data-la="denominator"></div>

### The numerator: pack each token into a table

The numerator needs more than the scores: each score must multiply its value. Summing only the keys is not enough; the values must be stored as well.

For each token, build a small table, written \(A_j=\phi(k_j)\,v_j^\top\). This is a column vector times a row vector. The entry in row \(r\), column \(c\) is the \(r\)-th key coordinate times the \(c\)-th value coordinate. Row by row, each row is the value scaled by one coordinate of the key:

```math
A_1=\begin{bmatrix}1\\2\end{bmatrix}\begin{bmatrix}1&0\end{bmatrix}
=\begin{bmatrix}1\cdot[1,0]\\2\cdot[1,0]\end{bmatrix}
=\begin{bmatrix}1&0\\2&0\end{bmatrix}.
```

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"\\phi(k_j)","r":"D","c":"1","k":2},"\\times",{"t":"v_j^\\top","r":"1","c":"D","k":3},"=",{"t":"A_j","r":"D","c":"D","k":5}]]'></div>

This table has a useful property: **reading it with any query produces that token's score times its value.** Multiplying the row vector \(\phi(q)\) by the table mixes the rows using the query's coordinates:

```math
[1,2]\,A_1=1\cdot[1,0]+2\cdot[2,0]=[5,0]=5\,v_1.
```

The 5 is exactly \(\phi(q)\cdot\phi(k_1)\). Mixing the rows computes the score and scales the value in one step.

<div class="la-viz" data-la="outer"></div>

The other two tokens give

```math
A_2=\begin{bmatrix}0&2\\0&1\end{bmatrix},\qquad A_3=\begin{bmatrix}2&2\\2&2\end{bmatrix}.
```

As with \(z\), add the tables ahead of time. Matrices are added entry by entry:

```math
S=A_1+A_2+A_3=\begin{bmatrix}3&4\\4&3\end{bmatrix}.
```

Reading \(S\) once with the query gives the full numerator:

```math
[1,2]\,S=1\cdot[3,4]+2\cdot[4,3]=[11,10].
```

This matches the direct table. The reason is the same as for \(z\): the query is a common factor, so reading the sum equals summing the reads, \(\phi(q)S=\phi(q)A_1+\phi(q)A_2+\phi(q)A_3=5v_1+4v_2+3v_3\).

\(S\) is the same \(D\times D\) matrix as \(\phi(K)^\top V\) in Section 5, written one token at a time.

<div class="la-viz" data-la="presum"></div>

### How much work is saved

| | Direct | Pre-summed |
|---|---|---|
| Preparation | None | Add each token once into \(z\) and \(S\) |
| Per query | One score per token | One dot product with \(z\), one read of \(S\) |
| 1,000 queries, 1,000 tokens | 1,000,000 scores | 1,000 additions and 1,000 reads |

The work per query no longer depends on the number of tokens. The total grows linearly with \(L\) instead of quadratically, which is where the name Linear Attention comes from.

Written generally, this is the paper's Equation 5:

```math
y_i^\top=\frac{\phi(q_i)^\top S}{\phi(q_i)^\top z},
\qquad
S=\sum_{j=1}^{L}\phi(k_j)\,v_j^\top,\quad z=\sum_{j=1}^{L}\phi(k_j).
```

## 8. Generating text: Linear Attention as an RNN

Section 7 assumed that every token is available from the start, so \(S\) and \(z\) could be added up in one pass. Text generation is different: tokens appear one at a time. When token \(i\) is being processed, the tokens after it do not exist yet, so the query of token \(i\) may only use tokens \(1,\dots,i\). This restriction is called causal attention.

\(S\) and \(z\) must therefore include only the tokens seen so far. With the same three tokens as in Section 7:

| Step | New token | \(z\) so far | \(S\) so far | Read by |
|---|---|---|---|---|
| 1 | Token 1 | \([1,2]\) | \(A_1=\begin{bmatrix}1&0\\2&0\end{bmatrix}\) | \(\phi(q_1)\) |
| 2 | Token 2 | \([1,2]+[2,1]=[3,3]\) | \(A_1+A_2=\begin{bmatrix}1&2\\2&1\end{bmatrix}\) | \(\phi(q_2)\) |
| 3 | Token 3 | \([3,3]+[1,1]=[4,4]\) | \(A_1+A_2+A_3=\begin{bmatrix}3&4\\4&3\end{bmatrix}\) | \(\phi(q_3)\) |

### Keep the total, add the new token

At step 2, \(S\) is \(A_1+A_2\). At step 1 it was already \(A_1\). Nothing needs to be added up again: take the \(S\) already held and add \(A_2\). Step 3 works the same way, adding \(A_3\) to the \(S\) from step 2. The same holds for \(z\).

```math
S_i=S_{i-1}+\phi(k_i)\,v_i^\top,\qquad z_i=z_{i-1}+\phi(k_i),\qquad S_0=0,\;z_0=0.
```

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"S_i","r":"D","c":"D","k":5},"=",{"t":"S_{i-1}","r":"D","c":"D","k":5},"+",{"t":"\\phi(k_i)","r":"D","c":"1","k":2},"\\times",{"t":"v_i^\\top","r":"1","c":"D","k":3}]]'></div>

A bank balance works the same way: the current balance is the previous balance plus today's transaction, with no need to re-add every past transaction.

At each step, the new query reads the totals exactly as in Section 7:

```math
y_i^\top=\frac{\phi(q_i)^\top S_i}{\phi(q_i)^\top z_i}.
```

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"\\phi(q_i)^\\top","r":"1","c":"D","k":1},"\\times",{"t":"S_i","r":"D","c":"D","k":5},"=",{"t":"\\text{numerator}","r":"1","c":"D","k":6}]]'></div>

Each new token therefore takes three steps:

1. **Write:** add the new token's table \(\phi(k_i)v_i^\top\) to \(S\), and its key \(\phi(k_i)\) to \(z\).
2. **Read:** multiply the totals by the new query, giving \(\phi(q_i)^\top S_i\) and \(\phi(q_i)^\top z_i\).
3. **Normalize:** divide the two to obtain \(y_i\).

Step through the tokens below. The first three tokens are the ones from Section 7, and a fourth is added. The state on the right changes values but never size, and its output matches attention computed directly over all tokens so far.

<div class="la-viz" data-la="rnn"></div>

### Softmax cannot keep a running total

As Section 7 showed, softmax's score \(e^{q\cdot k}\) does not let the query be pulled out of the sum. No running total can be kept. Each new query must be compared with every earlier key, so every past key and value has to be stored. This store is the **KV cache**.

| | Softmax (KV cache) | Linear Attention (running totals) |
|---|---|---|
| Stored | Every past \(k_j\) and \(v_j\) | One \(S\) and one \(z\) |
| After 1,000 tokens | 1,000 key-value pairs | Still one \(D\times D\) matrix and one length-\(D\) vector |
| Work for a new token | Compare with all 1,000 past keys | One addition and one read |

### Why it is called an RNN

A recurrent neural network carries a fixed-size memory and updates it each time a new element of the sequence arrives:

```math
h_i=f\big(h_{i-1},\,x_i\big).
```

Linear Attention in generation mode has exactly this shape. The memory is \((S_i,z_i)\), the new element is the token's key and value, and the update is addition. This is the meaning of the paper's title, *Transformers are RNNs*. Per-token cost is \(O(D^2)\) no matter how long the context is, compared with \(O(iD)\) for reading a KV cache at step \(i\).

During training all tokens are known in advance, so the running totals \(S_1,\dots,S_L\) are computed for every position in parallel as cumulative sums. The step-by-step form matters at generation time.

The fixed size is also the limitation. The entire past is squeezed into a \(D\times D\) matrix, and as tokens accumulate their contributions blur together. Later variants built on this recurrence, such as DeltaNet, change how \(S\) is updated to make better use of that limited memory.

## 9. What the original experiments showed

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

The results match Section 6:

- **MNIST:** slightly worse quality, far higher throughput.
- **CIFAR-10:** every model was trained for the same **7 days**. Linear Attention completed about three times as many epochs in that time and reached better bits/dim. The comparison shows what speed buys under a fixed budget; it is not an equal-epoch comparison.
- **Speech:** about 3.3× faster per epoch, with clearly worse accuracy than softmax.

The 4,462× figure is measured against softmax attention without a KV cache. Against a softmax baseline that caches keys and values (supplementary material), Linear Attention is about 56× faster on CIFAR-10 (17.85 versus 0.32 images/s). For a single image at batch size 1 on a GPU, the gap narrows to about 1.15× (61.3 s versus 70.4 s). The speedup is real, but its size depends on the baseline and on how fully the GPU is used.

## 10. Summary

1. Attention is quadratic because \(QK^\top\) is an \(L\times L\) matrix.
2. Associativity allows \(K^\top V\) to be computed first, which is only \(D\times D\).
3. Softmax's exponential encloses \(QK^\top\) and blocks the reordering.
4. The exponential exists to keep similarity non-negative, so a positive feature map \(\phi\), applied before the dot product, replaces it.
5. Summing the transformed keys first keeps normalization linear.
6. In text generation, the totals are built up one token at a time, so Linear Attention becomes an RNN with a fixed-size memory instead of a growing KV cache.
7. The price is focus: without the exponential, strongly matching keys are not amplified, and quality usually falls somewhat below softmax attention.

Recent models therefore use Linear Attention selectively, combined with additional techniques to recover quality. Those techniques are the subject of a later article.

## References

- Imcommit, [가벼운 LLM 구조의 핵심](https://youtu.be/znXc4YQ7g5U) (Linear Attention, part 1).
- Imcommit, [Linear attention으로 꺼드럭 준비](https://youtu.be/JQqXaCjW6Rw) (Linear Attention, part 2).
- A. Katharopoulos, A. Vyas, N. Pappas, F. Fleuret. [Transformers are RNNs: Fast Autoregressive Transformers with Linear Attention](https://proceedings.mlr.press/v119/katharopoulos20a). ICML 2020. [PDF](https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf), [supplement](https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a-supp.pdf).
