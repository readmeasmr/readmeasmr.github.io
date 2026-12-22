require "test_helper"

class Studio::VoiceAssetsTest < ActiveSupport::TestCase
  setup do
    @root = Pathname(Dir.mktmpdir)
    @cache = @root.join("tmp/voice")
    @cache.mkpath
  end

  teardown { FileUtils.remove_entry(@root) }

  test "serves the installed assets without exposing other private files" do
    assert_raises(Studio::VoiceAssets::Error) { Studio::VoiceAssets.path_for("vosk.js", root: @root) }
    %w[vosk.js english-0.15.tar.gz].each do |file|
      @cache.join(file).write("asset")
      assert_equal @cache.join(file), Studio::VoiceAssets.path_for(file, root: @root)
    end
    @cache.join("private.pcm").write("sensitive")
    %w[private.pcm ../voice/vosk.js].each do |name|
      assert_raises(Studio::VoiceAssets::Error) { Studio::VoiceAssets.path_for(name, root: @root) }
    end
  end

  test "rejects a corrupt cached download before extracting it" do
    @cache.join("vosk-browser-0.0.8.tgz").write("truncated archive")
    error = assert_raises(Studio::VoiceAssets::Error) { Studio::VoiceAssets.install(root: @root) }
    assert_match(/checksum/, error.message)
    assert_equal [ "vosk-browser-0.0.8.tgz" ], @cache.children.map { |file| file.basename.to_s }
  end
end
