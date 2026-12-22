class PodcastController < ApplicationController
  layout false

  def show
    @podcast = Podcast.load
  end

  def feed
    @podcast = Podcast.load
    head :not_found unless @podcast.live?
  end

  def audio
    path = Podcast.load.audio[params[:name]]
    return head :not_found unless path

    serve_audio(path)
  end
end
