"""Copy the two animation archives and extract only RIFF audio from Screen Antics."""
from pathlib import Path
import re
import shutil
import sys

source = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1]
for name in ['RESOURCE.MAP', 'RESOURCE.001']:
    shutil.copyfile(source / name, output / name)

binary = (source / 'SCRANTIC.SCR').read_bytes()
sounds = [int(n) for n in re.findall(rb'WAVESFX(\d+)', binary)]
clips = [m.start() for m in re.finditer(b'RIFF', binary)]
assert len(sounds) == len(clips) == 23
with (output / 'sounds.bin').open('wb') as f:
    for number, start in zip(sounds, clips):
        length = int.from_bytes(binary[start+4:start+8], 'little') + 8
        assert binary[start+8:start+12] == b'WAVE'
        f.write(bytes([number]))
        f.write(binary[start:start+length])
