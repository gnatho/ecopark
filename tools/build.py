"""Compile handouts to a single, file:// friendly data file. Record only missing clips."""
from pathlib import Path
from datetime import date
import argparse
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
AUDIO = DOCS / "audio"

def key(line):
    return hashlib.sha256(line.strip().lower().encode()).hexdigest()[:16]

def read_handout(path):
    lines = path.read_text(encoding="utf-8-sig").splitlines()
    tag, title, en, *more = lines[0].split("|")
    groups = []
    for i, row in enumerate(lines[1:], 2):
        if not row.strip():
            continue
        if row.startswith("#"):
            zh, sub = row[1:].split("|")
            groups.append(dict(zh=zh, en=sub, lines=[]))
            continue
        cols = [s.strip() for s in row.split("|")]
        if not groups or not 2 <= len(cols) <= 4 or not all(cols[:2]):
            raise ValueError(f"{path}:{i} invalid entry")
        text, zh, note, role = (cols + ["", ""])[:4]
        line = dict(en=text, zh=zh, id=key(text))
        if note:
            line['note'] = note
        if role:
            line['role'] = role
        groups[-1]['lines'].append(line)
    if not groups or any(not g['lines'] for g in groups):
        raise ValueError(f"{path} missing section or lines")
    book = dict(id=path.stem, tag=tag, title=title, en=en, speech=more[0] if more else "", groups=groups)
    if len(more)>1 and more[1]:
        book['classDate'] = date.fromisoformat(more[1]).isoformat()
    return book

def get_data():
    return {s:[read_handout(p) for p in sorted((ROOT / s).glob("*.txt"))] for s in ("lessons","speeches")}

def get_clips(data):
    return {line["id"]:line["en"] for part in data.values() for book in part
            for section in book["groups"] for line in section["lines"]}

def write_audio(path, samples, sr):
    import soundfile as sf
    import numpy as np
    if sr != 24000 or len(samples) < sr*.3 or not np.isfinite(samples).all() or abs(samples).max() < .08:
        raise ValueError(f"Check waveform for {path}")
    tmp = path.with_suffix(".tmp")
    sf.write(tmp,samples,sr,format="MP3",compression_level=.18,bitrate_mode="VARIABLE")
    tmp.replace(path)

def phonemes(tokenizer, text):
    text = text.replace('400,000','four hundred thousand').replace('600','six hundred')
    ph = tokenizer.phonemize(text if text[-1] in '!?.,' else text+'.', 'en-us')
    substitutions = {
        'kʃəŋʃˈæn':'ʃjˈʊŋ ʃˌɑːn', 'tʃˈæŋʒaɪ':'tʃˈɑːŋ dʒˌɜː', 'ʃˈæŋksi':'ʃˌɑːnʃˈiː',
        'jˈuːɹɛnsi':'jˌuː ɹˈɛn sˌɪ','ɡjˈuːoʊ':'ɡwˈoʊ','ʒjˌuːoʊtˈɛŋ':'dʒwˌɔː tˈəŋ',
        'ʃˈɛnɑːŋ':'ʃˈɛn nˌʊŋ','ʃˈæŋdæŋ':'ʃˈɑːŋ dˌɑːŋ', 'ɚɹ':'əɹ', 'ɹɹ':'ɹ',
        'ɪnðə':'ɪn ðə','ʌvðə':'əv ðə',' ʌv ':' əv ','ˈɔːɾʌm':'ˈɔːɾəm','wˈɪnw':'wˈɪn w',
        'diːtˈeɪld':'dˈiːteɪld','ˈiːkoʊp':'ˈiːkoʊ p','ɪnˌɔːɾʌm':'ɪn ˈɔːɾəm',
        'ɛkskjˈuːs mˌiː':'ɪkskjˈuːz mˌiː', 'wˌɛɹ ɪz ˌaʊɚ':'wˈɛɹ ˌɪz aʊɚ',
    }
    for a,b in substitutions.items():
        ph = ph.replace(a,b)
    return re.sub('ˈɜː(?!ɹ)', 'ˈɜːɹ', ph)

def record(clips, model_dir):
    from kokoro_onnx import Kokoro
    import onnxruntime as rt
    import numpy as np
    opts=rt.SessionOptions()
    opts.intra_op_num_threads=5
    session = rt.InferenceSession(str(model_dir/'model.onnx'),sess_options=opts,providers=['CPUExecutionProvider'])
    voice = Kokoro.from_session(session,str(model_dir/'voices.bin'))
    for i,(cid,en) in enumerate(clips.items(),1):
        ph=phonemes(voice.tokenizer,en)
        print(f"{i}/{len(clips)} {cid} {en}   {ph}", flush=True)
        pace={'Know':.89,'Meet':1.0}.get(en,.96 if len(en.split())>3 else .93)
        x,sr=voice.create(ph,voice='af_heart',speed=pace,is_phonemes=True,trim=False)
        active = np.flatnonzero(abs(x)>.0015)
        x=x[max(0,active[0]-2250):active[-1]+4400].copy()
        x[:240] *= np.linspace(0,1,240)
        x[-240:] *= np.linspace(1,0,240)
        x *= min(.85/abs(x).max(),.139/np.sqrt(np.mean(x[abs(x)>.01]**2)))
        write_audio(AUDIO/(cid+'.mp3'),np.pad(x,(800,1600)),sr)

def main():
    arg = argparse.ArgumentParser()
    arg.add_argument('--model-dir', type=Path, help="Local folder containing model.onnx and voices.bin")
    arg.add_argument('--check', action='store_true')
    arg.add_argument('--redo', action='append', default=[], help="Exact English line to re-record")
    args=arg.parse_args()
    data = get_data()
    clips = get_clips(data)
    AUDIO.mkdir(parents=True,exist_ok=True)
    pending={k:en for k,en in clips.items() if not (AUDIO/(k+'.mp3')).exists() or en in args.redo}
    if pending:
        if not args.model_dir or args.check:
            raise SystemExit(f'{len(pending)} missing or requested recordings. Run with --model-dir.')
        record(pending,args.model_dir)
    for page in data['lessons']:
        if page['speech'] and not any(s['id']==page['speech'] for s in data['speeches']):
            raise ValueError('Missing linked speech in '+page['id'])
    target=DOCS/'content.js'
    content='window.COURSE='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n'
    if args.check:
        if target.read_text(encoding='utf8')!=content:
            raise SystemExit('Rebuild content.js')
    else:
        target.write_text(content,encoding='utf8')
    print(f"{len(data['lessons'])} handouts, {len(data['speeches'])} speeches, {len(clips)} different recordings.")

if __name__ == "__main__":
    main()
