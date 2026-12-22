"""Run with the optional studio environment. No recordings are needed."""

from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from cleanup import RATE, cleanup


def rms(samples):
    return np.sqrt(np.mean(samples.astype(float) ** 2))


with TemporaryDirectory() as directory:
    source = Path(directory) / "source.pcm"
    result = Path(directory) / "clean.pcm"

    def process(samples):
        samples.tofile(source)
        cleanup(source, result)
        y = np.fromfile(result, dtype="<i2")
        assert len(y) == len(samples)
        assert source.read_bytes() == samples.tobytes()
        return y

    assert not process(np.zeros(RATE, dtype="<i2")).any()
    t = np.arange(9 * RATE + 137) / RATE
    bed = np.random.default_rng(42).normal(0, 135, t.shape)
    tone = np.sin(2 * np.pi * 270 * t)
    gain = np.select(
        [t < 1, (t > 2) & (t < 3), (t > 5) & (t < 7), t > 8],
        [800, 8400, 800, 600],
        default=0,
    )
    x = (bed + gain * tone).astype("<i2")
    y = process(x)
    pause = slice(int(RATE * 3.5), int(RATE * 4.7))
    assert 0 < rms(y[pause]) < rms(x[pause]) * 0.35
    for window in (slice(0, 3000), slice(-3000, None), slice(5 * RATE, 7 * RATE)):
        assert rms(y[window]) > rms(x[window]) * 0.55
    loud = slice(int(2.3 * RATE), int(2.9 * RATE))
    assert rms(y[loud]) < rms(x[loud]) * 0.8
    print("Passed silence, room noise, compression, soft edges and duration checks")
