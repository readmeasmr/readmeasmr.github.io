require "fileutils"

class SiteExport
  PUBLIC_FILES = %w[cover.jpg moon.svg night.webp rain.mp3 style.css title.svg].freeze
  JAVASCRIPT = %w[listener.js stimulus.min.js controllers/player_controller.js].freeze

  def initialize(podcast: Podcast.load)
    @podcast = podcast
  end

  def write(directory)
    raise ArgumentError, "Use an empty export directory" unless directory.empty?

    html = render("show", :html)
    raise "Private template data in listener HTML" if html.match?(/data-herb-debug|csrf-token|\/studio\//)
    directory.join("index.html").write(html)
    PUBLIC_FILES.each { |file| FileUtils.cp(Rails.public_path.join(file), directory) }
    JAVASCRIPT.each do |name|
      asset = Rails.application.assets.load_path.find(name)
      target = directory.join("assets", asset.digested_path)
      raise "Missing listener import for #{name}" unless html.include?("/assets/#{asset.digested_path}")
      target.dirname.mkpath
      target.binwrite(asset.compiled_content)
    end

    if @podcast.live?
      directory.join("feed.xml").write(render("feed", :xml))
      directory.join("audio").mkpath
      @podcast.audio.each { |name, file| FileUtils.cp(file, directory.join("audio", "#{name}.mp3")) }
    end
  end

  private

  def render(view, format)
    PodcastController.render(template: "podcast/#{view}", layout: false, formats: [format], assigns: { podcast: @podcast })
  end
end
