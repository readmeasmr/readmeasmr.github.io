module Studio
  class BaseController < ApplicationController
    prepend_before_action :local_only
    layout false

    private

    def local_only
      response.headers["Cache-Control"] = "private, no-store"
      response.headers["Referrer-Policy"] = "no-referrer"
      response.headers["Permissions-Policy"] = "microphone=(self), camera=()"
      response.headers["X-Frame-Options"] = "DENY"
      return head :forbidden unless request.local? && %w[127.0.0.1 localhost].include?(request.host)

      if !request.get? && !request.head? && request.origin != request.base_url
        head :forbidden
      end
    end
  end
end
