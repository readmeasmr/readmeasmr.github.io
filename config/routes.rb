Rails.application.routes.draw do
  root "podcast#show"
  get "feed.xml", to: "podcast#feed", defaults: { format: :xml }, as: :feed
  get "audio/:name.mp3", to: "podcast#audio", as: :episode_audio

  unless Rails.env.production?
    namespace :studio do
      root to: "rooms#show"
      get "voice/:asset", to: "voice_assets#show", constraints: { asset: /vosk\.js|english-0\.15\.tar\.gz/ }, format: false, as: :voice_asset
      resources :previews, only: [:create, :show] do
        resource :publication, only: :create
      end
    end
  end
end
