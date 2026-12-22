xml.instruct!
xml.rss version: "2.0", "xmlns:itunes" => "http://www.itunes.com/dtds/podcast-1.0.dtd", "xmlns:atom" => "http://www.w3.org/2005/Atom" do
  xml.channel do
    xml.title @podcast.name
    xml.link @podcast.base
    xml.atom :link, href: @podcast.base + "feed.xml", rel: "self", type: "application/rss+xml"
    xml.language "en-US"
    xml.description @podcast.description
    xml.itunes :author, @podcast.author
    xml.itunes :owner do
      xml.itunes :name, @podcast.author
      xml.itunes :email, @podcast.email
    end
    xml.itunes :image, href: @podcast.base + "cover.jpg"
    xml.itunes :category, text: "Health & Fitness" do
      xml.itunes :category, text: "Mental Health"
    end
    xml.itunes :category, text: "Technology"
    xml.itunes :explicit, "false"
    xml.itunes :type, "episodic"
    @podcast.episodes.each do |episode|
      xml.item do
        xml.title episode.title
        xml.description episode.description
        xml.link "#{@podcast.base}##{episode.id}"
        xml.guid "readmeasmr.com/#{episode.id}", isPermaLink: "false"
        xml.pubDate episode.date.rfc2822
        xml.itunes :duration, episode.seconds
        xml.itunes :episodeType, episode.type
        xml.itunes :explicit, "false"
        xml.enclosure url: episode.url, length: episode.bytes, type: "audio/mpeg"
      end
    end
  end
end
