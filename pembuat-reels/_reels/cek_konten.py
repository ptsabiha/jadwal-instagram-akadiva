"""Periksa konten.json satu reels sebelum dibuat. Keluar 1 dan sebutkan masalahnya kalau ada yang salah.
usage: python cek_konten.py <folder reels>/konten.json"""
import sys, json, re
K = json.load(open(sys.argv[1], encoding='utf-8')); err = []

def larangan(err):
    semua = json.dumps(K, ensure_ascii=False).lower()
    for w in (r'\brp\.?\s?\d', r'\bharga\b', r'\bharganya\b', r'\bdiskon\b', r'\bpromo\b', r'\bkartu tap\b', r'\bsaldo siswa\b'):
        if re.search(w, semua): err.append(f'dilarang: "{w}" (tanpa harga; fitur yang belum ada tidak boleh disebut)')
    if len(K.get('caption', '')) > 2100: err.append('caption lebih dari 2.100 huruf')

if K.get('format') == 'cepat':                                   # gaya "Tanya Cepat" (cetakan-cepat), sejak 29 Nov 2026
    import os
    for k in ('judul', 'tema', 'adegan', 'caption'):
        if k not in K: err.append(f'kolom "{k}" tidak ada')
    if not err:
        A = K['adegan']
        if not 3 <= len(A) <= 7: err.append(f'"adegan" harus 3–7 (sekarang {len(A)})')
        if [a.get('id') for a in A] != [f'n{i}' for i in range(1, len(A) + 1)]: err.append('id adegan harus n1, n2, ... berurutan')
        if A and A[0].get('jenis', 'kait') != 'kait': err.append('adegan pertama harus "kait" (pertanyaan yang terbaca di frame pertama)')
        if A and A[-1].get('jenis') != 'tutup': err.append('adegan terakhir harus "tutup" (ajakan menjawab di komentar + logo)')
        GAYA = {'tanya-foto', 'chat-wa', 'daftar-animasi'}
        if K.get('gaya') not in GAYA: err.append(f'"gaya" harus salah satu dari: {", ".join(sorted(GAYA))} (dipakai untuk membandingkan gaya mana yang paling efektif)')
        if K.get('gaya') == 'chat-wa' and not any(a.get('jenis') == 'chat' for a in A): err.append('gaya chat-wa butuh minimal satu adegan "chat"')
        if K.get('gaya') == 'daftar-animasi' and K.get('latar'): err.append('gaya daftar-animasi tanpa foto latar (hapus "latar")')
        if K.get('gaya') == 'tanya-foto' and not K.get('latar'): err.append('gaya tanya-foto butuh "latar" (foto di cetakan-cepat/foto/)')
        JENIS = {'kait', 'poin', 'pilihan', 'chat', 'tutup'}
        for a in A:
            j = a.get('jenis', 'poin')
            if j not in JENIS: err.append(f'{a.get("id")}: jenis "{j}" tidak dikenal ({", ".join(sorted(JENIS))})')
            if j == 'chat':
                C = a.get('chat', [])
                if not 2 <= len(C) <= 5: err.append(f'{a.get("id")}: "chat" harus 2–5 pesan')
                for c in C:
                    if c.get('sisi') not in ('kiri', 'kanan'): err.append(f'{a.get("id")}: setiap pesan butuh "sisi": "kiri" atau "kanan"')
                    if not c.get('isi') or len(c['isi']) > 90: err.append(f'{a.get("id")}: isi pesan kosong atau lebih dari 90 huruf')
                    if len(c.get('dari', '')) > 28: err.append(f'{a.get("id")}: nama pengirim lebih dari 28 huruf')
                if len(a.get('ruang', '')) > 26: err.append(f'{a.get("id")}: "ruang" (nama grup) lebih dari 26 huruf')
            for k in (('text',) if j == 'chat' else ('layar', 'text')):
                if not a.get(k): err.append(f'{a.get("id")}: "{k}" kosong')
            baris = str(a.get('layar', '')).replace('*', '').split('\n')
            if len(baris) > 5: err.append(f'{a.get("id")}: layar lebih dari 5 baris')
            for b in baris:
                if len(b) > 20: err.append(f'{a.get("id")}: baris layar "{b}" terlalu panjang ({len(b)} > 20 huruf); pecah dengan \\n')
            if str(a.get('layar', '')).count('*') % 2: err.append(f'{a.get("id")}: tanda * (kata emas) harus berpasangan')
            if len(a.get('text', '')) > 120: err.append(f'{a.get("id")}: kalimat suara terlalu panjang ({len(a["text"])} > 120 huruf)')
            if j == 'pilihan':
                P = a.get('pilihan', [])
                if not 2 <= len(P) <= 3: err.append(f'{a.get("id")}: "pilihan" harus 2–3 jawaban')
                for p in P:
                    if len(p) > 24: err.append(f'{a.get("id")}: pilihan "{p}" terlalu panjang ({len(p)} > 24 huruf)')
        kata = sum(len(a.get('text', '').split()) for a in A)
        if kata > 75: err.append(f'naskah terlalu panjang ({kata} kata > 75): reels cepat harus selesai di bawah ±30 detik')
        if not any(a.get('jenis') == 'pilihan' for a in A) and K.get('kait') in ('B', 'F'):
            err.append('kait B/F (menurut kamu / pilih A atau B) butuh satu adegan "pilihan"')
        if K.get('latar'):
            foto = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cetakan-cepat', 'foto', K['latar'])
            if not os.path.exists(foto): err.append(f'foto latar "{K["latar"]}" tidak ada di cetakan-cepat/foto/')
        if len(K['judul']) > 60: err.append('"judul" lebih dari 60 huruf')
        larangan(err)
    if err: print('KONTEN DITOLAK:\n- ' + '\n- '.join(err)); sys.exit(1)
    print('konten ok (Tanya Cepat):', K['judul'], f'| {len(K["adegan"])} adegan, {sum(len(a["text"].split()) for a in K["adegan"])} kata')
    sys.exit(0)

need =['judul', 'tema', 'tanya', 'salah', 'kunci', 'kepala', 'poin', 'hasil', 'narasi', 'caption']
for k in need:
    if k not in K: err.append(f'kolom "{k}" tidak ada')
if not err:
    PAPAN = re.compile(r"^[A-Za-z0-9 .,:?!'-]+$")                 # glyphs the single-line chalk font has
    def papan(label, t, maks):
        if not PAPAN.match(t): err.append(f'{label} "{t}": hanya huruf, angka, spasi, dan . , : ? ! \' - yang bisa ditulis kapur')
        if len(t) > maks: err.append(f'{label} "{t}" terlalu panjang ({len(t)} > {maks} huruf)')
    if len(K['tanya']) != 2: err.append('"tanya" harus 2 baris: [kata besar, baris kecil]')
    else: papan('tanya[0]', K['tanya'][0], 10); papan('tanya[1]', K['tanya'][1], 18)
    TEMA = {'manajemen sekolah', 'sdm sekolah', 'administrasi sekolah', 'branding sekolah', 'kelembagaan yayasan'}
    if str(K['tema']).strip().lower() not in TEMA: err.append(f'"tema" harus salah satu dari: {", ".join(sorted(TEMA))} (dipakai di sampul)')
    if len(K['judul']) > 42: err.append(f'"judul" terlalu panjang untuk sampul ({len(K["judul"])} > 42 huruf)')
    papan('judul', K['judul'], 42)
    papan('salah', K['salah'], 18); papan('kunci', K['kunci'], 9); papan('kepala', K['kepala'], 22); papan('hasil', K['hasil'], 16)
    if len(K['poin']) != 4: err.append('"poin" harus tepat 4 baris')
    for i, p in enumerate(K['poin']):
        papan(f'poin[{i}][0]', p[0], 24); papan(f'poin[{i}][1]', p[1], 28)
        if not p[0].startswith(f'{i + 1}. '): err.append(f'poin[{i}][0] harus diawali "{i + 1}. "')
    ids = [l.get('id') for l in K['narasi']]
    if ids != [f'n{i}' for i in range(1, 12)]: err.append('"narasi" harus 11 kalimat berurutan n1..n11')
    for l in K['narasi']:
        if len(l.get('text', '')) > 110: err.append(f"{l['id']} terlalu panjang untuk satu napas ({len(l['text'])} huruf)")
    n11 = K['narasi'][-1]['text'].lower() if K['narasi'] else ''
    if 'akadiva' not in n11 or 'sabiha' not in n11: err.append('n11 (penutup) harus menyebut Akadiva dan SABIHA Edu')
    semua = json.dumps(K, ensure_ascii=False).lower()
    for w in (r'\brp\.?\s?\d', r'\bharga\b', r'\bharganya\b', r'\bdiskon\b', r'\bpromo\b', r'\bkartu tap\b', r'\bsaldo siswa\b'):
        if re.search(w, semua): err.append(f'dilarang: "{w}" (tanpa harga; fitur yang belum ada tidak boleh disebut)')
    if len(K['caption']) > 2100: err.append('caption lebih dari 2.100 huruf')
if err: print('KONTEN DITOLAK:\n- ' + '\n- '.join(err)); sys.exit(1)
print('konten ok:', K['judul'])
