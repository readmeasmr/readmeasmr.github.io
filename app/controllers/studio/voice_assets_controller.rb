module Studio
  class VoiceAssetsController < BaseController
    # Rails normally rejects script-tag GETs. This is an immutable, public
    # engine bundle. No session data is rendered into the JavaScript.
    skip_forgery_protection only: :show, if: -> { params[:asset] == VoiceAssets::ENGINE }

    def show
      return head :forbidden if request.headers["Sec-Fetch-Site"] == "cross-site"

      path = VoiceAssets.path_for(params[:asset])
      type = path.extname == ".js" ? "text/javascript" : "application/gzip"
      send_file path, type: type, disposition: "inline"
    rescue VoiceAssets::Error
      head :not_found
    end
  end
end
