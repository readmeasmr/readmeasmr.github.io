require "tmpdir"

namespace :site do
  desc "Render the public Rails views and approved audio into dist for GitHub Pages"
  task export: :environment do
    Rails.root.join("tmp").mkpath
    Dir.mktmpdir("pages-", Rails.root.join("tmp")) do |dir|
      output = Pathname(dir).join("dist")
      output.mkdir
      SiteExport.new.write(output)
      destination = Rails.root.join("dist")
      FileUtils.rm_rf(destination)
      FileUtils.mv(output, destination)
    end
    puts "Built dist for GitHub Pages."
  end

  desc "Check deployed audio, byte ranges, artwork and RSS against the export"
  task verify: :environment do
    require "net/http"
    show = Podcast.load
    check = lambda do |url, method: Net::HTTP::Head, headers: {}, status: "200"|
      uri = URI(url)
      result = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 10, read_timeout: 20) do |http|
        http.request(method.new(uri, headers))
      end
      abort "#{result.code} for #{url}" unless result.code == status
      puts "#{result.code} #{url}"
      result
    end
    check.call(show.base)
    check.call(show.base + "cover.jpg")
    if show.live?
      feed = check.call(show.base + "feed.xml", method: Net::HTTP::Get)
      abort "Feed differs from the export" unless feed.body.b == Rails.root.join("dist/feed.xml").binread
    end
    audio = show.episodes.to_h { |episode| [episode.url, episode.bytes] }
    audio[show.base + "rain.mp3"] = Rails.public_path.join("rain.mp3").size
    audio.each do |url, bytes|
      head = check.call(url)
      abort "Invalid MP3 metadata" unless head.content_type.in?(%w[audio/mp3 audio/mpeg]) && head.content_length == bytes
      part = check.call(url, method: Net::HTTP::Get, headers: { "Range" => "bytes=0-1" }, status: "206")
      abort "Invalid range" unless part["Content-Range"] == "bytes 0-1/#{bytes}" && part.body.bytesize == 2
    end
  end
end
