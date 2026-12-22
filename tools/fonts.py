"""Cuts the Japanese display face down to the characters the game writes: python3 tools/fonts.py <full.woff2>."""
import glob, subprocess, sys
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob('src/*.js') + ['index.html'])
chars = ''.join(sorted({c for c in text if '\u3000' <= c <= '\u9fff' or '\uff00' <= c <= '\uffef'} | {chr(c) for c in range(0x30a0, 0x3100)} | {'…'}))
subprocess.run(['pyftsubset', sys.argv[1], f'--text={chars}', '--flavor=woff2', '--output-file=public/fonts/dela-jp.woff2'], check=True)
print(len(chars), 'characters')
