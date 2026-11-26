let audio: AudioContext | undefined
let clapNoise: AudioBuffer | undefined

function click(context: AudioContext, when: number) {
  const tone = context.createOscillator()
  const volume = context.createGain()
  tone.frequency.setValueAtTime(940, when)
  tone.frequency.exponentialRampToValueAtTime(220, when + 0.035)
  volume.gain.setValueAtTime(0.001, when)
  volume.gain.exponentialRampToValueAtTime(0.13, when + 0.002)
  volume.gain.exponentialRampToValueAtTime(0.001, when + 0.045)
  tone.connect(volume).connect(context.destination)
  tone.start(when)
  tone.stop(when + 0.05)
}

function applaud(context: AudioContext, when: number) {
  // Short, independently timed noise bursts mimic several pairs of hands.
  if (!clapNoise) {
    clapNoise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.12), context.sampleRate)
    const noise = clapNoise.getChannelData(0)
    for (let sample = 0; sample < noise.length; sample++) noise[sample] = Math.random() * 2 - 1
  }
  for (let person = 0; person < 4; person++) {
    let time = when + Math.random() * 0.14
    for (let beat = 0; beat < 4; beat++) {
      const burst = context.createBufferSource()
      const band = context.createBiquadFilter()
      const volume = context.createGain()
      burst.buffer = clapNoise
      band.type = 'bandpass'
      band.frequency.value = 1400 + Math.random() * 1000
      band.Q.value = 0.7
      volume.gain.setValueAtTime(0.001, time)
      volume.gain.exponentialRampToValueAtTime(0.23 - beat * 0.025, time + 0.003)
      volume.gain.exponentialRampToValueAtTime(0.001, time + 0.09)
      burst.connect(band).connect(volume).connect(context.destination)
      burst.start(time)
      time += 0.16 + Math.random() * 0.09
    }
  }
}

export function playTransition(celebrate: boolean): void {
  if (typeof AudioContext === 'undefined') return
  try {
    const context = audio ??= new AudioContext()
    const play = () => {
      const when = context.currentTime
      click(context, when)
      if (celebrate) applaud(context, when + 0.07)
    }
    if (context.state === 'running') play()
    else void context.resume().then(play).catch(() => {})
  } catch {
    // Audio may be disabled at browser level. A move still succeeds.
  }
}
