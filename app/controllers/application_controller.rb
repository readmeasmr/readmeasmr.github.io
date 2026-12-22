class ApplicationController < ActionController::Base
  private

  # Let Rack handle HEAD and byte ranges for seeking without loading an MP3
  # into Ruby memory. Callers resolve names against a catalog or a draft token.
  def serve_audio(path)
    status, headers, body = Rack::Files.new(path.dirname.to_s).serving(request, path.to_s)
    self.status = status
    response.headers.merge!(headers)
    response.content_type = "audio/mpeg"
    self.response_body = body
  end
end
