require "test_helper"
require "tmpdir"

class PodcastTest < ActiveSupport::TestCase
  setup do
    @show = JSON.parse(Rails.root.join("show.json").read).merge("episodes" => [])
    @episode = {
      "id" => "welcome", "title" => "Sleep & sound", "description" => "A < B",
      "date" => "2026-01-01T20:00:00Z", "type" => "trailer", "seconds" => 60,
      "url" => "https://example.org/trailer.mp3?a=1&b=2", "bytes" => 12
    }
  end

  test "prelaunch export excludes the feed, studio, user files and debugging data" do
    export([]) do |output|
      assert_not output.join("feed.xml").exist?
      html = output.join("index.html").read
      assert_includes html, "Coming soon"
      refute_match %r{feed\.xml|studio|vosk|csrf|/Users/|herb-debug|active_agent}, html
      imports = JSON.parse(Nokogiri::HTML5(html).at_css("script[type=importmap]").text).fetch("imports")
      assert_equal %w[@hotwired/stimulus controllers/player_controller listener], imports.keys.sort
      imports.each_value { |path| assert output.join(path.delete_prefix("/")).file? }
      assert_equal 10, output.glob("**/*").count(&:file?)
    end
  end

  test "a remote episode produces valid escaped RSS, an owner, a stable GUID and a discovery link" do
    export([@episode]) do |output|
      feed = Nokogiri::XML(output.join("feed.xml").read) { |config| config.strict }
      assert_equal "hello@readmeasmr.com", feed.at_xpath("//itunes:email").text
      assert_equal "trailer", feed.at_xpath("//itunes:episodeType").text
      assert_equal "readmeasmr.com/welcome", feed.at_css("item guid").text
      assert_equal "A < B", feed.at_css("item description").text
      assert_equal "12", feed.at_css("enclosure")["length"]
      assert_equal @episode["url"], feed.at_css("enclosure")["url"]
      html = output.join("index.html").read
      assert_includes html, 'href="feed.xml"'
      assert_includes html, "Sleep &amp; sound"
    end
  end

  test "a replacement keeps both audio URLs and exactly one entry" do
    Dir.mktmpdir do |dir|
      source = Pathname(dir)
      source.join("welcome.mp3").write("old")
      source.join("welcome-v2.mp3").write("new")
      replacement = @episode.except("url", "bytes").merge("media" => "welcome-v2", "previousMedia" => ["welcome"])
      export([replacement], directory: source) do |output|
        assert_equal "old", output.join("audio/welcome.mp3").read
        assert_equal "new", output.join("audio/welcome-v2.mp3").read
        feed = Nokogiri::XML(output.join("feed.xml").read)
        assert_equal 1, feed.css("item").size
        assert_equal "https://readmeasmr.com/audio/welcome-v2.mp3", feed.at_css("enclosure")["url"]
      end
    end
  end

  test "rejects invalid catalogs before publication" do
    [%w[id ../file], %w[date 2099-01-01T00:00:00Z], %w[url http://example.org/a], ["bytes", 0], ["seconds", -1]].each do |key, value|
      assert_raises(ArgumentError) { Podcast.new(@show.merge("episodes" => [@episode.merge(key => value)])) }
    end
    assert_raises(ArgumentError) { Podcast.new(@show.merge("episodes" => [@episode, @episode])) }
    assert_raises(ArgumentError) { Podcast.new(@show.merge("episodes" => [@episode], "ownerEmail" => "")) }
  end

  private

  def export(episodes, **options)
    Dir.mktmpdir do |dir|
      show = Podcast.new(@show.merge("episodes" => episodes), **options)
      SiteExport.new(podcast: show).write(Pathname(dir))
      yield Pathname(dir)
    end
  end
end
