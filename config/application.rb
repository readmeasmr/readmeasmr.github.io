require_relative "boot"
require "rails"
require "active_model/railtie"
require "active_job/railtie"
require "action_controller/railtie"
require "action_view/railtie"
require "rails/test_unit/railtie"

Bundler.require(*Rails.groups)

module ReadmeAsmr
  class Application < Rails::Application
    config.load_defaults 8.1
    config.active_agent.show_previews = false
    config.content_security_policy_nonce_generator = ->(request) { SecureRandom.base64(16) if request.path.start_with?("/studio") }
    config.active_agent.telemetry.enabled = false
    config.filter_parameters += %i[token description title]
    config.action_dispatch.default_headers["Cross-Origin-Resource-Policy"] = "same-origin"
    config.assets.paths << File.join(Gem.loaded_specs.fetch("activeagent").full_gem_path, "lib/active_agent/browser")
  end
end
