namespace :voice do
  desc "Verify and cache the browser speech model for offline use"
  task install: :environment do
    Studio::VoiceAssets.install
    puts "Open http://127.0.0.1:8292/studio for the recording room."
  end
end
