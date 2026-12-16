"""Export the ten in-game effects from the supplied USA Game Boy Color ROM."""
from pathlib import Path
import struct
import sys
import wave

rom = Path(sys.argv[1]).read_bytes()
if rom[0x134:0x143] != b'CANNON FODDBCFE':
    raise ValueError('Expected the Cannon Fodder USA GBC cartridge')
directory = Path(__file__).parent


def effect(index, name):
    address, count, bank = struct.unpack_from('<HHB', rom, 0xB8000 + index * 5)
    start = (bank - 1) * 0x4000 + address
    samples = bytearray()
    # Each timer update streams sixteen bytes to the 32-sample wave channel.
    # A 7x header substitutes silence for this block and the next N updates.
    for pos in range(start, start + 16 * count, 16):
        block = rom[pos:pos+16]
        if block[0] >> 4 == 7:
            samples.extend([8] * (32 * (1 + block[1])))
        else:
            for byte in block:
                samples.extend((byte >> 4, byte & 15))
    with wave.open(str(directory / (name + '.wav')), 'wb') as clip:
        clip.setparams((1, 2, 8192, 0, 'NONE', 'NONE'))
        clip.writeframes(b''.join(struct.pack('<h', (s-8) * 4096) for s in samples))
    print(index, name, len(samples) / 8192)


effect(13, 'player-shot')
effect(17, 'enemy-shot')
# The death handler chooses from eight offsets into the five-byte sample table.
for n, offset in enumerate(struct.unpack_from('<8H', rom, 0x3DCB2D)):
    effect(offset // 5, f'scream-{n + 1}')
