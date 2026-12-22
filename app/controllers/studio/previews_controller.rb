module Studio
  class PreviewsController < BaseController
    def create
      return head :unsupported_media_type unless request.media_type == "application/octet-stream"
      details = params.permit(:id, :title, :description, :type, :processing).to_h.symbolize_keys
      return head :bad_request unless %i[id title description type].all? { |key| details.key?(key) }

      @draft = Mastering.call(io: request.body, **details)
      session[:review_token] = @draft.fetch(:token)
      render formats: :turbo_stream
    rescue Mastering::Error => error
      render plain: error.message, status: :unprocessable_content
    end

    def show
      return head :not_found unless session[:review_token] == params[:id]
      serve_audio Mastering.path_for(params[:id])
    rescue Mastering::Error
      head :not_found
    end
  end
end
