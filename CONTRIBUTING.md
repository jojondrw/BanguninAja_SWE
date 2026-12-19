# Alur Kontribusi

Semua perubahan ke `main` lewat branch dan pull request. `main` harus selalu
bisa dijalankan.

## 1. Ambil tugas

Ambil tugas dari tabel sisa pekerjaan di `PROJECT_HANDOFF.md` (bagian 5), lalu
kabari tim di grup supaya anggota lain tahu siapa mengerjakan apa.

## 2. Buat branch

```bash
git switch main
git pull
git switch -c <jenis>/<ringkasan-pendek>
```

Jenis branch mengikuti jenis commit: `feat/`, `fix/`, `docs/`, `test/`,
`chore/`. Contoh: `fix/dropdown-tagihan`, `docs/skenario-acceptance`.

## 3. Commit

Pesan commit memakai format `jenis(cakupan): ringkasan`, misalnya
`fix(billing): hitung ulang sisa piutang`. Badan commit menjelaskan alasannya.
Satu commit untuk satu perubahan yang utuh.

## 4. Buka pull request

```bash
git push -u origin <nama-branch>
```

Buka PR ke `main`, isi template, dan pilih satu anggota lain sebagai reviewer.

## 5. Review

Reviewer membaca perubahan, menjalankan langkah cek di PR, lalu memilih
**Approve** atau **Request changes** dengan komentar yang jelas.

`main` dilindungi: hanya pemilik repo (`jojondrw`) yang bisa mengubahnya, jadi
tidak ada yang bisa push langsung ke `main`. Setelah CI hijau, pemilik repo
menggabung PR dengan **Create a merge commit** supaya batas setiap PR terlihat
di riwayat.

## 6. Konflik

Kalau GitHub menandai PR punya konflik dengan `main`:

```bash
git switch <nama-branch>
git pull origin main
# buka berkas yang ditandai, pilih isi yang benar, hapus penanda <<<<<<< ======= >>>>>>>
git add <berkas>
git commit
git push
```

Kalau ragu isi mana yang benar, tanyakan ke pemilik perubahan lain di
komentar PR sebelum menggabung.
