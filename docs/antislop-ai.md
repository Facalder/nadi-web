# Pedoman Anti-Slop AI (`nadi-web`)

Dokumen ini melengkapi `docs/design-spec.md` untuk menjaga kualitas UI agar terasa dirancang sengaja, bukan template AI generik.

## Larangan Keras

1. **Copywriting & Klaim:** Dilarang memakai karakter em dash (`—`), buzzword (_AI Powered_, _Revolutionary_, _Seamless_), angka/statistik fiktif, atau testimoni palsu.
2. **Dekorasi Tanpa Fungsi:** Dilarang memakai gradient biru-ungu default, bola cahaya blur, background grid/dot dekoratif, ikon sparkle/robot sebagai hiasan fitur, pill badge _"New / Beta"_ tanpa status nyata, atau panah (`→`) di setiap tombol.
3. **Kontrol Mati & Happy-Path Only:** Setiap tombol atau tautan wajib bekerja nyata; setiap tampilan data wajib menyediakan **Empty State**, **Loading State**, dan **Error State** yang jelas.
4. **Kode Bersih:** Dilarang `transition-all`, tag `<hr>`, elipsis ASCII `...` (gunakan `…`), atau modifikasi CSS via script patch eksternal.
