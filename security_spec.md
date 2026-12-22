# Security Specification — Aset Dapur MBG

## Access Model
Sesuai permintaan pengguna ("tanpa membuat multi user, jadi hanya siapapun bisa akses aplikasi ini"), aplikasi tidak menerapkan gerbang login/multi-user. Namun, aturan keamanan Firestore tetap menegakkan **integritas skema ketat, validasi tipe, batas ukuran string/angka, regex ID, konsistensi relasional, timestamp server, immutability, dan default-deny catch-all** agar database tetap terlindungi dari payload rusak, injeksi field liar, atau modifikasi log mutasi.

> Catatan: Pengguna disarankan meninjau kembali dan mempertimbangkan penambahan autentikasi apabila tautan aplikasi nantinya dibagikan secara luas ke publik.

## 1. Data Invariants
1. **Default-Deny Catch-All**: Setiap koleksi/path di luar `kitchens`, `assets`, `transfers`, `meta/seed`, dan `test/connection` ditolak.
2. **Validasi ID Path**: Semua operasi single-document (`get`, `create`, `update`, `delete`) memvalidasi `isValidId(docId)` dengan regex `^[a-zA-Z0-9_\-]+$` dan panjang <= 128 karakter.
3. **Referential Integrity**: Dokumen `assets` hanya dapat dibuat jika `kitchenId` valid (dan ada di koleksi `kitchens` atau dibuat bersamaan dalam batch melalui `existsAfter`). Dokumen `transfers` hanya dapat dibuat jika `fromKitchenId != toKitchenId`, kedua dapur ada, dan aset asal ada.
4. **No Shadow Fields**: Setiap `create` memakai `hasAll` dan `hasOnly`; setiap `update` memakai `affectedKeys().hasOnly(...)` dan dibungkus helper `isValid[Entity](incoming())`.
5. **Temporal Integrity**: `createdAt` harus `request.time` saat `create` dan bersifat immutable saat `update`. `updatedAt` harus `request.time` saat `create` dan `update`.
6. **Immutable Transfer Log**: Dokumen `transfers` bersifat append-only (`allow update, delete: if false;`).
7. **Volumetric Bounds**: Semua field string memiliki batas `.size()` yang identik dengan `firebase-blueprint.json`. Nilai numerik dibatasi (`quantity` 0..1000000, `unitPrice` 0..100000000000, `capacity` 0..100000).

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Asset Create**: `{ ..., isVerified: true }` -> ditolak oleh `hasOnly`.
2. **Invalid ID Poisoning**: Membuat dokumen pada `/assets/bad id with spaces!` -> ditolak oleh `isValidId`.
3. **Oversized String Attack**: `name` dengan panjang 500 karakter (> 120) -> ditolak oleh `size() <= 120`.
4. **Invalid Category Enum**: `category: "elektronik_liar"` -> ditolak oleh allowlist enum.
5. **Negative Quantity**: `quantity: -5` -> ditolak oleh `>= 0`.
6. **Client-Spoofed Timestamp**: `createdAt: "2020-01-01T00:00:00Z"` -> ditolak oleh `== request.time`.
7. **Mutate Immutable `createdAt`**: Mengubah `createdAt` saat update aset -> ditolak oleh `incoming().createdAt == existing().createdAt`.
8. **Invalid Date Format**: `acquisitionDate: "21/12/2026"` -> ditolak oleh regex `^\d{4}-\d{2}-\d{2}$`.
9. **Self-Transfer Attack**: `fromKitchenId: "dapur-1", toKitchenId: "dapur-1"` -> ditolak oleh `fromKitchenId != toKitchenId`.
10. **Zero Quantity Transfer**: `transfers` dengan `quantity: 0` -> ditolak oleh `>= 1`.
11. **Tamper Transfer Audit Log**: `updateDoc` atau `deleteDoc` pada `/transfers/{id}` -> ditolak oleh `allow update, delete: if false`.
12. **Write to Unknown Collection**: `setDoc` pada `/secrets/foo` -> ditolak oleh catch-all `allow read, write: if false`.
