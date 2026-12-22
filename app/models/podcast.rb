require "time"

# A release is the catalog and exactly the audio it names. Keep both versioned
# together so a Pages build can be reproduced from a single Git commit.
class Podcast
  SLUG = /\A[a-z0-9]+(?:-[a-z0-9]+)*\z/
  Episode = Data.define(:id, :title, :description, :date, :seconds, :type, :url, :bytes, :media)
  attr_reader :episodes, :name, :author, :description, :base, :email, :audio

  def self.load
    new(JSON.parse(Rails.root.join("show.json").read))
  end

  def initialize(data, directory: Rails.root.join("episodes"))
    @name, @author, @description, @base, @email = data.values_at("name", "author", "description", "base", "ownerEmail")
    raise ArgumentError, "Unexpected domain" unless base == "https://readmeasmr.com/"
    @audio = {}
    @episodes = data.fetch("episodes").map { |entry| episode(entry, directory) }.sort_by(&:date).reverse
    raise ArgumentError, "Invalid public contact" if live? && !email.to_s.match?(/\A[^\s@]+@[^\s@]+\.[^\s@]+\z/)
    %i[id url].each do |attribute|
      raise ArgumentError, "Duplicate #{attribute}" unless episodes.map(&attribute).uniq.size == episodes.size
    end
  end

  def live?
    episodes.any?
  end

  private

  def episode(data, directory)
    id, title, text, seconds, type, url, bytes = data.values_at("id", "title", "description", "seconds", "type", "url", "bytes")
    date = Time.iso8601(data.fetch("date")).utc
    unless SLUG.match?(id) && title.present? && text.present? && date <= Time.current &&
        seconds.is_a?(Integer) && seconds.positive? && %w[full trailer bonus].include?(type)
      raise ArgumentError, "Invalid episode metadata"
    end

    if url
      uri = URI.parse(url)
      raise ArgumentError, "Invalid enclosure" unless uri.is_a?(URI::HTTPS) && uri.host && bytes.is_a?(Integer) && bytes.positive?
      media = url
    else
      current = data.fetch("media", id)
      [current, *data.fetch("previousMedia", [])].each do |slug|
        raise ArgumentError, "Invalid audio name" unless SLUG.match?(slug) && !audio.key?(slug)
        file = directory.join("#{slug}.mp3")
        raise ArgumentError, "Missing audio" unless file.file? && file.size.positive? && !file.symlink?
        audio[slug] = file
      end
      media = "audio/#{current}.mp3"
      url = base + media
      bytes = audio.fetch(current).size
    end
    Episode.new(id, title, text, date, seconds, type, url, bytes, media)
  end
end
