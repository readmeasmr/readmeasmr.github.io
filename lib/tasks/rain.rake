namespace :rain do
  desc "Recreate the original two-minute stereo rain texture for review in tmp"
  task render: :environment do
    seed = 478
    random = -> { seed = seed * 16_807 % 2_147_483_647; seed.fdiv(2_147_483_647) }
    rate = 44_100
    length = rate * 120
    samples = Array.new(2 * length, 0.0)
    tau = Math::PI * 2
    2.times do |channel|
      low = mid = slow = 0.0
      length.times do |index|
        phase = tau * index / length
        wind = 0.8 + 0.09 * Math.sin(phase * 5) + 0.05 * Math.cos(phase * 13 + channel) + 0.04 * Math.sin(phase * 23)
        white = random.call - 0.5
        low += 0.016 * (white - low)
        slow += 0.003 * (low - slow)
        mid += 0.24 * (white - mid)
        samples[2 * index + channel] = wind * (0.85 * (low - slow) + 0.19 * mid + 0.018 * white)
      end
    end

    16_500.times do
      start = (length * random.call).floor
      pan = random.call
      decay = 0.003 + random.call * 0.015
      tone = tau * (420 + random.call**2 * 3100) / rate
      amplitude = 0.012 + 0.064 * random.call**5
      noise = 0.0
      (decay * rate * 6).ceil.times do |k|
        t = k / (decay * rate)
        i = 2 * ((start + k) % length)
        noise += 0.4 * (random.call - 0.5 - noise)
        drop = amplitude * (1 - Math.exp(-14 * t)) * Math.exp(-t) *
          (noise * 2 + 0.45 * Math.sin(k * tone * (1 + 0.04 * t)))
        samples[i] += drop * (1 - pan)
        samples[i + 1] += drop * pan
      end
    end
    IO.popen(%W[ffmpeg -loglevel error -y -f f32le -ar #{rate} -ac 2 -i pipe:0 -af volume=0.62 -b:a 128k tmp/rain.mp3], "wb") do |io|
      io.write(samples.pack("e*"))
    end
    abort "Audio encoding failed." unless $?.success?
  end
end
