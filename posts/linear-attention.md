---
title: "Linear Attention: Turning O(L²) into O(L)"
date: "2026-11-30"
category: "Language Models"
description: "Where attention's quadratic cost comes from, how reordering a matrix product removes it, why softmax must be replaced, and how causal Linear Attention becomes an RNN."
draft: false
---

<link rel="stylesheet" href="/assets/linear-attention.css?v=4">
<script type="module" src="/assets/linear-attention.js?v=4"></script>

Self-attention compares every token with every other token. For a context of \(L\) tokens that means \(L^2\) comparisons: doubling the context quadruples the work. As context windows grow toward hundreds of thousands of tokens, this quadratic term dominates the cost of the model.

Linear Attention removes it with a small change: **compute the same product in a different order**. Softmax does not permit the reordering, so the method replaces softmax's exponential with a feature map \(\phi\). Everything else follows from basic matrix algebra.

The article follows that chain: where the quadratic cost comes from, why reordering removes it, why softmax blocks the reordering, what replaces softmax, and what the replacement costs in quality. Two extensions from the original paper follow: causal generation, where Linear Attention turns into a recurrent network, and the paper's experiments.

The explanation sequence and the block-style equation diagrams are adapted from Imcommit's videos ([part 1](https://youtu.be/znXc4YQ7g5U), [part 2](https://youtu.be/JQqXaCjW6Rw)). Equations and results come from [Katharopoulos et al., *Transformers are RNNs* (ICML 2020)](https://proceedings.mlr.press/v119/katharopoulos20a).

## 1. Where the quadratic cost comes from

Consider a single attention head. Each token produces a query, a key, and a value, each a vector of dimension \(D\). Stacking one row per token gives three \(L\times D\) matrices.

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"Q","r":"L","c":"D","k":1},{"t":"K","r":"L","c":"D","k":2},{"t":"V","r":"L","c":"D","k":3}]]'></div>

<div data-figure="la-shape" data-module="fig-la-a"></div>

Attention is

```math
\operatorname{Attention}(Q,K,V)=\operatorname{softmax}\!\left(\frac{QK^\top}{\sqrt D}\right)V.
```

The weights come from \(QK^\top\). Multiplying \(Q\) by \(K^\top\) sums away the shared dimension \(D\) and leaves one score for every query-key pair:

<div class="la-blocks" data-la="blocks" data-spec='[[{"t":"Q","r":"L","c":"D","k":1},"\\times",{"t":"K^\\top","r":"D","c":"L","k":2},"=",{"t":"QK^\\top","r":"L","c":"L","k":4}]]'></div>

Softmax then exponentiates and normalizes each of these \(L^2\) scores. Time and memory for this matrix both grow as \(O(L^2)\). This is the term Linear Attention removes.

<div data-figure="la-grid" data-module="fig-la-a"></div>

## 2. Reordering the product

Set softmax aside for a moment and keep only the matrix products. Matrix multiplication is associative:

```math
(QK^\top)V = Q(K^\top V).
```

Both sides produce the same result, but they pass through different intermediate matrices:

<div class="la-blocks" data-la="blocks" data-spec='[["#Query-key product first"],[{"t":"Q","r":"L","c":"D","k":1},"\\times",{"t":"K^\\top","r":"D","c":"L","k":2},"=",{"t":"QK^\\top","r":"L","c":"L","k":4}],[{"t":"QK^\\top","r":"L","c":"L","k":4},"\\times",{"t":"V","r":"L","c":"D","k":3},"=",{"t":"Y","r":"L","c":"D","k":6}],["#Key-value product first"],[{"t":"K^\\top","r":"D","c":"L","k":2},"\\times",{"t":"V","r":"L","c":"D","k":3},"=",{"t":"K^\\top V","r":"D","c":"D","k":5}],[{"t":"Q","r":"L","c":"D","k":1},"\\times",{"t":"K^\\top V","r":"D","c":"D","k":5},"=",{"t":"Y","r":"L","c":"D","k":6}]]'></div>

Multiplying the query and key first creates an \(L\times L\) intermediate. Multiplying the key and value first creates a \(D\times D\) intermediate, and \(L\) is never squared. The cost changes from \(O(L^2D)\) to \(O(LD^2)\).

<div data-figure="attention-order" data-module="fig-showcase"></div>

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

<div data-figure="la-expsign" data-module="fig-la-a"></div>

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

<div data-figure="la-pipeline" data-module="fig-la-b"></div>

### Choosing \(\phi\)

The paper places a single requirement on the similarity: it must be non-negative. Making every output coordinate of \(\phi\) positive guarantees this, because the dot product of two positive vectors is a sum of positive terms. The paper uses

```math
\phi(x)=\operatorname{elu}(x)+1
=\begin{cases}x+1,&x>0,\\ e^{x},&x\le 0.\end{cases}
```

ELU equals the identity for positive inputs and decays smoothly toward \(-1\) for negative inputs. Adding one moves the whole curve above zero. The paper prefers ELU to ReLU, whose gradient is zero for every negative input.

<div data-figure="la-phi" data-module="fig-la-a"></div>

Two questions remain. Softmax also normalizes the weights: with \(\phi(K)^\top V\) computed first, how is each query's denominator obtained without returning to \(L^2\) work? And if this formulation is cheaper, why is softmax attention still in use? Section 6 answers the second question, and Section 7 the first.

## 6. The cost: weaker focus

The reordering itself is exact. The loss comes from the step before it: replacing the exponential with \(\phi\) changes how weight is distributed across keys.

In softmax attention, the exponential is applied after the dot product, so differences in score become ratios of weight:

```math
\frac{a_{a}}{a_{b}}=\frac{e^{s_a}}{e^{s_b}}=e^{\,s_a-s_b}.
```

A score gap of 3 already gives a weight ratio of about 20. Strongly matching keys absorb most of the weight, and weak matches are effectively ignored.

<div data-figure="la-weights" data-module="fig-la-b"></div>

\(\phi(q)^\top\phi(k)\) applies no comparable amplification to the score.

Using the exponential as \(\phi\) does not restore it. Exponentiating the query and the key separately, before comparison, amplifies their coordinates rather than their agreement:

```math
\exp(q^\top k)\neq\exp(q)^\top\exp(k).
```

<div data-figure="la-amplify" data-module="fig-la-b"></div>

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

<div data-figure="la-denominator" data-module="fig-la-b"></div>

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

<div data-figure="la-outer" data-module="fig-la-c"></div>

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

<div data-figure="la-presum" data-module="fig-la-c"></div>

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

<div data-figure="la-rnn" data-module="fig-la-c"></div>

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

The paper tests three claims: Linear Attention is faster and lighter as sequences grow, it can learn as well as softmax attention, and it generates sequences much faster. The figures and tables below are taken directly from the paper (Katharopoulos et al., 2020), cropped and not redrawn.

### Time and memory as the sequence grows

<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=6" target="_blank" rel="noopener"><img src="/assets/la-paper-figure1-scaling.png" width="1490" height="414" style="max-width:min(100%,961px)" alt="Original Figure 1: time and GPU memory against sequence length on log-log axes. Softmax rises steeply and stops at 4,096 tokens; linear attention rises with a shallower slope and stays lowest up to 65,536 tokens." loading="lazy"></a><figcaption><strong>Original Figure 1.</strong> Time and GPU memory for one forward and backward pass, on a GTX 1080 Ti (11 GB). Both axes are logarithmic. lsh-X is the Reformer baseline with X hashing rounds. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=6">Source, p. 6.</a></figcaption></figure>

Both axes are logarithmic, so the slope of each line shows how fast the cost grows. Softmax (red) rises with roughly twice the slope of Linear Attention (black): doubling the sequence roughly quadruples its time and memory, exactly the \(O(L^2)\) behavior from Section 1. Softmax stops at \(2^{12}=4{,}096\) tokens because longer sequences no longer fit in GPU memory. Linear Attention continues to \(2^{16}=65{,}536\) tokens and is the fastest and lightest method at every length.

### Can it learn the same thing?

<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=6" target="_blank" rel="noopener"><img src="/assets/la-paper-figure2-convergence.png" width="700" height="410" style="max-width:min(100%,452px)" alt="Original Figure 2: training loss over 10,000 gradient steps on a sequence copy task. Linear attention ends at roughly the same loss as softmax; Reformer (lsh-4) plateaus higher." loading="lazy"></a><figcaption><strong>Original Figure 2.</strong> Training loss on a synthetic task: copy a sequence of symbols after a separator. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=6">Source, p. 6.</a></figcaption></figure>

Speed would be pointless if the model could not learn. On a simple copy task, Linear Attention converges more slowly at first but reaches about the same final loss as softmax, while the Reformer baseline (lsh-4) stalls at a higher loss.

### Image generation

The model generates images one pixel at a time, which is exactly the token-by-token generation of Section 8: 784 pixels for MNIST and 3,072 for CIFAR-10. Lower bits/dim is better.

<div class="la-paper-row">
<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=7" target="_blank" rel="noopener"><img src="/assets/la-paper-table1-mnist.png" width="578" height="212" style="max-width:min(100%,373px)" alt="Original Table 1: MNIST. Softmax 0.621 bits/dim at 0.45 images/s; Linear 0.644 bits/dim at 142.8 images/s (317 times)." loading="lazy"></a><figcaption><strong>Original Table 1.</strong> MNIST. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=7">Source, p. 7.</a></figcaption></figure>
<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=7" target="_blank" rel="noopener"><img src="/assets/la-paper-table2-cifar10.png" width="604" height="212" style="max-width:min(100%,390px)" alt="Original Table 2: CIFAR-10. Softmax 3.47 bits/dim at 0.004 images/s; Linear 3.40 bits/dim at 17.85 images/s (4,462 times)." loading="lazy"></a><figcaption><strong>Original Table 2.</strong> CIFAR-10, all models trained for 7 days. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=7">Source, p. 7.</a></figcaption></figure>
</div>

- **MNIST:** quality is nearly the same, 0.644 against 0.621 bits/dim, while throughput is 317 times higher. Because Linear Attention only needs to keep \(S\) and \(z\) between pixels, one GPU can generate 10,000 images at once.
- **CIFAR-10:** the sequence is about four times longer, so the gap widens to 4,462 times. Every model was trained for the same 7 days; Linear Attention completed about three times as many epochs in that time and reached better bits/dim, 3.40 against 3.47. This shows what speed buys under a fixed budget, not an equal-epoch comparison. Softmax also had to use a batch size of 1 to fit in memory, against 4 for Linear Attention.

<details class="la-paper-more"><summary>Generated samples (original Figures 3 and 4)</summary>
<div class="la-paper-row">
<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=8" target="_blank" rel="noopener"><img src="/assets/la-paper-figure3-mnist-samples.png" width="672" height="592" style="max-width:min(100%,434px)" alt="Original Figure 3: MNIST digits generated by linear attention, and completions of occluded digits." loading="lazy"></a><figcaption><strong>Original Figure 3.</strong> MNIST. Top: unconditional samples. Bottom: (a) occluded input, (b) completions, (c) original. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=8">Source, p. 8.</a></figcaption></figure>
<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=8" target="_blank" rel="noopener"><img src="/assets/la-paper-figure4-cifar10-samples.png" width="664" height="592" style="max-width:min(100%,428px)" alt="Original Figure 4: CIFAR-10 images generated by linear attention, and completions of occluded images." loading="lazy"></a><figcaption><strong>Original Figure 4.</strong> CIFAR-10, same layout as Figure 3. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=8">Source, p. 8.</a></figcaption></figure>
</div>
</details>

### Speech recognition

<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=8" target="_blank" rel="noopener"><img src="/assets/la-paper-table3-speech.png" width="656" height="206" style="max-width:min(100%,423px)" alt="Original Table 3: WSJ speech recognition. Softmax 5.12 PER at 2,711 s per epoch; Linear 8.08 PER at 824 s per epoch." loading="lazy"></a><figcaption><strong>Original Table 3.</strong> Phoneme error rate (PER, lower is better) and training time per epoch on WSJ. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a.pdf#page=8">Source, p. 8.</a></figcaption></figure>

Here the trade-off from Section 6 is clearly visible. Linear Attention trains more than three times faster per epoch, 824 s against 2,711 s, but its error rate is clearly worse than softmax, 8.08 against 5.12. It still beats the LSTM and Reformer baselines.

### Reading the 4,462× correctly

The softmax baseline in the main tables recomputes attention over all previous pixels at every step: it does not use a KV cache. The supplementary material adds **stateful-softmax**, which caches keys and values as described in Section 8.

<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a-supp.pdf#page=3" target="_blank" rel="noopener"><img src="/assets/la-paper-supp-table1-stateful.png" width="1388" height="296" style="max-width:min(100%,895px)" alt="Supplementary Table 1: image generation throughput including stateful-softmax. CIFAR-10: stateful-softmax 0.32 images/s against 17.85 for linear." loading="lazy"></a><figcaption><strong>Supplementary Table 1.</strong> Throughput including the KV-cached stateful-softmax baseline. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a-supp.pdf#page=3">Source, p. 3.</a></figcaption></figure>

Against the cached baseline, Linear Attention is about 19 times faster on MNIST (142.8 against 7.56 images/s) and about 56 times faster on CIFAR-10 (17.85 against 0.32). Still large, but far from 4,462 times.

<figure class="la-paper"><a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a-supp.pdf#page=3" target="_blank" rel="noopener"><img src="/assets/la-paper-supp-table2-latency.png" width="1460" height="296" style="max-width:min(100%,942px)" alt="Supplementary Table 2: seconds to generate one image at batch size 1 on CPU and GPU. CIFAR-10 GPU: stateful-softmax 70.4 s, linear 61.3 s." loading="lazy"></a><figcaption><strong>Supplementary Table 2.</strong> Time to generate a single image at batch size 1. Lower is better. <a href="https://proceedings.mlr.press/v119/katharopoulos20a/katharopoulos20a-supp.pdf#page=3">Source, p. 3.</a></figcaption></figure>

Throughput and latency are also different. Generating a single CIFAR-10 image at batch size 1 on a GPU, Linear Attention takes 61.3 s against 70.4 s for stateful-softmax, only about 1.15 times faster; at batch size 1 every method underuses the GPU. Linear Attention is also the only method that runs faster on the CPU than on the GPU, because each step's work is so small that the loop over pixels itself becomes the bottleneck. The speedup is real, but its size depends on the baseline, the batch size, and the hardware.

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

