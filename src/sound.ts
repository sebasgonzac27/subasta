// Synthesized with WebAudio so there are no audio files to ship.
let context: AudioContext | undefined

const NOTES = {
  open: [523, 659, 784],
  bid: [880, 1175],
  tick: [440],
  award: [523, 659, 784, 1047, 784, 1047],
}

export function play(name: keyof typeof NOTES) {
  context ??= new AudioContext()
  void context.resume()
  NOTES[name].forEach((frequency, i) => {
    const start = context!.currentTime + i * 0.12
    const oscillator = context!.createOscillator()
    const gain = context!.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.25, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25)
    oscillator.connect(gain).connect(context!.destination)
    oscillator.start(start)
    oscillator.stop(start + 0.25)
  })
}
