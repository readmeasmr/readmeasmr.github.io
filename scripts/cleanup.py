"""Offline cleanup for the studio's mono 44.1 kHz signed 16-bit PCM."""

import sys

import numpy as np

RATE = 44100
SIZE = 2048
HOP = SIZE // 4
WINDOW = np.hanning(SIZE + 1)[:-1].astype("f")
EPS = 1e-12


def smooth(values, axis, width):
    # Symmetric triangular kernel across adjacent frames or frequency bins.
    a = np.swapaxes(values, 0, axis)
    b = a.copy() * width
    for i in range(1, width):
        b[i:] += (width - i) * a[:-i]
        b[:-i] += (width - i) * a[i:]
        b[:i] += (width - i) * a[0]
        b[-i:] += (width - i) * a[-1]
    return np.swapaxes(b / width**2, 0, axis)


def levels(power):
    return 10 * np.log10(power + EPS)


def profile(frames):
    # Sample across the entire file so the speaker can start immediately.
    subset = frames[:: max(1, len(frames) // 2400)]
    spectra = np.fft.rfft(subset * WINDOW)
    power = np.abs(spectra) ** 2
    rms = levels(power.sum(axis=1) / SIZE**2 / 0.1875)
    low, loud, peak = np.percentile(rms, [15, 85, 99.9])
    # With a long silent lead-in the 85th percentile can be silence too.
    loud = max(loud, peak - 15)
    noise = np.mean(power[rms <= low], axis=0)
    # Keep continuous speech or an already quiet room from being overprocessed.
    noise *= min(1, 10 ** ((loud - low - 8) / 10))
    return smooth(noise, 0, 2) + EPS, loud


def cleanup(source, target):
    x = np.memmap(source, mode="r", dtype="<i2")
    if len(x) < RATE:
        raise ValueError("Record at least one second for cleanup.")
    frames = np.lib.stride_tricks.sliding_window_view(x, SIZE)[::HOP]
    noise, loud = profile(frames)
    # Pad each end and overlap blocks so the first and last phonemes survive.
    count = (len(x) + HOP - 1) // HOP
    output = np.memmap(target, mode="w+", dtype="<i2", shape=x.shape)
    for begin in range(0, count, 512):
        stop = min(count, begin + 512)
        pad = 48
        start = (begin - pad) * HOP
        end = (stop + pad) * HOP
        block = np.zeros(end - start, dtype="f")
        a, b = max(0, start), min(len(x), end)
        block[a - start : b - start] = x[a:b]
        slices = np.lib.stride_tricks.sliding_window_view(block, SIZE)[::HOP]
        spectrum = np.fft.rfft(slices * WINDOW)
        power = np.abs(spectrum) ** 2
        # Bound attenuation and blend nearby estimates to avoid isolated whistles.
        snr = smooth(smooth(power / noise, 0, 5), 1, 2)
        confidence = np.maximum(0, snr - 2.9)
        mask = 0.08 + 0.92 * confidence / (confidence + 3.2)
        mask = smooth(smooth(mask, 0, 3), 1, 2)
        spectrum *= mask
        # Soft downward expander. Open early and decay slowly around breaths.
        rms = levels((np.abs(spectrum) ** 2).sum(axis=1) / SIZE**2 / 0.1875)
        floor = levels(noise.sum() / SIZE**2 / 0.1875) - 20
        held = np.lib.stride_tricks.sliding_window_view(
            np.pad(rms, (20, 6), mode="edge"), 27
        ).max(axis=1)
        gate = smooth(np.clip((held - floor - 9) * 0.75, -5, 0), 0, 10)
        # A soft knee, roughly 2:1 above threshold, with offline lookahead.
        envelope = np.lib.stride_tricks.sliding_window_view(
            np.pad(rms, (11, 3), mode="edge"), 15
        ).max(axis=1)
        compression = -0.5 * smooth(
            2 * np.logaddexp(0, (envelope - loud + 2) / 2), 0, 6
        )
        gain = 10 ** ((gate + compression) / 20)
        filtered = np.fft.irfft(spectrum) * WINDOW * gain[:, None]
        # Four Hann windows overlap. Their squares sum to 1.5.
        result = np.zeros_like(block)
        for i in range(4):
            segment = filtered[i::4].ravel()
            result[i * HOP : i * HOP + len(segment)] += segment
        left, right = begin * HOP, min(stop * HOP, len(x))
        output[left:right] = np.clip(
            np.rint(result[left - start : right - start] / 1.5), -32768, 32767
        )
    output.flush()


if __name__ == "__main__":
    cleanup(*sys.argv[1:])
