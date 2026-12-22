require "active_support/core_ext/file/atomic"
require "digest"
require "time"
require "tmpdir"

module Studio
  class Publication
    class Error < StandardError; end

    REMOTE = "https://github.com/readmeasmr/readmeasmr.github.io.git"

    def self.call(token, root: Rails.root, repository: REMOTE)
      new(root, repository).call(token)
    end

    # The working checkout may lag behind a release pushed by the studio.
    # Retain the pushed catalog until the checked-out show.json changes.
    def self.catalog(root: Rails.root)
      local = root.join("show.json").read
      cache = root.join("tmp/studio-release.json")
      if cache.file?
        saved = JSON.parse(cache.read)
        return saved.fetch("current") if saved["local"] == local
      end
      JSON.parse(local)
    end

    def initialize(root, repository)
      @root = root
      @repository = repository.to_s
    end

    def call(token)
      audio = Mastering.path_for(token, root: @root)
      review = audio.dirname.join("review.json")

      @root.join("tmp/publication.lock").open("a") do |lock|
        lock.flock(File::LOCK_EX)
        raise Error, "Prepare this take again before publishing." unless review.file?

        draft = JSON.parse(review.read)
        local = @root.join("show.json").read
        show = publish(token, audio, draft)
        # A successful remote push cannot be rolled back by a local disk error.
        begin
          review.delete
          File.atomic_write(@root.join("tmp/studio-release.json")) do |file|
            file.write(JSON.generate(local: local, current: show))
          end
        rescue SystemCallError, IOError
          Rails.logger.warn("Published. Pull main before the next studio release.")
        end
      end
      true
    rescue Mastering::Error => error
      raise Error, error.message
    rescue SystemCallError, IOError, JSON::ParserError, KeyError, ArgumentError
      raise Error, "Could not publish. Check Git access, the show catalog and your preview."
    end

    private

    def publish(token, audio, draft)
      raise Error, "Use external storage for MP3s over 95 MB." if audio.size >= 95_000_000

      # Never stage the working checkout. A concurrent update to main will
      # reject a non-fast-forward push instead of overwriting another release.
      Dir.mktmpdir("readmeasmr-release-") do |directory|
        @checkout = Pathname(directory)
        git("clone", "--quiet", "--depth", "1", "--branch", "main", "--", @repository, ".")
        catalog = @checkout.join("show.json")
        media_dir = @checkout.join("episodes")
        raise Error, "Unexpected repository layout." if catalog.symlink? || media_dir.symlink?

        show = JSON.parse(catalog.read)
        unless show["base"] == "https://readmeasmr.com/" && show["ownerEmail"] == "hello@readmeasmr.com"
          raise Error, "Check the publication domain and show inbox before publishing."
        end
        episodes = show.fetch("episodes")
        episode = draft.fetch("episode").slice("id", "title", "description", "type", "seconds")
        id = episode.fetch("id")
        raise Error, "Invalid episode ID." unless id.is_a?(String) && id.size <= 60 && Podcast::SLUG.match?(id)

        previous = episodes.find { |item| item.fetch("id") == id }
        unless previous == draft.fetch("previous")
          raise Error, "This episode changed. Save your take, pull main and review again."
        end

        episode["media"] = previous ? "#{id}-#{token[0, 8]}" : id
        episode["date"] = previous ? previous.fetch("date") : Time.now.utc.iso8601
        if previous
          unless previous["url"]
            episode["previousMedia"] = [ *previous["previousMedia"], previous.fetch("media", id) ]
          end
          episodes[episodes.index(previous)] = episode
        else
          episodes.unshift(episode)
        end

        media_dir.mkpath
        path = "episodes/#{episode.fetch("media")}.mp3"
        copy = @checkout.join(path)
        copy.open("wbx") { |file| IO.copy_stream(audio, file) }
        unless Digest::SHA256.file(copy).hexdigest == draft.fetch("sha256")
          raise Error, "The audio changed. Prepare and review the recording again."
        end
        # Use the same validation as the listener site before committing a release.
        Podcast.new(show, directory: media_dir)
        catalog.write(JSON.pretty_generate(show) + "\n")
        git("add", "--", path, "show.json")
        message = previous ? "Replace audio for #{id}" : "Publish #{id}"
        git("-c", "user.name=Justin Bowen", "-c", "user.email=903532+TonsOfFun@users.noreply.github.com",
          "commit", "-m", message)
        git("push", "origin", "HEAD:main")
        show
      end
    end

    def git(*args)
      env = { "GIT_TERMINAL_PROMPT" => "0", "GIT_DIR" => nil, "GIT_WORK_TREE" => nil, "GIT_INDEX_FILE" => nil }
      unless system(env, "git", "-c", "http.lowSpeedLimit=1", "-c", "http.lowSpeedTime=120", *args,
          chdir: @checkout, in: File::NULL, out: File::NULL, err: File::NULL)
        raise Error, "Publication failed. Check GitHub access and repository status."
      end
    end
  end
end
