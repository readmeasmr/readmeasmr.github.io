require "test_helper"
require "digest"
require "open3"

class Studio::PublicationTest < ActiveSupport::TestCase
  setup do
    @root = Pathname(Dir.mktmpdir)
    @repository = @root.join("remote.git")
    @show = { "base" => "https://readmeasmr.com/", "ownerEmail" => "hello@readmeasmr.com",
      "name" => "Demo", "author" => "Test", "description" => "Test show", "episodes" => [] }
    @root.join("show.json").write(JSON.generate(@show))
    git("init", "-b", "main")
    git("add", "show.json")
    git("-c", "user.name=Test", "-c", "user.email=test@example.org", "commit", "-m", "Fixture")
    git("clone", "--bare", ".", @repository.to_s)
  end

  teardown { FileUtils.remove_entry(@root) }

  test "publish is isolated and single use, rejects stale releases and keeps old media on replacement" do
    first, stale = prepare, prepare
    assert publish(first)
    released = remote_episode
    assert_equal "welcome", released.fetch("media")
    assert_equal "first", git("--git-dir=remote.git", "show", "main:episodes/welcome.mp3")
    assert_equal %w[episodes/welcome.mp3 show.json], git("--git-dir=remote.git", "ls-tree", "-r", "--name-only", "main").lines.map(&:strip)
    assert_equal @show, JSON.parse(@root.join("show.json").read)
    assert_equal [ released ], Studio::Publication.catalog(root: @root).fetch("episodes")
    assert_raises(Studio::Publication::Error) { publish(first) }
    assert_match(/changed/, assert_raises(Studio::Publication::Error) { publish(stale) }.message)

    replacement = prepare(previous: released, audio: "second")
    assert publish(replacement)
    updated = remote_episode
    assert_equal released.values_at("id", "date"), updated.values_at("id", "date")
    assert_equal [ "welcome" ], updated.fetch("previousMedia")
    assert_equal "second", git("--git-dir=remote.git", "show", "main:episodes/#{updated.fetch("media")}.mp3")
    assert_equal "first", git("--git-dir=remote.git", "show", "main:episodes/welcome.mp3")
  end

  test "rejects modified preview bytes and never publishes a replacement file" do
    token = prepare
    Studio::Mastering.path_for(token, root: @root).write("other")
    assert_raises(Studio::Publication::Error) { publish(token) }
    assert_equal git("rev-parse", "main"), git("--git-dir=remote.git", "rev-parse", "main")
  end

  test "rejects invalid catalog metadata before pushing" do
    token = prepare
    path = Studio::Mastering.path_for(token, root: @root).dirname.join("review.json")
    review = JSON.parse(path.read)
    review.fetch("episode")["seconds"] = 0
    path.write(JSON.generate(review))
    assert_raises(Studio::Publication::Error) { publish(token) }
    assert_equal git("rev-parse", "main"), git("--git-dir=remote.git", "rev-parse", "main")
  end

  private

  def git(*args)
    output, error, status = Open3.capture3("git", *args, chdir: @root)
    assert status.success?, error
    output
  end

  def remote_episode
    episodes = JSON.parse(git("--git-dir=remote.git", "show", "main:show.json")).fetch("episodes")
    assert_equal 1, episodes.size
    episodes.first
  end

  def prepare(previous: nil, audio: "first")
    token = SecureRandom.uuid
    folder = @root.join("tmp/masters", token)
    folder.mkpath
    folder.join("preview.mp3").write(audio)
    episode = { id: "welcome", title: "Test", description: "Test description", seconds: 5, type: "trailer" }
    folder.join("review.json").write(JSON.generate(episode: episode, previous: previous, sha256: Digest::SHA256.hexdigest(audio)))
    token
  end

  def publish(token)
    Studio::Publication.call(token, root: @root, repository: @repository)
  end
end
