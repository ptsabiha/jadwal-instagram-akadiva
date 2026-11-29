#!/bin/sh
# Satu reels Akadiva gaya "Tanya Cepat" (konten.json berisi "format": "cepat") + Suara Ridwan, sampai <folder>/reel.mp4.
#   sh _reels/buat-reel-cepat.sh "<folder reels>"
# Dipanggil buat-reel.sh kalau formatnya "cepat". Hasil sama dengan papan kapur: reel.mp4, sampul.jpg, subtitle.srt, cek.txt, vo/.
set -e
REEL=$(cd "$1" && pwd)
HERE=$(cd "$(dirname "$0")" && pwd); TPL="$HERE/cetakan-cepat"; KERJA="$TPL/_kerja"
REPO=$(cd "$HERE/.." && pwd)
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*)
  LIB=${LIB:-/c/Users/HEGARMANAH/lemo-opuscar}
  M="/d/PT SABIHA-Ammar/9 Operasional dan Cadangan/Suara Ridwan/mesin"
  SUARA_PY=${SUARA_PY:-$M/venv/Scripts/python.exe}; SUARA_CK=${SUARA_CK:-$M/checkpoints_v2/converter}; export PYTHONUTF8=1
  # di laptop sidik suara terbuka hanya di folder Konten Carousel (di repo ini terenkripsi, dibuka oleh GitHub Actions)
  [ -f "$REPO/_suara-ridwan/sidik/ridwan.pth" ] || SUARA_SKRIP=${SUARA_SKRIP:-/d/PT SABIHA-Ammar/2 Akadiva/Konten Carousel/_suara-ridwan/suara_ridwan.py} ;;
esac
SUARA_SKRIP=${SUARA_SKRIP:-$REPO/_suara-ridwan/suara_ridwan.py}
LIB=${LIB:-$HOME/lemo-opuscar}; export LIB SUARA_CK
PY="$LIB/.venv/bin/python"; [ -x "$PY" ] || PY="$LIB/.venv/Scripts/python.exe"
SIZE=1080x1920; FPS=30
[ -f "$LIB/core/render/video.mjs" ] || { echo "GAGAL: pustaka film tidak ada di $LIB"; exit 1; }
CEK="$REEL/cek.txt"; : > "$CEK"
log() { echo "$*"; echo "$*" >> "$CEK"; }

log "== $(basename "$REEL") (Tanya Cepat)"
"$PY" "$HERE/cek_konten.py" "$REEL/konten.json" | tee -a "$CEK"

# 1. narasi Suara Ridwan, satu kalimat per adegan (dipakai ulang kalau naskah tidak berubah)
SIG=$("$PY" -c "import json,hashlib,sys;print(hashlib.md5(json.dumps(json.load(open(sys.argv[1],encoding='utf-8'))['adegan'],sort_keys=True).encode()).hexdigest())" "$REEL/konten.json")
if [ "$(cat "$REEL/vo/.sig" 2>/dev/null)" != "$SIG" ]; then
  if [ -n "${TANPA_SUARA:-}" ]; then
    log "-- TANPA_SUARA: narasi dilewati (hanya untuk uji tampilan)"; rm -rf "$REEL/vo"; mkdir -p "$REEL/vo"; echo '{}' > "$REEL/vo/dur.json"
  else
    [ -n "${SUARA_PY:-}" ] || { echo "GAGAL: SUARA_PY kosong"; exit 1; }
    log "-- membuat narasi Suara Ridwan"
    "$PY" -c "import json,sys;K=json.load(open(sys.argv[1],encoding='utf-8'));json.dump([{k:v for k,v in a.items() if k in ('id','text','say_ridwan','kunci','rate')} for a in K['adegan']],open(sys.argv[2],'w',encoding='utf-8'),ensure_ascii=False,indent=1)" "$REEL/konten.json" "$REEL/lines.json"
    rm -rf "$REEL/vo"; "$SUARA_PY" "$SUARA_SKRIP" narasi "$REEL/lines.json" "$REEL/vo" 2>&1 | grep -E "^n[0-9]+ |PERINGATAN|Error" | tee -a "$CEK"
    [ -f "$REEL/vo/dur.json" ] || { log "GAGAL: Suara Ridwan tidak terbentuk"; exit 1; }
  fi
  echo "$SIG" > "$REEL/vo/.sig"
fi

# 2. folder kerja di dalam cetakan (halaman hanya bisa membaca berkas di folder proyeknya)
rm -rf "$KERJA"; mkdir -p "$KERJA"; cp "$REEL/konten.json" "$KERJA/"; cp -r "$REEL/vo" "$KERJA/vo"
cd "$LIB"
node core/render/events.mjs "$TPL" --size $SIZE --q "kerja=_kerja" --out "$KERJA/events.json" 2>&1 | grep -E "^events|rror" | tee -a "$CEK"

# 3. suara: narasi + ketukan pelan, tanpa musik
KERJA_DIR="$KERJA" "$PY" "$TPL/audio.py" 2>&1 | tail -1 | tee -a "$CEK"

# 4. gambar, lalu gabung dengan suara
node core/render/video.mjs "$TPL" --fps $FPS --size $SIZE --workers ${WORKERS:=3} --q "kerja=_kerja" --out "$KERJA/video.mp4" 2>&1 | grep -E "^done|rror" || true
[ -f "$KERJA/video.mp4" ] || { log "GAGAL: render gambar"; exit 1; }
ffmpeg -v error -y -i "$KERJA/video.mp4" -i "$KERJA/mix.wav" -map 0:v:0 -map 1:a:0 -c:v libx264 -preset medium -crf 23 -maxrate 6M -bufsize 12M -pix_fmt yuv420p -r $FPS -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 128k -ar 48000 -shortest -movflags +faststart "$REEL/reel.mp4" || { log "GAGAL: menggabung suara"; exit 1; }

# 5. sampul = frame pertama (pertanyaannya sudah terbaca), subtitle dari naskah, pemeriksaan akhir
echo "0" > "$REEL/sampul-detik.txt"
node core/render/still.mjs "$TPL" 0 --size $SIZE --q "kerja=_kerja&sampul" --out "$KERJA" --prefix sampul_ > /dev/null 2>&1 && cp "$KERJA/sampul_0.jpg" "$REEL/sampul.jpg" \
  || { log "GAGAL: sampul tidak bisa dibuat"; exit 1; }
"$PY" - "$KERJA/events.json" "$REEL/konten.json" "$REEL/vo/dur.json" "$REEL/subtitle.srt" <<'PYEOF'
import json, sys
E = json.load(open(sys.argv[1], encoding='utf-8')); K = json.load(open(sys.argv[2], encoding='utf-8')); D = json.load(open(sys.argv[3]))
vo = sorted((e for e in E['ev'] if e['type'] == 'vo'), key=lambda e: e['t']); txt = {a['id']: a['text'] for a in K['adegan']}
f = lambda s: (lambda ms: f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}")(int(round(max(0, s) * 1000)))
out = [f"{k + 1}\n{f(e['t'])} --> {f(min(E['dur'], e['t'] + D.get(e['id'], 2)))}\n{txt[e['id']]}\n" for k, e in enumerate(vo)]
open(sys.argv[4], 'w', encoding='utf-8').write('\n'.join(out))
PYEOF
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$REEL/reel.mp4")
MB=$(du -m "$REEL/reel.mp4" | cut -f1)
BLACK=$(ffmpeg -hide_banner -i "$REEL/reel.mp4" -vf blackdetect=d=0.3:pix_th=0.05 -an -f null - 2>&1 | grep -c black_start || true)
LUFS=$(ffmpeg -hide_banner -i "$REEL/reel.mp4" -af ebur128 -vn -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}')
log "durasi ${DUR}s, ${MB} MB, frame hitam: $BLACK, suara $LUFS LUFS"
[ "$BLACK" = 0 ] || { log "GAGAL: ada frame hitam"; exit 1; }
"$PY" -c "import sys; d=float(sys.argv[1]); sys.exit(0 if 8 <= d <= 40 else 1)" "$DUR" || { log "GAGAL: durasi di luar 8–40 detik"; exit 1; }
[ "$MB" -le 90 ] || { log "GAGAL: berkas lebih dari 90 MB"; exit 1; }
log "SIAP: $REEL/reel.mp4"
