require "test_helper"
require "minitest/mock"

class ListenerTest < ActionDispatch::IntegrationTest
  test "a prelaunch catalog serves the player without a feed or studio assets" do
    podcast = Podcast.new(JSON.parse(Rails.root.join("show.json").read).merge("episodes" => []))
    Podcast.stub(:load, podcast) do
      get root_path
      assert_response :success
      assert_select "main[data-controller=player] audio[loop]"
      assert_select "#options button", count: 5
      assert_select "link[type='application/rss+xml']", count: 0
      get feed_path
      assert_response :not_found
      get "/audio/unlisted.mp3"
      assert_response :not_found
    end
  end

  test "an episode is discoverable with the right feed and audio content types" do
    sample = { "id" => "rain", "title" => "Test", "description" => "Test fixture", "date" => "2025-01-01T00:00:00Z",
      "type" => "full", "seconds" => 120 }
    podcast = Podcast.new(JSON.parse(Rails.root.join("show.json").read).merge("episodes" => [sample]), directory: Rails.public_path)
    Podcast.stub(:load, podcast) do
      get root_path
      assert_select 'link[href="feed.xml"]'
      get feed_path
      assert_response :success
      assert_equal "application/xml", response.media_type
      assert_equal "readmeasmr.com/rain", Nokogiri::XML(response.body).at_css("guid").text
      head "/audio/rain.mp3"
      assert_response :success
      assert_equal "audio/mpeg", response.media_type
      get "/audio/rain.mp3", headers: { "Range" => "bytes=0-1" }
      assert_response :partial_content
      assert_equal 2, response.body.bytesize
    end
  end
end
