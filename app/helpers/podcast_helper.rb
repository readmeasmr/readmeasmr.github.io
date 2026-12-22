module PodcastHelper
  def listener_importmap
    Importmap::Map.new.tap { |map| map.draw(Rails.root.join("config/listener.rb")) }
  end
end
