# Security Specification — Yemen Menu

## 1. Data Invariants
1. Every menu item, order, and invoice MUST belong to an existing parent `restaurants/{restaurantId}` document and have `restaurantId` strictly matching the path parameter.
2. Customer orders can ONLY be created for restaurants whose `status == "نشط"` and always start with `status == "جديد"`.
3. Restaurant credentials (`passwordHash`, `salt`) are isolated in `restaurants/{restaurantId}/private/auth` and never stored on the public `restaurants/{restaurantId}` document.
4. Phone uniqueness is enforced via `phoneIndex/{phone}` preventing duplicate registrations.
5. Every string, number, and array field enforces strict type, key allowlisting (`hasAll` / `hasOnly`), and upper size limits.
6. Immutable fields (`id`, `restaurantId`, `createdAt`) cannot be modified on update; `updatedAt` must match `request.time`.

## 2. Dirty Dozen Payloads (Must All Be Denied)
1. Shadow field injection (`isAdmin: true`) on `restaurants` create.
2. Cross-tenant `restaurantId` mismatch on `menu` create.
3. Invalid `status: "نشط"` transition directly via customer order create (`status: "تم"`).
4. Order creation against a `pending` (unapproved) restaurant.
5. Oversized 1.5MB string injection in `menu.name` or `invoice.note`.
6. Modifying `createdAt` or `id` on restaurant update.
7. Overwriting `phoneIndex/{phone}` when it already exists.
8. Empty `items` array on `orders` create.
9. Negative `price` on `menu` create or negative `total` on `orders` create.
10. Unbounded extra keys (`affectedKeys`) during `orders` status update.
11. Attempting to `list` `restaurants/{restaurantId}/private`.
12. Invalid `restaurantId` containing path-breaking characters (`../admin`).
