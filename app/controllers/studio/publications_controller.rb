module Studio
  class PublicationsController < BaseController
    def create
      return head :forbidden unless session[:review_token] == params[:preview_id]
      Publication.call(params[:preview_id])
      session.delete(:review_token)
      @message = "Pushed to GitHub. Pages is building your site and feed."
      render formats: :turbo_stream
    rescue Publication::Error => error
      @message = error.message
      render formats: :turbo_stream, status: :unprocessable_content
    end
  end
end
