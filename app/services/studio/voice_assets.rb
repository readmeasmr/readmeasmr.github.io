require "digest"
require "tmpdir"

module Studio
  class VoiceAssets
    class Error < StandardError; end

    # Only these two files can be read through the studio. The same cache can
    # contain private rehearsal audio, so never serve the directory itself.
    ENGINE = "vosk.js"
    MODEL = "english-0.15.tar.gz"
    DOWNLOADS = {
      "vosk-browser-0.0.8.tgz" => [
        "https://registry.npmjs.org/vosk-browser/-/vosk-browser-0.0.8.tgz",
        "fd16fc7e64c935d7a79cf07c8f67d84232b6485376a59144af8a234979a9a4b4"
      ],
      "english.zip" => [
        "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip",
        "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498"
      ]
    }.freeze

    def self.path_for(name, root: Rails.root)
      raise Error, "Unknown voice asset." unless [ ENGINE, MODEL ].include?(name)

      path = root.join("tmp/voice", name)
      unless path.file? && !path.symlink? && path.size.positive?
        raise Error, "Install speech recognition with bin/rails voice:install."
      end
      path
    end

    def self.install(root: Rails.root)
      new(root.join("tmp/voice")).install
    end

    def initialize(cache)
      @cache = cache
    end

    def install
      @cache.mkpath(mode: 0o700)
      Dir.mktmpdir("install-", @cache) do |directory|
        @directory = Pathname(directory)
        engine, model = DOWNLOADS.map { |name, (url, digest)| download(name, url, digest) }
        run("tar", "-xzf", engine.to_s, "package/dist/vosk.js")
        run("unzip", "-q", model.to_s)
        @directory.join("vosk-model-small-en-us-0.15").rename(@directory.join("model"))
        run("tar", "-czf", MODEL, "model")
        @directory.join(MODEL).rename(@cache.join(MODEL))
        @directory.join("package/dist/vosk.js").rename(@cache.join(ENGINE))
      end
      true
    rescue SystemCallError
      raise Error, "Could not install speech recognition. Check disk space and permissions."
    end

    private

    def download(name, url, digest)
      cached = @cache.join(name)
      source = cached.file? ? cached : @directory.join(name)
      unless source == cached
        run("curl", "--proto", "=https", "--proto-redir", "=https", "-fsSL", "--max-time", "180", "-o", name, url)
      end
      unless Digest::SHA256.file(source).hexdigest == digest
        raise Error, "Unexpected checksum. Remove tmp/voice/#{name} and try again."
      end
      source.rename(cached) unless source == cached
      cached
    end

    def run(*args)
      unless system({ "COPYFILE_DISABLE" => "1" }, *args, chdir: @directory)
        raise Error, "Speech installation failed while running #{args.first}."
      end
    end
  end
end
