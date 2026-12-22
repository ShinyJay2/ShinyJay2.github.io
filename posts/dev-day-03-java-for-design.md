---
title: "Day 3: JVM, Threads, References, Interfaces, Immutability, Exceptions, Race Conditions, Collections"
date: "2026-12-23"
category: "Development"
series: "Development Study"
part: 3
description: "The parts of Java that shape backend design: what a variable really holds, why a thread is not a function, when an interface pays off, why shared data is dangerous, and how to estimate the throughput of a server."
draft: false
---

This post covers Java only where it affects design decisions. Syntax is kept to what the examples need, and comparisons with Python are included where they help.

## Programs, processes, threads, and methods

Java source is compiled by `javac` into **bytecode**, which the **JVM** (Java Virtual Machine) executes. Code that runs often is translated into machine code while the program runs, by the **JIT compiler**. A freshly started server has not been optimized yet, which is one reason responses can be slow right after a deployment.

A thread is easily mistaken for a function. The four terms fit together like a restaurant:

| Term | Restaurant | What it is |
|---|---|---|
| Program | a recipe book | an executable file on disk, doing nothing |
| Process | a restaurant open for business | a running program with its own memory |
| Thread | a cook | the worker that executes code line by line |
| Method (function) | "fry the onions" | a block of code to be executed |

**A method is what to do; a thread is who does it.** Several cooks can follow the same recipe at once, and several threads can run the same method at once. In a typical Spring server each request is handled by one thread, so 100 simultaneous requests may mean 100 threads inside the same method.

Threads of one process have separate **stacks**, which hold the local variables of running methods, but share one **heap**, where every object created with `new` lives. That shared heap is behind two topics below: references and race conditions.

## What a variable holds

A primitive variable (`int`, `long`, `double`, `boolean`, and so on) contains the value itself. A variable of any other type contains only the **address of an object** on the heap: a note with a house address, not the house.

```java
Person p1 = new Person();
p1.age = 20;
Person p2 = p1;
p2.age = 30;
// p1.age is now 30
```

The tempting answer is 20. But `new` ran once, so there is one object, and both variables point to it. **Counting `new` counts the objects.**

The harder case is assigning to the variable itself:

- `b.age = 50` follows the address and **changes the object**. Every variable pointing to that object sees the change.
- `b = new Person()` **changes only the address stored in `b`**. No other variable is affected.

Passing an argument to a method works exactly like an assignment: the parameter receives a copy of the address.

```java
void change(Person p) {
    p.age = 40;          // edits the caller's object
    p = new Person();    // re-points p only
    p.age = 99;          // edits the new object
}

Person x = new Person();
x.age = 10;
change(x);
// x.age is 40, not 99
```

<div data-figure="dev-ref" data-module="fig-dev-day03"></div>

Once nothing points to an object, the **garbage collector** may reclaim it. An object that anything still reachable points to is never collected.

### Comparing values, and null

For objects, `==` asks whether two variables point to the same object, while `equals()` asks whether the contents are equal. Two separate `new String("hi")` objects are therefore different under `==` and equal under `equals()`. Python makes the same distinction with `is` and `==`.

A reference that points to nothing is `null`, and calling a method on it throws a `NullPointerException`. Which side of the dot can be null matters:

| Name | `name.equals("admin")` | `"admin".equals(name)` |
|---|---|---|
| `"admin"` | true | true |
| `"kim"` | false | false |
| `null` | **exception** | **false** |

Swapping the sides does not let a user without a name in. It asks "is `admin` equal to nothing?", the answer is false, and access is denied. A real service should check a role rather than a name, since anyone may pick the name "admin".

### Money

`0.1 + 0.2` in `double` gives `0.30000000000000004`, because binary fractions cannot represent 0.1 exactly; `float` is less precise still. Amounts in a currency without decimals, such as the Korean won, fit in a `long`. Amounts or rates with decimals use `BigDecimal`, created from text: `new BigDecimal("0.1")`.

## Interfaces: adding without editing

Suppose payment is written as a chain of `if (type.equals("CARD")) ... else if (type.equals("KAKAO")) ...`. Each new payment method means editing code that already works, and the same chain tends to reappear in refunds and lookups, where one is easily missed.

An **interface** states what must be possible without saying how, like the shape of a wall socket.

```java
interface Payment {
    void pay(long amount);
}

class CardPayment implements Payment {
    public void pay(long amount) { /* call the card company */ }
}

class OrderService {
    void order(Payment payment, long amount) {
        payment.pay(amount);
    }
}
```

`OrderService` knows only the promise. At run time the JVM looks at the actual object and runs that class's `pay`, which is called **polymorphism**.

<div data-figure="dev-poly" data-module="fig-dev-day03"></div>

Notifications follow the same pattern. Putting email, text message, and KakaoTalk into one notification class only moves the `if` chain: adding app push would mean editing the class that sends email. A `Notifier` interface with one class per channel keeps each change separate.

Not everything needs an interface. A 10% tax calculation has a single formula, so an interface would add a layer without a benefit. The test is whether **several variants exist or are likely to appear**.

## Immutable values and composition

If an order points to the same `Address` object as the member, then editing that address when the member moves also rewrites the address on past orders. The old orders do not disappear; they silently show the wrong place.

An **immutable** object cannot be changed after creation, like a printed receipt. A Java `record` is a short way to write one, similar to a frozen dataclass in Python.

```java
record Money(long amount) {
    Money minus(long value) { return new Money(amount - value); }
}

Money price = new Money(5000);
Money discounted = price.minus(1000);   // price is still 5000
```

When a member moves, the member points to a new `Address` and past orders keep the old one. Databases need the same care: an order row stores a copy of the address at the time of the order.

A related choice is **inheritance** ("A is a B") versus **composition** ("A has a B"). A product may be discounted, on pre-order, and shipped from abroad, in any combination. With inheritance, every combination needs its own class, and Java allows only one parent class. With composition, a product simply holds discount, pre-order, and shipping information as needed. **If something can be several of these at once, use composition.**

## Exceptions: never fail silently

An exception means "this cannot be handled here", and it travels up through the callers until something catches it. The most damaging mistake is to catch it and do nothing:

```java
try { payment.pay(amount); }
catch (Exception e) { }
order.complete();
```

When the payment fails, the order is still marked complete. The warehouse sees a normal order and ships it, so the company loses the goods without being paid, and no error is recorded. A silent failure is worse than a visible one.

- Catch an exception only where recovery is possible. Otherwise let it rise to one place that turns it into a response.
- The caller's mistakes (an unknown product, a quantity of -3) are 4xx. The server's failures (a lost database connection) are 5xx.
- Ask whether a failure makes the main task meaningless. A failed payment does. A failed notification does not: keep the order, log the failure, and hand the message to something that will retry it.

## Race conditions: locks are not automatic

If every request adds orders to one shared `ArrayList`, it is natural to assume Java locks the list. It does not. Two threads can both read "the next free slot is 5" and both write there, and one order vanishes without an error. When the result depends on the timing of threads, it is a **race condition**.

The same problem appears with data in a database. One item is left, and the code reads the stock, checks that it is at least 1, and writes the reduced value. Two simultaneous orders do not block each other; **both succeed**. A first-come coupon limited to 100 people goes over its limit in the same way.

The cause is the gap between reading and writing, so the fix is to remove the gap:

```sql
UPDATE product SET stock = stock - 1
WHERE id = 10 AND stock >= 1;
```

The database changes a given row for one request at a time. The second request finds that no row matches, sees "0 rows changed", and answers "sold out".

<div data-figure="dev-race" data-module="fig-dev-day03"></div>

## Collections and throughput

| Java | Python | Finding a value |
|---|---|---|
| `ArrayList` | `list` | one by one from the start, O(n) |
| `HashSet` | `set` | straight to its place, O(1) on average |
| `HashMap` | `dict` | straight to its place by key, O(1) on average |

Checking each request against 100,000 blocked member numbers calls for a `HashSet`, mainly for lookup speed. A `list.contains()` inside a loop is the pattern to watch for: 10,000 orders against a list of 10,000 members is up to 100 million comparisons.

Threads are limited too. Tomcat, the server built into Spring Boot, uses at most 200 request threads by default. The most it can finish per second does not depend on how many requests arrive:

```math
\text{maximum requests per second} = \frac{\text{number of threads}}{\text{seconds per request}}
```

At 0.1 seconds per request, 200 threads can finish 2,000 requests per second. If a payment provider slows down and each request takes 10 seconds, the limit falls to **20**.

That number looks impossible at first: if every request takes 10 seconds, how can 20 finish in one second? Picture a store with 200 checkouts where each customer takes 10 seconds. If all of them start together, nobody finishes for the first 9 seconds, and then 200 finish at once.

| Elapsed time | Customers finished in total |
|---|---|
| 9 seconds | 0 |
| 10 seconds | 200 |
| 20 seconds | 400 |
| 30 seconds | 600 |

Averaged over time, that is 200 / 10 = 20 per second, although every customer still waited 10 seconds. These are two different measurements:

- **Latency** is how long one request takes: 10 seconds.
- **Throughput** is how many requests the whole server finishes per second: 20.

Doubling the threads doubles throughput at best and leaves latency unchanged. Halving the time per request improves both.

During such a slowdown, even requests unrelated to payment wait for a free thread. Raising the limit to 10,000 threads mostly moves the problem: each thread needs stack memory, the CPU spends time switching between them, and the database receives the extra load. A **timeout** on every external call frees the threads instead.

## Checklist for work

- Does a method change an object that the caller still needs? Return a new value instead.
- Can this value be null, and what happens then?
- Is money stored as `long` or `BigDecimal`?
- Will more variants appear? Use an interface. Can several apply at once? Use composition.
- Is any exception caught and ignored?
- Is there a gap between checking a value and saving it?
- Does every external call have a timeout?
