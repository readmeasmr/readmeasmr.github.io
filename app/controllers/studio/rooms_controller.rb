module Studio
  class RoomsController < BaseController
    def show
      # The worker bundled in vosk-browser generates WASM bindings at runtime.
      response.headers["Content-Security-Policy"] = [
        "default-src 'self'", "script-src 'self' 'nonce-#{content_security_policy_nonce}' 'unsafe-eval'",
        "connect-src 'self' blob: data:", "media-src 'self' blob:", "worker-src 'self' blob:",
        "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'"
      ].join("; ")
      @voice = TeleprompterAgent.voice_options
      @scripts = {
        trailer: Rails.root.join("config/readings/trailer.md").read,
        first: first_reading, custom: ""
      }
    end

    private

    def first_reading
      reading = Rails.root.join("README.md").read.split("## Project links").first.split("## Getting started").last
      "Good evening. I’m Justin Bowen. Tonight we’re reading our own README dot M D.\n\n" \
        "Getting started.#{reading.gsub(/^#+ /, "").rstrip}\n\nEnd of file.\n\nGood night."
    end
  end
end
