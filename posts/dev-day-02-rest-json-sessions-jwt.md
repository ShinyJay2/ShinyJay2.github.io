---
title: "Day 2: REST APIs, JSON, Path Variables, Query Parameters, Cookies, Sessions, JWT"
date: "2026-11-30"
category: "Development"
series: "Development Study"
part: 2
description: "Designing REST URLs, why a number in the path is always an id, path variables versus query parameters, JSON syntax, and how cookies, sessions, and JWTs keep a user logged in over stateless HTTP."
draft: false
---

## REST in brief

An **API** is the agreed list of requests a server accepts: "send this method to this URL and receive this response". Because the contract is all a client needs, a web site, an iPhone app, and an Android app can share one backend API.

**REST** is a style for designing that list. It has two rules:

1. **The URL names a resource (a noun).** `/posts` is the collection of posts, `/posts/3` is post 3, `/posts/3/comments` is the comments on post 3.
2. **The HTTP method is the action (the verb).** Verbs do not appear in the URL.

| Intent | Not REST | REST |
|---|---|---|
| List posts | `GET /getPosts` | `GET /posts` |
| Read post 3 | `GET /getPost?id=3` | `GET /posts/3` |
| Create a post | `POST /createPost` | `POST /posts` |
| Edit post 3 | `POST /updatePost?id=3` | `PATCH /posts/3` |
| Delete post 3 | `GET /deletePost?id=3` | `DELETE /posts/3` |

`PUT` replaces a resource entirely, so fields that are not sent may be cleared. `PATCH` changes only the fields that are sent: changing a nickname alone is a `PATCH` with `{"nickname": "..."}`. Status codes follow the same intent: 200 for a successful read, **201 Created** for a successful `POST` (often with a `Location` header pointing to the new resource), 204 for a successful delete, 400 for a malformed request, 401 when not logged in, 403 when logged in without permission, 404 when the resource does not exist.

## A number in the path is always an id

Two incorrect answers from practice show the most important reading rule.

- "Comments on post 3, newest first, page 2" was answered as `GET /posts/2`. A number in the path is read as **the id of the noun just before it**, so this URL asks for **post 2**, not page 2. The server would return a post instead of a list of comments.
- "Delete the profile image of user 5" was answered as `DELETE /users/5`. That URL names **user 5 itself**, so in a real service it would delete the account. A URL must point at exactly the thing to be acted on.

The correct answers are `GET /posts/3/comments?sort=latest&page=2` and `DELETE /users/5/profile-image`.

### Building a URL in four steps

A sentence can be turned into a REST call by answering four questions in order.

| Step | Question | "Comments on post 3, newest first, page 2" | Where it goes |
|---|---|---|---|
| 1 | What is the target noun? | comments | end of the path: `/comments` |
| 2 | What does it belong to? | post 3 | in front: `/posts/3/comments` |
| 3 | Any conditions? | newest first, page 2 | query: `?sort=latest&page=2` |
| 4 | What is the action? | read | method: `GET` |

Read left to right, a URL narrows its scope step by step: users, then user 5, then that user's profile image. Several query conditions are joined with `&`. Applying the steps to "posts by user 10 tagged spring" gives `GET /users/10/posts?tag=spring`; `GET /posts?userId=10&tag=spring` is equally valid, since it treats the author as a filter rather than a parent. What should be avoided is a verb such as `getUserPosts` inside the URL.

<div data-figure="dev-rest" data-module="fig-dev"></div>

### Path variables versus query parameters

`DELETE /comment?id=10` used the right method but put the id in the wrong place. The two places have different jobs, much as a street address identifies one house while "south-facing, over 30 pyeong" is a search condition.

| | Path variable | Query parameter |
|---|---|---|
| Form | `/comments/10` | `/comments?postId=3&sort=latest` |
| Job | **identify** one resource | **filter, sort, or page** a list |
| Examples | comment 10, user 7 | comments of post 3, newest first, page 2 |

An id that names one resource belongs in the path; conditions on a list belong in the query string. Collections are conventionally plural, so `/comments` (all comments) and `/comments/10` (one of them) read naturally together. Spring receives the two through different annotations, `@PathVariable` and `@RequestParam`.

## JSON

REST APIs usually exchange **JSON**, a text format that people can read and almost every language can parse. The request or response declares it with `Content-Type: application/json`.

```json
{
  "id": 3,
  "title": "First post",
  "published": true,
  "tags": ["spring", "http"],
  "author": { "name": "user1", "followers": 120 },
  "deletedAt": null
}
```

`{ }` is an object of `"key": value` pairs, `[ ]` is an array, and values are strings, numbers, `true`/`false`, `null`, objects, or arrays, nested freely. Two rules are easy to break: **keys must be in double quotes**, and **no comma may follow the last item**. `{ name: "user1", "hobbies": ["coding", "music",] }` is therefore invalid twice. Converting a Java object to JSON is called **serialization**, and the reverse **deserialization**; Spring does both automatically.

## Staying logged in over stateless HTTP

HTTP is **stateless**: the server handles each request independently and remembers nothing from the previous one. A successful `POST /login` does not tell the server who sends the next `GET /my/orders`. Every request must therefore carry proof of identity. The browser sends that proof automatically, which is why logging in once feels sufficient.

### Cookies

A cookie is a small piece of text the server asks the browser to store, using two headers:

```
HTTP/1.1 200 OK
Set-Cookie: theme=dark; Max-Age=86400
```

```
GET /posts HTTP/1.1
Cookie: theme=dark
```

The browser attaches stored cookies to every request to the same site without any application code. A cookie is only a **carrier**. Writing `userId=7` into it would be dangerous: the user can edit cookies freely, change the value to 8, and become someone else.

### Sessions

A session keeps the real information **on the server** and gives the browser only a claim ticket, like a cloakroom number.

```
1. POST /login with id and password
2. Server checks the password and records in its session store:
   "a8f3k2..." (long, random) → { userId: 7 }
3. Response: Set-Cookie: SESSIONID=a8f3k2...; HttpOnly; Secure
4. Later requests: Cookie: SESSIONID=a8f3k2...
5. Server looks up a8f3k2... and finds user 7
```

The ID is long and random, so it cannot be guessed or edited into someone else's. Logging out, including "log out on all devices", is simple: delete that user's entries from the session store and every copy of the ID stops working at once. The cost is that the server must remember every logged-in user, and several servers need a shared store such as Redis.

### JWT

A **JWT (JSON Web Token)** is created by the server and given to the client. The client stores it and sends it with every request; the server checks it each time.

```
1. Client → Server: POST /login
2. Server checks the password and creates a JWT (issues it)
3. Server → Client: {"accessToken": "eyJhbGci...xyz"}
4. Client stores the token
5. Client → Server: GET /my/orders
                    Authorization: Bearer eyJhbGci...xyz
6. Server verifies the token and handles the request as the user inside it
```

A JWT has three dot-separated parts: a header (`{"alg":"HS256"}`), a payload (`{"userId":7,"exp":...}`), and a signature:

```math
\text{signature} = \operatorname{HMAC\text{-}SHA256}(\text{header}.\text{payload},\ \text{secret key})
```

The **secret key is held only by the server**, typically in an environment variable or a secrets manager, never in the code repository and never sent to a client. HMAC-SHA256 changes completely if a single character of its input changes and cannot be reproduced without the key. To verify, the server recomputes the signature from the received header and payload with its own key and compares it with the attached one.

If a client edits the payload from `userId: 7` to `userId: 8`, the attached signature still belongs to user 7, the recomputed one does not match, and the server answers **401**. Only that edited request is rejected; the original token keeps working. In short, the payload can be **read** by anyone but **changed** by no one.

<div data-figure="dev-jwt" data-module="fig-dev"></div>

Three consequences follow:

- **Never put secrets in the payload.** It is Base64-encoded, not encrypted. The signature prevents tampering; it does not hide content.
- **A leaked key is catastrophic.** Whoever holds it can sign any payload, including one for an administrator, and the server cannot tell the difference. The key must be replaced immediately, which invalidates every token ever issued and forces everyone to log in again.
- **Revocation is hard.** The server stores nothing, so an issued token stays valid until its `exp`. Systems therefore pair a short-lived **access token** (15 minutes to an hour) with a **refresh token** used to obtain new ones.

### Sessions and JWTs side by side

<figure class="dev-diagram"><div data-diagram="auth"></div><figcaption>A session is a ledger entry plus a claim ticket; a JWT is a stamped certificate whose stamp the server can check without any ledger.</figcaption></figure>

| | Session | JWT |
|---|---|---|
| Who remembers | the server (session store) | nobody; the token carries the data |
| What the client holds | a meaningless random ID | data plus signature |
| Usually sent in | `Cookie` header (automatic) | `Authorization` header |
| Logout or forced block | easy: delete from the store | hard: valid until it expires |
| Several servers | need a shared store | need only the shared key |

Cookies are a delivery mechanism, while sessions and JWTs are authentication methods, so they combine: a session ID travels in a cookie, and a JWT can travel in a cookie or a header. Two cookie options matter for login cookies: `HttpOnly` stops JavaScript from reading the cookie, which blocks malicious scripts from stealing a session ID, and `Secure` sends it only over HTTPS.
