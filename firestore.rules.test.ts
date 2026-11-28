/**
 * Security test specification for Yemen Menu Firestore rules.
 * Verifies the 12 Dirty Dozen payloads against rule invariants.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Shadow field on restaurant create',
    path: '/restaurants/rest_1',
    operation: 'create',
    payload: { id: 'rest_1', name: 'Test', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Cross-tenant menu item restaurantId mismatch',
    path: '/restaurants/rest_1/menu/item_1',
    operation: 'create',
    payload: { id: 'item_1', restaurantId: 'rest_2', name: 'Mandi', price: 3500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Order forged with completed status on create',
    path: '/restaurants/rest_1/orders/ord_1',
    operation: 'create',
    payload: { id: 'ord_1', restaurantId: 'rest_1', status: 'تم' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Order submitted to pending restaurant',
    path: '/restaurants/pending_rest/orders/ord_2',
    operation: 'create',
    payload: { id: 'ord_2', restaurantId: 'pending_rest', status: 'جديد' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Oversized string resource poisoning',
    path: '/restaurants/rest_1/menu/item_2',
    operation: 'create',
    payload: { id: 'item_2', restaurantId: 'rest_1', name: 'x'.repeat(2000), price: 1000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Immutable createdAt tampering on restaurant update',
    path: '/restaurants/rest_1',
    operation: 'update',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Duplicate phoneIndex overwrite',
    path: '/phoneIndex/774907728',
    operation: 'create',
    payload: { phone: '774907728', restaurantId: 'rest_2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Empty order items array',
    path: '/restaurants/rest_1/orders/ord_3',
    operation: 'create',
    payload: { id: 'ord_3', restaurantId: 'rest_1', items: [] },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Negative menu item price',
    path: '/restaurants/rest_1/menu/item_3',
    operation: 'create',
    payload: { id: 'item_3', restaurantId: 'rest_1', name: 'Tea', price: -500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Unauthorized total field change on order update',
    path: '/restaurants/rest_1/orders/ord_1',
    operation: 'update',
    payload: { status: 'تم', total: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Listing private credentials subcollection',
    path: '/restaurants/rest_1/private',
    operation: 'list',
    payload: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Invalid path variable ID poisoning',
    path: '/restaurants/invalid..id/menu/item_1',
    operation: 'get',
    payload: null,
    expected: 'PERMISSION_DENIED',
  },
] as const;
