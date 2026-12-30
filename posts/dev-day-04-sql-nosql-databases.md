---
title: "Day 4: SQL Schemas, JOINs, Transactions, ACID, DDL Migrations, NoSQL Document Stores, and Inverted Indexes"
date: "2026-12-31"
category: "Development"
series: "Development Study"
part: 4
description: "Core concepts of SQL and NoSQL databases: schemas, relational rules and JOINs, transactions and ACID, SQL growing pains and DDL migrations, document stores and polyglot persistence, data unit terminology, and search engines with inverted indexes."
draft: false
---

## Schemas, relational rules, and JOINs

### Structure of a schema

The full blueprint that defines the structure of a database, such as `users (id, name, email)` and `orders (id, user_id, total)`, is called a **schema**.

- **Table names:** `users`, `orders` (similar to sheet names in Excel).
- **Schema (fixed set of columns):** `(id, name, email)` and `(id, user_id, total)` (like the header row of column titles at the top of an Excel sheet).
- **Relationships (key links):** `orders.user_id -> users.id` (the rule specifying how two tables connect).

When designing a schema in an actual database, it is defined more concretely by also specifying each column's data type (for example, `id` as a number, `name` as text) and constraints.

### Relational rules in a database

When connecting tables, three main kinds of rules are defined together to keep data from becoming tangled or inconsistent.

- **Keys and referential integrity rules**
  - **Primary key (PK):** A unique identifier that distinguishes each row (`users.id`, `orders.id`). It cannot be duplicated or left empty.
  - **Foreign key (FK):** A link that points to the primary key of another table (`orders.user_id`).
  - **Referential integrity:** The database automatically blocks inserting into `orders.user_id` an `id` that does not actually exist in the `users` table. This prevents orders belonging to nonexistent "ghost" users.
- **Cardinality (quantity rules of relationships)**
  - **1:N (one-to-many):** The most common form. One user (`users`) can place many orders (`orders`), while each single order must belong to one user.
  - **1:1 (one-to-one):** An exact one-to-one match, such as one national ID record per user.
  - **N:M (many-to-many):** Multiple students taking multiple courses, typically solved by introducing an intermediate junction table between the two tables.
- **Delete and update propagation rules (`ON DELETE`)**
  - These define in advance what should happen to a user's rows in `orders` if that user withdraws (is deleted) from `users`.
  - Examples: delete the order records together (`CASCADE`), set only `user_id` to an empty value (`SET NULL`), or block deletion itself while order records exist (`RESTRICT`).

### What is a JOIN in a query?

**JOIN** is a command that connects two or more separate tables horizontally using a shared key (`users.id = orders.user_id`) so they can be queried as a single result table.

Because the `orders` table stores only `user_id` and not the user's `name`, seeing "who ordered how much" at once requires combining the two tables.

```sql
SELECT users.name, orders.total
FROM users
JOIN orders ON users.id = orders.user_id;
```

- `FROM users JOIN orders`: combines the `users` and `orders` tables.
- `ON users.id = orders.user_id`: specifies which columns in the two tables must match to link rows together.

**Commonly used JOIN types**

| Type | How it works | Example result (starting from `users`) |
|---|---|---|
| **INNER JOIN** (plain `JOIN`) | Outputs only rows that match in both tables | Shows only users who **have** orders |
| **LEFT JOIN** | Outputs all rows from the left table (`users`), and fills unmatched right-side columns with empty values (`NULL`) | Also shows users who have **no** orders |

<div data-figure="dev-join" data-module="fig-dev-day04"></div>

## Transactions and ACID

A **transaction** processes multiple database operations as a single unit, guaranteeing that **either every operation succeeds or every operation fails together**.

### Why transactions are needed: a bank transfer example

When Ana transfers $50 to Ben, two write operations are actually required:

1. Deduct $50 from Ana's balance (`UPDATE balance - 50 WHERE id = Ana`)
2. Add $50 to Ben's balance (`UPDATE balance + 50 WHERE id = Ben`)

If the server crashes right after step 1 finishes, Ana's money has been deducted while Ben never receives it, so $50 vanishes into thin air. A transaction groups these two operations into one unit; if anything goes wrong partway through, it reverts everything to the starting state (**Rollback**), preventing money from disappearing.

### How a transaction works: `BEGIN`, `COMMIT`, and `ROLLBACK`

A transaction wraps the start and end of a group of operations:

- **`BEGIN`:** Declares that the operations executed from this point onward belong to one transaction.
- **`COMMIT`:** When every bundled operation finishes without error, permanently saves the changes to the database.
- **`ROLLBACK`:** If even one step fails or raises an error partway through, cancels everything back to the original state before `BEGIN`.

### Four core guarantees of a transaction (ACID)

Relational databases (SQL) are widely used in domains where accuracy is critical, such as payments, orders, and inventory management, because they guarantee the **ACID** properties.

| Property | Meaning | In the bank transfer example |
|---|---|---|
| **A**tomicity | All or nothing | Ana's deduction and Ben's deposit **either both happen or neither happens** |
| **C**onsistency | Defined rules (constraints) are preserved | Before and after the transfer, rules such as the combined balance total or "balance must be at least 0" are never violated |
| **I**solation | Half-finished states are invisible to others | Another user cannot read the intermediate state where Ana's money has been deducted but Ben has not been credited yet |
| **D**urability | Committed changes are stored permanently | Once `COMMIT` completes, the transfer record is not lost even if the server shuts down immediately afterward |

<div data-figure="dev-acid" data-module="fig-dev-day04"></div>

## SQL growing pains and DDL migrations

As a service grows in scale, a relational database (SQL) runs into two characteristic limitations, or **growing pains**.

### Limits of a rigid schema

Like an Excel spreadsheet, a SQL database requires fixing the columns (attributes) in advance before inserting data.

- **Tables that grow unnecessarily wide:** Shoes need a size, laptops need a CPU, and books need an author; every product type has different attributes. Trying to fit all of them into a single products table causes the column count to swell to **300 columns**, leaving most cells empty for attributes that do not apply to a given product.
- **The pain of structural changes (`ALTER TABLE`):** Every time a new kind of product is added, a migration must add new columns to the table. When **400 million rows** have accumulated, altering the table structure once can take **6 hours**, during which the table can be locked and block other operations, leading to a serious service outage.

### Single write-server bottleneck and horizontal scaling

- **Load concentrated on one machine:** All write requests for products, orders, and users generated by **1 million users** eventually converge on **a single SQL database server** (driving server load up to **90%**).
- **Limits of scaling:** Preserving ACID transactions (strict data accuracy) makes it difficult to freely split write work across multiple servers. As a result, SQL carries the trade-off that **horizontal write scaling is hard**.

### What is a DDL migration?

An `ALTER TABLE` operation is a **DDL migration** (schema migration).

- **DDL (Data Definition Language):** Commands that create (`CREATE`), modify (`ALTER`), or delete (`DROP`) the skeleton (schema) of a table itself, rather than changing the data values inside it.
- **Migration:** The work of changing and moving a live database's schema from an older version to a newer version.

When a table holds little data, a DDL migration that adds one column takes less than a second. On a table with 400 million rows, however, the database may have to rewrite or copy all existing data to match the new structure, taking 6 hours and locking the table in a way that causes service disruption.

## NoSQL document stores and splitting work with SQL

A **document store** (such as MongoDB) is a prominent type of **NoSQL database**. (NoSQL is an umbrella term for non-tabular databases, including document, key-value, and graph databases.)

### Core principle: each record has its own shape

Instead of fixing table columns upfront like an Excel sheet, a document store saves each record as an independent JSON-style **document**.

- **Storing different fields together:** Inside the same collection (the equivalent of a table), shoes (`size`, `colors`) and laptops (`cpu`, `ram_gb`) can coexist with completely different fields.

```json
{ "sku": "sneaker-42", "size": 42, "colors": ["red", "black"] }
{ "sku": "notebook-11", "cpu": "M3", "ram_gb": 16 }
```

- **No DDL migrations required:** Adding a new product category does not require running `ALTER TABLE` across 400 million existing rows, and no empty cells are wasted.
- **Fast reads and easier scaling:** All information for a single product sits together in one document so it can be read in one fetch, and documents can be partitioned naturally across multiple servers for horizontal write scaling.

### Splitting work between SQL and NoSQL

Rather than discarding SQL and replacing everything with NoSQL, systems **divide responsibilities so each database handles what it does best**.

- **Document store (NoSQL):** Handles the **product catalog**, where attributes vary widely from item to item and each product is read and written as a whole.
- **SQL database:** Returns to handling **orders and users**, where accurate payments, relationships (JOINs), and ACID transactions are essential.
- **Result:** Load on the SQL server drops roughly in half, from **90% to 45%**, and stabilizes.

<div data-figure="dev-schema-split" data-module="fig-dev-day04"></div>

### Trade-offs to accept

| Area | Characteristics and caveats |
|---|---|
| **JOINs** | **Limited** — weak at combining and querying across multiple documents |
| **Transactions** | **Document-level** — strong multi-record transactions such as bank transfers are harder to support |
| **Higher application-code burden** | Because the database does not enforce a schema, **application code must directly handle** both older document shapes stored in the past and newer document shapes |

### Q&A: Without foreign keys, can one SQL table hold rows with different fields?

In traditional SQL, **even without foreign keys (FKs), rows (records) inside a single table cannot have different sets of fields**. A foreign key is only a rule connecting one table to another; forcing every row in a table to use the exact same columns is a rule of the table schema itself.

- **Putting everything into one table:** Even in a standalone `products` table with no FKs, storing shoes and laptops together gives shoe rows a `cpu` column and laptop rows a `size` column. Every missing attribute must be filled with `NULL` (an empty value), so the table still swells to hundreds of columns and requires `ALTER TABLE`.
- **Splitting into completely separate tables (`shoes`, `laptops`, ...):** Creating many tables with different fields and no FKs is possible. However, as product categories grow into the hundreds or thousands, the number of tables grows just as fast. Common features such as "fetch the top 10 products by price across all items" or "put shoes and a laptop into the same shopping cart" then require combining hundreds of tables on every query, making both schema design and queries extremely complex.
- **Modern SQL compromise (`JSON` columns):** Modern SQL databases such as PostgreSQL and MySQL support placing a **`JSON`-typed column** inside a table (`id`, `name`, `price`, `options_json`), letting per-product variable attributes live freely inside that cell like a document.
- **Why teams still adopt NoSQL separately:** Beyond schema flexibility, horizontal write scaling — splitting data across multiple servers so they can absorb writes concurrently — is much easier in NoSQL than in SQL.

## Data unit terminology: field, record, table, and schema

### What is a record?

A **record** means **one individual item of data** stored in a database. Compared to an Excel spreadsheet, one entire **horizontal row** is a single record.

- **SQL (`users` table):** One complete horizontal row containing one user's information (`id: 1`, `name: "Kim Cheolsu"`, `email: "kim@..."`).
- **NoSQL (document store):** One JSON document containing one product's information (`{ "sku": "sneaker-42", "size": 42, "colors": ["red", "black"] }`).

**Related terms side by side**

| Excel analogy | SQL (relational DB) | NoSQL (document DB) | Meaning |
|---|---|---|---|
| Sheet | Table | Collection | Large container grouping data together |
| **Horizontal row** | **Row / Record** | **Document / Record** | **One individual data entry** |
| Vertical header/column | Column / Field | Field | An attribute of the data (name, price, etc.) |

### How data stacks from small to large

1. **Field / Column:** One cell of data (for example, name or email).
2. **Record / Row:** One data entry made of multiple fields arranged horizontally (for example, one user's information).
3. **Table:** One grid formed by records stacked vertically (for example, `users`).
4. **Database:** The overall store holding multiple tables (`users`, `orders`, and so on).

*(Because fields combine to form one row, a field is a smaller unit than a record.)*

### Where schema fits

A schema is not so much a container holding data as a **blueprint describing which fields belong in tables and how tables connect to one another**.

- **Conceptual meaning:** The **blueprint** defining all rules for fields, tables, and relationships (structure rather than the data itself).
- **Meaning in concrete DB products:** In some SQL databases such as PostgreSQL and Oracle, the term "schema" also refers to a **folder-like namespace** inside a database that groups tables by topic. In that usage, the hierarchy runs `Field → Record → Table → Schema → Database`.

## Search engines and inverted indexes

To make **text search** in an online store both fast and accurate, systems add a dedicated search engine (such as Elasticsearch or OpenSearch) alongside existing databases.

### Why not search with SQL directly?

When a user types free text such as `"red running shoes"` into a search bar, SQL has to search with a query like `WHERE name LIKE '%red%'`, which runs into three limits:

- **Slow speed:** A pattern with `%` on both sides forces the database to scan millions of rows from start to finish.
- **Weak search quality:** It cannot rank which matching results are more relevant.
- **No language processing:** It cannot correct typos or connect singular and plural forms (such as `"shoe"` and `"shoes"`) or synonyms.

### What is an inverted index?

An **inverted index** works just like the index at the back of a book: it pre-organizes, for every word, the list of documents that contain that word.

Ordinary databases store data in the direction **document (row) → contents (words)**. An inverted index flips that direction ("inverted") to store **word → list of documents**.

**Worked example**

Suppose the original product data is:

- **Document 1:** Nike red running shoes
- **Document 2:** Adidas blue running shoes
- **Document 3:** red short-sleeve T-shirt

The search engine breaks these texts into words ahead of time and builds an **inverted index table**:

| Word (keyword) | Documents containing that word |
|---|---|
| **red** | Document 1, Document 3 |
| **running shoes** | Document 1, Document 2 |
| **Nike** | Document 1 |
| **blue** | Document 2 |

Now when a user searches for `"red running shoes"`, instead of scanning millions of products, the engine looks up the `red` list (1, 3) and the `running shoes` list (1, 2) and immediately finds their common entry, `Document 1`. On top of that, it adds typo tolerance, morphological analysis (reducing `"shoes"` to `"shoe"`), and relevance scoring to improve search quality.

<div data-figure="dev-inverted" data-module="fig-dev-day04"></div>

### Architectural key points

- **Change stream (SQL → search index):** Whenever a new product is registered or its name changes, the application server does not have to write separately to the search engine every time. Instead, changes from the primary database flow through a stream so the search engine updates automatically.
- **A derived copy, not the source of truth:** The search index is a copy built for fast search, not the authoritative dataset. If the search engine fails, the inverted index can be rebuilt at any time from the primary database.
- **Complete multi-store division of labor:** Combining SQL (joins and transactions), a document store (flexible schemas), a key-value store (fast scaling), and a search engine (inverted indexes) lets each system focus on what it does best so the architecture gains every advantage at once.
