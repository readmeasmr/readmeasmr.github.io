require "test_helper"
require "minitest/mock"

class StudioTest < ActionDispatch::IntegrationTest
  setup { host! "127.0.0.1" }

  test "studio is loopback only and does not accept cross-origin posts" do
    get studio_root_path, env: { "REMOTE_ADDR" => "192.0.2.1" }
    assert_response :forbidden
    post studio_previews_path, headers: { "Origin" => "https://other.example" }
    assert_response :forbidden
    host! "readmeasmr.com"
    get studio_root_path
    assert_response :forbidden
  end

  test "ReActionView renders the local recognizer and script data with a nonced import map" do
    get studio_root_path
    assert_response :success
    assert ReActionView.config.intercept_erb
    assert_includes response.headers["Cache-Control"], "no-store"
    doc = Nokogiri::HTML5(response.body)
    voice = JSON.parse(doc.at_css("body")["data-room-voice-value"])
    assert_equal TeleprompterAgent.voice_options.stringify_keys, voice
    assert_equal "vosk", voice["provider"]
    assert_equal 16_000, voice["sample_rate"]
    assert_includes doc.at_css("body")["data-room-scripts-value"], "Getting started"
    assert_includes response.headers["Content-Security-Policy"], doc.at_css('script[type="importmap"]')["nonce"]
    assert_includes doc.at_css('script[type="importmap"]').text, "active_agent/voice"
    assert_select "form[data-turbo=false] select[name=processing] option", count: 2
    assert_select "button#publish", count: 0
  end

  test "script asset is restricted to the engine bundle" do
    Studio::VoiceAssets.stub(:path_for, Rails.root.join("app/javascript/studio/processor.js")) do
      get studio_voice_asset_path(asset: "vosk.js")
      assert_response :success
      assert_equal "text/javascript", response.media_type
      get studio_voice_asset_path(asset: "vosk.js"), headers: { "Sec-Fetch-Site" => "cross-site" }
      assert_response :forbidden
    end
    get "/studio/voice/other.pcm"
    assert_response :not_found
  end

  test "only the reviewing session can seek or publish the prepared master" do
    get studio_root_path
    csrf = Nokogiri::HTML5(response.body).at_css("meta[name=csrf-token]")["content"]
    headers = {"Origin" => "http://127.0.0.1", "X-CSRF-Token" => csrf, "Accept" => "text/vnd.turbo-stream.html"}
    draft = {id: "welcome", title: "Test", seconds: 2, replace: true, token: SecureRandom.uuid}
    Studio::Mastering.stub(:call, draft) do
      post studio_previews_path(id: "welcome", title: "Test", type: "trailer", description: "Example"),
        params: "abcd", headers: headers.merge("Content-Type" => "application/octet-stream")
    end
    assert_response :success
    assert_equal "text/vnd.turbo-stream.html", response.media_type
    assert_includes response.body, "Replace published audio"
    assert_includes response.body, "data-turbo-confirm"
    url = studio_preview_path(draft[:token], format: :mp3)
    Studio::Mastering.stub(:path_for, Rails.public_path.join("rain.mp3")) do
      get url, headers: {"Range" => "bytes=0-1"}
      assert_response :partial_content
      assert_equal 2, response.body.bytesize
    end
    other = open_session
    other.host! "127.0.0.1"
    other.get url
    assert_equal 404, other.response.status
    post studio_preview_publication_path(SecureRandom.uuid), headers: headers
    assert_response :forbidden
    Studio::Publication.stub(:call, true) do
      post studio_preview_publication_path(draft[:token]), headers: headers
      assert_response :success
      assert_includes response.body, "Pushed to GitHub"
      post studio_preview_publication_path(draft[:token]), headers: headers
      assert_response :forbidden
    end
  end
end
