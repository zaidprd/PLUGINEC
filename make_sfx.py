"""Generate the original KontenKit one-shot effects. Standard library only."""
from pathlib import Path
import math
import random
import struct
import wave

RATE = 48000
DEST = Path(__file__).resolve().parent / "KontenKit-SFX"


def generate(name, duration, seed):
    rng = random.Random(seed)
    phase = low = air = 0
    samples = []
    for n in range(round(RATE * duration)):
        t = n / RATE
        x = t / duration
        noise = rng.uniform(-1, 1)
        low += .035 * (noise - low)
        air += (.13 + .5 * math.sin(math.pi * x)**2) * (noise - air)
        if name == "Tap":
            signal = (air - low) * math.exp(-145*t) + .32 * math.sin(7200*t) * math.exp(-86*t)
            if t > .034:
                signal += .22 * air * math.exp(-120*(t-.034))
        elif name == "Pop":
            phase += math.tau * (250 + 685 * (1 - math.exp(-52*t))) / RATE
            signal = (math.sin(phase) + .12*math.sin(2*phase)) * math.exp(-32*t)
        elif name == "Sweep":
            signal = (low * 1.7 + .24 * air) * math.sin(math.pi * x)**3
        elif name == "Glass":
            signal = sum(a * math.sin(math.tau * f * t) * math.exp(-d*t)
                         for f, a, d in [(1490, 1, 10), (2437, .5, 7), (4051, .22, 18)])
        elif name == "Land":
            phase += math.tau * (61 + 142 * math.exp(-39*t)) / RATE
            signal = math.sin(phase) * math.exp(-15*t) + .54*air*math.exp(-60*t)
        else:
            raise ValueError(name)
        samples.append(signal * min(1, t/.0015, (duration-t)/.018))
    gain = 12000 / max(map(abs, samples))
    with wave.open(str(DEST / (name + ".wav")), "wb") as wav:
        wav.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(b"".join(struct.pack("<h", round(s*gain)) for s in samples))


if __name__ == "__main__":
    DEST.mkdir(exist_ok=True)
    for seed, (name, duration) in enumerate([
        ("Tap", .11), ("Pop", .22), ("Sweep", .62), ("Glass", .86), ("Land", .45)
    ]):
        generate(name, duration, seed)
