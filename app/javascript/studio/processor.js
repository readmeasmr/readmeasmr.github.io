class MicInput extends AudioWorkletProcessor {
  samples = new Float32Array(1600)
  length = 0
  process(inputs) {
    const data = inputs[0][0]
    if (data)
      for (const sample of data) {
        this.samples[this.length++] = sample
        if (this.length === this.samples.length) {
          this.port.postMessage(this.samples)
          this.length = 0
        }
      }
    return true
  }
}
registerProcessor('mic-input', MicInput)
