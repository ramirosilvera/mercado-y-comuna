"""Genera las voces del juego (arte/voz) a partir de data/voces.json. Se corre a mano; el juego lleva los MP3 ya hechos.
  python tools/voces.py <carpeta de kokoro-multi-lang-v1_0> [prefijo de frase]
  python tools/voces.py <carpeta de kokoro> facciones <salida> [prefijo]   (las de voces-facciones.json)
  python tools/voces.py <carpeta de kokoro> tropas <salida> [prefijo]      (las de voces-tropas.json)
Voz: Kokoro-82M (Apache 2.0), https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
Necesita: pip install piper-tts numpy  (de ahí salen onnxruntime y el paso de texto a fonemas) y ffmpeg."""
import json, os, re, subprocess, sys
import numpy as np, onnxruntime as ort
try: from piper_tts.phonemize_espeak import EspeakPhonemizer
except ImportError: from piper.phonemize_espeak import EspeakPhonemizer

K, solo = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ''
OUT, SR = 'arte/voz', 24000
D = json.load(open('data/voces.json', encoding='utf-8'))
# Elvira y Anselmo: lo que dicen está en campana.json (misma regla que DICHOS en src/campana.ts).
C = json.load(open('data/campana.json', encoding='utf-8')); COMUNA = [k['civ'] for k in C['campanas']['comuna']['capitulos']]
for k in (k for b in C['campanas'].values() for k in b['capitulos']):
    c = k['civ']
    for q, t in {'intro': k['intro'], **C['tarjetas'][c], 'cierre': k['cierre']}.items():
        D['frases'][f'c-{c}-{q}'] = ['anselmo' if (c in COMUNA) != (q in ('precio', 'critica', 'cierre')) else 'elvira', t]
QUIEN = {'mercado': 'elvira', 'comuna': 'anselmo'}
for b, otro in (('mercado', 'comuna'), ('comuna', 'mercado')):
    F_ = C['campanas'][b]['final']; D['frases'][f'c-final_{b}-intro'] = [QUIEN[b], F_['intro']]; D['frases'][f'c-final_{b}-cierre'] = [QUIEN[otro], F_['cierre']]
for i, (b, t) in enumerate(C['mesa']['dichos']): D['frases'][f'c-mesa-{i + 1}'] = [QUIEN[b], t]
# Las escenas actuadas: c-esc-<facción>-<momento>-<toma>.
for c, ms in json.load(open('data/escenas.json', encoding='utf-8')).items():
    if c == 'nota': continue
    for m, g in ms.items():
        for i, t in enumerate(g['tomas']): D['frases'][f'c-esc-{c}-{m}-{i + 1}'] = [QUIEN[t['dice']], t['texto']]
o = ort.SessionOptions(); o.intra_op_num_threads = int(os.environ.get('HILOS', 4))
S = ort.InferenceSession(f'{K}/model.onnx', o)
meta = S.get_modelmeta().custom_metadata_map
ID = {n: int(i) for n, i in (p.split('->') for p in meta['speaker2id'].split(','))}
T = {l.rstrip('\n').rsplit(' ', 1)[0]: int(l.rsplit(' ', 1)[1]) for l in open(f'{K}/tokens.txt', encoding='utf-8')}
V = np.fromfile(f'{K}/voices.bin', dtype=np.float32).reshape(len(ID), -1, 256)
F = EspeakPhonemizer()

def fonemas(t):
    s = ''.join(''.join(f) for f in F.phonemize('es-419', t))
    # Rioplatense: «ll» e «y» suenan «sh».
    s = s.replace('ɟʝ', 'ʃ').replace('ʝ', 'ʃ').replace('ʎ', 'ʃ').replace('jj', 'ʃ')
    # «había» no es «avilla»: sin la i que espeak mete en el medio.
    s = s.replace('ʲ', '')
    return re.sub(r'\s+', ' ', s).strip()

def decir(quien, t):
    h, f = D['hablantes'][quien], fonemas(t)
    falta = {c for c in f if c not in T}
    if falta: print('  sin sonido para', falta, 'en', f)
    ids = [T[c] for c in f if c in T]
    estilo = sum(p * V[ID[n]][len(ids)] for n, p in h['mezcla'].items())[None].astype(np.float32)
    x = {'tokens': np.array([[0, *ids, 0]], np.int64), 'style': estilo, 'speed': np.array([h['ritmo'] / h['tono']], np.float32)}
    d = S.run(None, {i.name: x[i.name] for i in S.get_inputs()})[0].ravel()
    u = np.where(np.abs(d) > np.abs(d).max() * 0.02)[0]
    return d[max(0, u[0] - 360):u[-1] + 1440], f

def coro(voces, t):
    """La misma frase dicha por varios, apenas corridos entre sí, como un grupo de verdad."""
    partes, f = [], ''
    for i, q in enumerate(voces):
        d, f = decir(q, t); d = np.interp(np.arange(0, len(d), D['hablantes'][q]['tono']), np.arange(len(d)), d)
        partes.append((d / (np.abs(d).max() + 1e-6) * [1, .85, .8, .7][i % 4], int(SR * [0, .028, .046, .07][i % 4])))
    m = np.zeros(max(len(d) + n for d, n in partes), np.float32)
    for d, n in partes: m[n:n + len(d)] += d
    return m, f

if __name__ == '__main__':
    todas, FAC = {**D['frases'], **D.get('muestra', {})}, None
    if solo == 'facciones':
        OUT, solo = sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else ''
        FAC = json.load(open('data/voces-facciones.json', encoding='utf-8'))
        for c, hs in FAC['hablantes'].items():
            D['hablantes'].update({f'{c}.{q}': h for q, h in hs.items()}); D['hablantes'][f'{c}.coro'] = {'tono': 1}
        comunes = {k: v for k, v in D['frases'].items() if k.startswith('trabajador-') and k.split('-')[1] in FAC['tambien']}
        todas = {f'{c}.{k}': [f'{c}.{q}', t] for c, fs in FAC['frases'].items() for k, (q, t) in {**fs, **comunes}.items()}
        todas.update({f'{c}.rival-{k}': [f'{c}.tropa', t] for c, fs in FAC['rival'].items() for k, t in fs.items()})
    if solo == 'tropas':
        OUT, solo = sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else ''
        FAC, TR, todas = json.load(open('data/voces-facciones.json', encoding='utf-8'))['hablantes'], json.load(open('data/voces-tropas.json', encoding='utf-8')), {}
        for c, us in TR['frases'].items():
            D['hablantes'].update({f'{c}.{q}': h for q, h in FAC[c].items()}); D['hablantes'][f'{c}.coro'] = {'tono': 1}; m, b = TR['matiz'], FAC[c]['tropa']
            for u, h in TR['hablantes'].items():
                mz = {n: p * (1 - m) for n, p in h['mezcla'].items()}
                for n, p in (FAC[c]['trabajadora'] if u == 'tirador' else b)['mezcla'].items(): mz[n] = mz.get(n, 0) + p * m
                D['hablantes'][f'{c}.{u}'] = {'mezcla': mz, 'ritmo': h['ritmo'] * (1 + (b['ritmo'] - 1.06) * 0.6), 'tono': h['tono'] * (1 + (b['tono'] - 0.96) * 0.4)}
                for k, t in us[u].items(): todas[f'{c}.{u}-{k}'] = [f'{c}.{"coro" if t[0] == "*" else u}', t.lstrip('*')]
    os.makedirs(OUT, exist_ok=True); total = 0
    for k, (quien, t) in todas.items():
        if not (k in solo.split(',') if ',' in solo else k.startswith(solo)): continue
        if quien.endswith('.coro'):
            c = quien[:-5]; propia = k.rsplit('-', 2)[0]; d, f = coro([propia if propia in D['hablantes'] else f'{c}.tropa', f'{c}.trabajadora', f'{c}.trabajador', 'milicia'], t)
        else: d, f = decir(quien, t)
        # El tono se corre cambiando la velocidad de lectura; el ritmo ya lo compensa. Todas quedan al mismo volumen.
        sr = round(SR * D['hablantes'][quien]['tono'])
        fil = f'asetrate={sr},aresample=24000,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=4:release=80,apad=pad_dur=0.05'
        crudo = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-af', fil, '-f', 'f32le', '-'], input=d.astype(np.float32).tobytes(), stdout=subprocess.PIPE, check=True).stdout
        x = np.frombuffer(crudo, np.float32); fuerte = np.abs(x) > np.abs(x).max() * 0.1
        x = x * 0.13 / np.sqrt((x[fuerte] ** 2).mean()); x = np.tanh(x * 1.0 / 0.95) * 0.95
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', f'{OUT}/{k}.mp3'], input=x.astype(np.float32).tobytes(), check=True)
        n = os.path.getsize(f'{OUT}/{k}.mp3'); total += n
        print(f'{k:22} {len(x) / 24000:.2f} s {n // 1024:3} KB  {f}')
    print(total // 1024, 'KB')
