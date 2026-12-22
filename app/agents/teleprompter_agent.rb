class TeleprompterAgent < ActiveAgent::Base
  voice_with :vosk, model: "/studio/voice/english-0.15.tar.gz", sample_rate: 16_000
end
