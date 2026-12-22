require "digest"
require "open3"
require "securerandom"
require "tmpdir"

module Studio
  class Mastering
    class Error < StandardError; end

    MAX_BYTES = 550_000_000
    TOKEN = /\A[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\z/
    FILTER = "aformat=channel_layouts=mono,highpass=f=55,loudnorm=I=-16:TP=-2:LRA=11"

    def self.call(io:, id:, title:, description:, type:, processing: "level", root: Rails.root)
      new(root, id:, title:, description:, type:).call(io, processing)
    end

    def self.path_for(token, root: Rails.root)
      unless token.is_a?(String) && TOKEN.match?(token)
        raise Error, "Invalid preview."
      end

      path = root.join("tmp/masters", token, "preview.mp3")
      unless path.file? && !path.symlink? && !path.dirname.symlink?
        raise Error, "Prepare this take again before publishing."
      end

      path
    end

    def initialize(root, **details)
      @root = root
      @episode = details.transform_values { |value| value.to_s.strip }.transform_keys(&:to_s)
      unless @episode.fetch("id").size <= 60 && Podcast::SLUG.match?(@episode.fetch("id"))
        raise Error, "Use a lowercase ID with optional hyphens."
      end
      unless (1..120).cover?(@episode.fetch("title").size) &&
          (1..1400).cover?(@episode.fetch("description").size) &&
          %w[full trailer bonus].include?(@episode.fetch("type")) &&
          @episode.values.none? { |value| value.match?(/[\x00-\x08\x0b\x0c\x0e-\x1f]/) }
        raise Error, "Check the episode details."
      end
    end

    def call(io, processing)
      raise Error, "Unknown processing mode." unless %w[level clean].include?(processing)

      catalog = Publication.catalog(root: @root)
      previous = catalog.fetch("episodes").find { |entry| entry.fetch("id") == @episode.fetch("id") }
      token = SecureRandom.uuid
      previews = @root.join("tmp/masters")
      previews.mkpath(mode: 0o700)

      # Publish the private preview directory atomically. The PCM never survives
      # this block, including when the encoder or optional cleanup filter fails.
      Dir.mktmpdir("take-", previews) do |directory|
        work = Pathname(directory)
        input = work.join("input.pcm")
        bytes = IO.copy_stream(io, input, MAX_BYTES)
        unless bytes.positive? && bytes.even? && bytes < MAX_BYTES
          raise Error, "Invalid recording length. Try a shorter take."
        end
        input = cleanup(input, bytes) if processing == "clean"

        preview = work.join("draft")
        preview.mkdir(0o700)
        audio = preview.join("preview.mp3")
        @episode["seconds"] = encode(input, audio, catalog.fetch("author"))
        metadata = { episode: @episode, previous: previous, sha256: Digest::SHA256.file(audio).hexdigest }
        preview.join("review.json").write(JSON.generate(metadata))
        preview.rename(previews.join(token))
      end
      { token: token, seconds: @episode["seconds"], title: @episode["title"], id: @episode["id"], replace: !previous.nil? }
    rescue SystemCallError, IOError, KeyError, JSON::ParserError
      raise Error, "Could not prepare the take. Check disk space, FFmpeg and the show catalog."
    end

    private

    def cleanup(input, bytes)
      raise Error, "Record at least one second for cleanup." if bytes < 44_100 * 2

      output = input.dirname.join("clean.pcm")
      Cleanup.call(input, output)
      output
    end

    def encode(input, audio, author)
      # The browser supplies one channel of signed little-endian PCM at 44.1 kHz.
      ffmpeg = %W[ffmpeg -nostdin -hide_banner -nostats -f s16le -ar 44100 -ac 1 -i #{input} -map 0:a:0]
      _, log, status = Open3.capture3(*ffmpeg, "-af", "#{FILTER}:print_format=json", "-f", "null", "-")
      report = log[/\{[^{}]*"input_i"[^{}]*\}/m]
      raise Error, "Could not measure the recording." unless status.success? && report

      stats = JSON.parse(report)
      values = stats.values_at("input_i", "input_tp", "input_lra", "input_thresh", "target_offset")
      unless values.all? { |value| Float(value, exception: false)&.finite? }
        raise Error, "Recording is silent or too short."
      end

      measurements = %w[measured_I measured_TP measured_LRA measured_thresh offset].zip(values)
      filter = [ FILTER, *measurements.map { |name, value| "#{name}=#{value}" }, "linear=true" ].join(":")
      _, _, encoded = Open3.capture3(*ffmpeg, "-v", "error", "-map_metadata", "-1", "-af", filter,
        "-ar", "44100", "-ac", "1", "-b:a", "96k", "-metadata", "title=#{@episode.fetch("title")}",
        "-metadata", "artist=#{author}", "-n", audio.to_s)
      raise Error, "Could not encode the recording." unless encoded.success?

      duration, _, probed = Open3.capture3("ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "csv=p=0", audio.to_s)
      seconds = duration.to_f.round
      raise Error, "Could not verify MP3 duration." unless probed.success? && seconds.positive?
      seconds
    end
  end
end
