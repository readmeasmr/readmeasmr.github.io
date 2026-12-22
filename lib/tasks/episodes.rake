require "active_support/core_ext/file/atomic"
require "tempfile"

namespace :episodes do
  desc "Prepare a new episode locally from INPUT, ID, TITLE, DESCRIPTION and TYPE"
  task prepare: :environment do
    source = Pathname(ENV.fetch("INPUT")).expand_path
    abort "Choose a local recording." unless source.file?
    id = ENV.fetch("ID")
    abort "Use a lowercase episode ID with optional hyphens." unless Podcast::SLUG.match?(id)
    file = Rails.root.join("episodes", "#{id}.mp3")
    catalog_path = Rails.root.join("show.json")
    catalog = JSON.parse(catalog_path.read)
    abort "Pull main before preparing an episode." unless catalog == Studio::Publication.catalog
    if file.exist? || catalog["episodes"].any? { |item| item["id"] == id }
      abort "Use the recording room to replace an existing episode."
    end

    Tempfile.create(["input", ".pcm"], Rails.root.join("tmp")) do |pcm|
      ok = system("ffmpeg", "-nostdin", "-v", "error", "-i", source.to_s, "-map", "0:a:0",
        "-ar", "44100", "-ac", "1", "-f", "s16le", "pipe:1", out: pcm)
      abort "Could not decode the recording." unless ok
      pcm.rewind
      draft = Studio::Mastering.call(io: pcm, id: id, title: ENV.fetch("TITLE"), description: ENV.fetch("DESCRIPTION"),
        type: ENV.fetch("TYPE", "full"), processing: ENV.fetch("PROCESSING", "level"))
      audio = Studio::Mastering.path_for(draft.fetch(:token))
      episode = JSON.parse(audio.dirname.join("review.json").read).fetch("episode")
      catalog.fetch("episodes").unshift(episode.merge("date" => Time.current.utc.iso8601))
      file.dirname.mkpath
      file.open("wbx") { |out| IO.copy_stream(audio, out) }
      Podcast.new(catalog)
      File.atomic_write(catalog_path) { |out| out.write(JSON.pretty_generate(catalog) + "\n") }
      puts "Prepared #{file.relative_path_from(Rails.root)} for local review."
    end
  end
end
