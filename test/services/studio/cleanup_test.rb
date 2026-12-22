require "test_helper"

class Studio::CleanupTest < ActiveSupport::TestCase
  RATE = 44_100

  test "preserves silence" do
    assert process(Array.new(RATE, 0)).all?(&:zero?)
  end

  test "lowers room tone, compresses loud phrases and preserves soft edges" do
    random = Random.new(42)
    # Cross a processing block boundary and end in a partial hop.
    original = Array.new(7 * RATE + 137) do |index|
      gain = [ 800, 0, 8400, 0, 0, 800, 600, 600 ][index / RATE]
      (gain * Math.sin(2 * Math::PI * 270 * index / RATE) + random.rand(-230..230)).round
    end
    filtered = process(original)
    pause = (RATE * 3.5).to_i...(RATE * 4.7).to_i
    assert_operator rms(filtered[pause]), :>, 0
    assert_operator rms(filtered[pause]), :<, rms(original[pause]) * 0.35
    [ 0...3000, -3000.., 5 * RATE...7 * RATE ].each do |range|
      assert_operator rms(filtered[range]), :>, rms(original[range]) * 0.55
    end
    loud = (2.3 * RATE).to_i...(2.9 * RATE).to_i
    assert_operator rms(filtered[loud]), :<, rms(original[loud]) * 0.8
  end

  private

  def process(samples)
    Dir.mktmpdir do |dir|
      source = File.join(dir, "input.pcm")
      output = File.join(dir, "output.pcm")
      bytes = samples.pack("s<*")
      File.binwrite(source, bytes)
      Studio::Cleanup.call(source, output)
      assert_equal bytes, File.binread(source)
      assert_equal bytes.bytesize, File.size(output)
      File.binread(output).unpack("s<*")
    end
  end

  def rms(samples)
    Math.sqrt(samples.sum { |x| x * x }.fdiv(samples.size))
  end
end
