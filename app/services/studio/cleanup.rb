module Studio
  # Offline mono 44.1 kHz signed 16-bit PCM. Only the local FFmpeg input is
  # filtered. The original recording and live recognition stream stay separate.
  class Cleanup
    SIZE = 2048
    HOP = SIZE / 4
    BINS = SIZE / 2 + 1
    WINDOW = Array.new(SIZE) { |i| 0.5 - 0.5 * Math.cos(2 * Math::PI * i / SIZE) }.freeze
    EPSILON = 1e-12

    def self.call(source, target)
      File.open(source, "rb") do |input|
        raise ArgumentError, "Expected at least a second of 16-bit PCM" if input.size < 88_200 || input.size.odd?
        File.open(target, "wb") { |output| new(input).process(output) }
      end
    end

    def initialize(input)
      @input = input
      @length = input.size / 2
    end

    def process(output)
      noise, @loud = profile
      @floor = level(noise.sum) - 20
      @inverse_noise = noise.map { |p| 1.0 / p }
      count = (@length + HOP - 1) / HOP
      (0...count).step(512) do |first|
        last = [ first + 512, count ].min
        # Carry the surrounding frames through both sides of each block for
        # seamless offline lookahead and a bounded working set on long takes.
        padding = 48
        start = (first - padding) * HOP
        stop = (last + padding) * HOP
        block = read(start, stop)
        frames = []
        (0..block.size - SIZE).step(2 * HOP) do |offset|
          frames.concat(spectra(block, offset))
        end
        filter(frames)
        samples = overlap(frames, block.size)
        kept = samples.slice(padding * HOP, [ last * HOP, @length ].min - first * HOP)
        output.write(kept.map! { |x| x.round.clamp(-32_768, 32_767) }.pack("s<*"))
      end
    end

    private

    def read(start, stop)
      from = [ start, 0 ].max
      to = [ stop, @length ].min
      @input.seek(from * 2)
      Array.new(from - start, 0) + @input.read((to - from) * 2).unpack("s<*") + Array.new(stop - to, 0)
    end

    def level(power)
      10 * Math.log10(power / (SIZE**2 * 0.1875) + EPSILON)
    end

    def profile
      count = (@length - SIZE) / HOP + 1
      frames = (0...count).step([ count / 2400, 1 ].max).map do |i|
        samples = read(i * HOP, i * HOP + SIZE)
        # Parseval's identity avoids transforming the loud frames. DC and
        # Nyquist appear just once in a one-sided spectrum.
        energy = dc = nyquist = 0.0
        SIZE.times do |k|
          x = samples[k] * WINDOW[k]
          energy += x * x
          dc += x
          nyquist += k.even? ? x : -x
        end
        [ level((SIZE * energy + dc * dc + nyquist * nyquist) / 2), i ]
      end
      sorted = frames.map(&:first).sort
      low, loud, peak = [ 0.15, 0.85, 0.999 ].map do |fraction|
        index = (sorted.size - 1) * fraction
        sorted[index.floor] + (index % 1) * (sorted[index.ceil] - sorted[index.floor])
      end
      # The microphone can be silent for most of the recording.
      loud = [ loud, peak - 15 ].max
      quiet = frames.filter_map { |rms, i| i if rms <= low }
      scale = [ 1.0, 10**((loud - low - 8) / 10) ].min / quiet.size
      noise = Array.new(BINS, 0.0)
      quiet.each do |i|
        real = window(read(i * HOP, i * HOP + SIZE), 0)
        imag = Array.new(SIZE, 0.0)
        transform(real, imag)
        powers([ real, imag ]).each_with_index { |p, k| noise[k] += p * scale }
      end
      [ smooth_bins(noise).map { |p| p + EPSILON }, loud ]
    end

    def window(block, offset)
      Array.new(SIZE) { |i| WINDOW[i] * block[offset + i] }
    end

    # Use the real and imaginary parts of one FFT for two real input frames.
    # Conjugate symmetry separates their independent positive frequencies.
    def spectra(block, offset)
      real = window(block, offset)
      imag = offset + HOP + SIZE <= block.length ? window(block, offset + HOP) : Array.new(SIZE, 0.0)
      transform(real, imag)
      x, y, u, v = Array.new(4) { Array.new(BINS) }
      BINS.times do |k|
        mirror = k.zero? ? 0 : SIZE - k
        x[k] = (real[k] + real[mirror]) * 0.5
        y[k] = (imag[k] - imag[mirror]) * 0.5
        u[k] = (imag[k] + imag[mirror]) * 0.5
        v[k] = (real[mirror] - real[k]) * 0.5
      end
      [ [ x, y ], [ u, v ] ]
    end

    def powers(frame)
      real, imag = frame
      Array.new(BINS) { |i| real[i] * real[i] + imag[i] * imag[i] }
    end

    # Separable triangular smoothing in frequency and time prevents isolated
    # spectral peaks from turning into audible whistles.
    def smooth_bins(row)
      Array.new(BINS) do |i|
        left = i.zero? ? row[0] : row[i - 1]
        right = row[i + 1] || row[i]
        (left + 2 * row[i] + right) * 0.25
      end
    end

    def smooth_frames(rows, width)
      rows.each_index.map do |i|
        row = rows[i].map { |p| p * width }
        (1...width).each do |d|
          before = rows[[ i - d, 0 ].max]
          after = rows[i + d] || rows.last
          weight = width - d
          j = 0
          while j < BINS
            row[j] += (before[j] + after[j]) * weight
            j += 1
          end
        end
        smooth_bins(row).map! { |p| p / (width * width) }
      end
    end

    def filter(frames)
      ratios = frames.map do |frame|
        power = powers(frame)
        power.each_index { |i| power[i] *= @inverse_noise[i] }
        power
      end
      masks = smooth_frames(ratios, 5)
      masks.each do |row|
        row.map! do |ratio|
          confidence = [ 0.0, ratio - 2.9 ].max
          0.08 + 0.92 * confidence / (confidence + 3.2)
        end
      end
      smooth_frames(masks, 3).each_with_index do |mask, i|
        real, imag = frames[i]
        BINS.times do |k|
          real[k] *= mask[k]
          imag[k] *= mask[k]
        end
      end
    end

    def envelope(levels, past, future, width)
      curve = levels.each_index.map do |i|
        yield levels[[ i - past, 0 ].max..i + future].max
      end
      curve.each_index.map do |i|
        sum = curve[i] * width
        (1...width).each do |d|
          sum += (curve[[ i - d, 0 ].max] + (curve[i + d] || curve.last)) * (width - d)
        end
        sum / (width * width).to_f
      end
    end

    def overlap(frames, size)
      levels = frames.map { |frame| level(powers(frame).sum) }
      gate = envelope(levels, 20, 6, 10) { |held| ((held - @floor - 9) * 0.75).clamp(-5, 0) }
      compressor = envelope(levels, 11, 3, 6) { |held| -Math.log(1 + Math.exp((held - @loud + 2) / 2)) }
      samples = Array.new(size, 0.0)
      frames.each_slice(2).with_index do |pair, index|
        (x, y), (u, v) = pair
        real = Array.new(SIZE)
        imag = Array.new(SIZE)
        BINS.times do |k|
          real[k] = x[k] - v[k]
          imag[k] = y[k] + u[k]
          next if k.zero?
          real[SIZE - k] = x[k] + v[k]
          imag[SIZE - k] = u[k] - y[k]
        end
        # Swap components for the inverse. The four overlapping squares
        # of the Hann windows sum to 1.5.
        transform(imag, real)
        [ real, imag ].each_with_index do |frame, delta|
          i = 2 * index + delta
          offset = i * HOP
          next if offset + SIZE > size
          gain = 10**((gate[i] + compressor[i]) / 20.0) / (SIZE * 1.5)
          SIZE.times { |k| samples[offset + k] += frame[k] * WINDOW[k] * gain }
        end
      end
      samples
    end

    ORDER = Array.new(SIZE) { |i| i.to_s(2).rjust((SIZE - 1).bit_length, "0").reverse.to_i(2) }.freeze
    COS = Array.new(SIZE / 2) { |k| Math.cos(2 * Math::PI * k / SIZE) }.freeze
    SIN = Array.new(SIZE / 2) { |k| -Math.sin(2 * Math::PI * k / SIZE) }.freeze

    # In-place radix-2 Fourier transform, with fixed roots for all frames.
    def transform(real, imag)
      cos, sin = COS, SIN
      ORDER.each_with_index do |j, i|
        next unless j > i
        real[i], real[j] = real[j], real[i]
        imag[i], imag[j] = imag[j], imag[i]
      end
      half = 1
      while half < SIZE
        step = SIZE / (2 * half)
        base = 0
        while base < SIZE
          a = base
          k = 0
          while a < base + half
            b = a + half
            br = real[b]
            bi = imag[b]
            c = cos[k]
            s = sin[k]
            x = br * c - bi * s
            y = bi * c + br * s
            real[b] = real[a] - x
            imag[b] = imag[a] - y
            real[a] += x
            imag[a] += y
            a += 1
            k += step
          end
          base += 2 * half
        end
        half *= 2
      end
    end
  end
end
