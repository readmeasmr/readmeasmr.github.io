require "test_helper"

class Studio::MasteringTest < ActiveSupport::TestCase
  setup do
    @root = Pathname(Dir.mktmpdir)
    @root.join("show.json").write(JSON.generate(author: "Test artist", episodes: []))
  end

  teardown { FileUtils.remove_entry(@root) }

  test "encodes only the reviewed audio and metadata into a private draft" do
    require_encoder
    tone = Array.new(88_200) { |i| (2_000 * Math.sin(2 * Math::PI * 330 * i / 44_100)).round }.pack("s<*")
    draft = prepare(tone)
    assert_equal "welcome", draft[:id]
    assert_equal 2, draft[:seconds]
    assert_equal false, draft[:replace]
    path = Studio::Mastering.path_for(draft[:token], root: @root)
    assert_equal %w[preview.mp3 review.json], path.dirname.children.map { |p| p.basename.to_s }.sort
    assert_empty @root.glob("tmp/masters/**/*.pcm")
    metadata = JSON.parse(path.dirname.join("review.json").read)
    assert_equal Digest::SHA256.file(path).hexdigest, metadata.fetch("sha256")
    assert_nil metadata.fetch("previous")

    output, _, status = Open3.capture3("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path.to_s)
    assert status.success?
    audio = JSON.parse(output)
    assert_equal [ "mp3", "44100", 1 ], audio.fetch("streams").first.values_at("codec_name", "sample_rate", "channels")
    assert_equal "Test artist", audio.dig("format", "tags", "artist")
    assert_equal "Review", audio.dig("format", "tags", "title")
  end

  test "rejects silence and cleans up incomplete drafts" do
    require_encoder
    assert_raises(Studio::Mastering::Error) { prepare("\0" * 176_400) }
    assert_empty @root.glob("tmp/masters/*")
  end

  test "a cleaned preview uses the same private encoding path" do
    require_encoder
    tone = Array.new(44_100) { |i| (1_200 * Math.sin(2 * Math::PI * 220 * i / 44_100)).round }.pack("s<*")
    draft = prepare(tone, processing: "clean")
    assert_equal 1, draft[:seconds]
    assert Studio::Mastering.path_for(draft[:token], root: @root).file?
    assert_empty @root.glob("tmp/masters/**/*.pcm")
  end

  test "validates identifiers, metadata, processing and sample boundaries" do
    assert_raises(Studio::Mastering::Error) { prepare("ab", id: "../bad") }
    assert_raises(Studio::Mastering::Error) { prepare("ab", type: "thing") }
    assert_raises(Studio::Mastering::Error) { prepare("ab", title: "hello\0world") }
    assert_raises(Studio::Mastering::Error) { prepare("ab", processing: "other") }
    assert_raises(Studio::Mastering::Error) { prepare("abc") }
    assert_raises(Studio::Mastering::Error) { prepare("ab", processing: "clean") }
    assert_empty @root.glob("tmp/masters/*")
  end

  test "only serves valid preview tokens and regular files" do
    assert_raises(Studio::Mastering::Error) { Studio::Mastering.path_for("../../show.json", root: @root) }
    token = SecureRandom.uuid
    folder = @root.join("tmp/masters", token)
    folder.mkpath
    folder.join("preview.mp3").make_symlink(@root.join("show.json"))
    assert_raises(Studio::Mastering::Error) { Studio::Mastering.path_for(token, root: @root) }
  end

  private

  def prepare(bytes, **options)
    Studio::Mastering.call(root: @root, io: StringIO.new(bytes), id: "welcome", title: "Review",
      description: "Example", type: "trailer", **options)
  end

  def require_encoder
    skip "Install FFmpeg to exercise encoding" unless %w[ffmpeg ffprobe].all? do |command|
      system(command, "-version", out: File::NULL, err: File::NULL)
    end
  end
end
