// Deterministic stereo texture. Filtered layers of noise and individual, panned drops.
import {execFileSync} from 'node:child_process'
let seed=478
function random(){seed=seed*16807%2147483647;return seed/2147483647}
const hz=44100, length=120*hz, samples=new Float32Array(length*2)
const tau=Math.PI*2
for(let channel=0;channel<2;channel++){
  let low=0, mid=0, slow=0
  for(let i=0;i<length;i++){
    const phase=tau*i/length
    const wind=.8+.09*Math.sin(phase*5)+.05*Math.cos(phase*13+channel)+.04*Math.sin(phase*23)
    const white=random()-.5
    low+=.016*(white-low)
    slow+=.003*(low-slow)
    mid+=.24*(white-mid)
    samples[2*i+channel]=wind*(.85*(low-slow)+.19*mid+.018*white)
  }
}
for(let j=0;j<16500;j++){
  const start=Math.floor(length*random()), pan=random(), decay=.003+random()*.015
  const tone=tau*(420+random()**2*3100)/hz, amplitude=.012+.064*random()**5
  let noise=0
  for(let k=0;k<decay*hz*6;k++){
    const t=k/(decay*hz), i=2*((start+k)%length)
    noise+=.4*(random()-.5-noise)
    const drop=amplitude*(1-Math.exp(-14*t))*Math.exp(-t)*(noise*2+.45*Math.sin(k*tone*(1+.04*t)))
    samples[i]+=drop*(1-pan)
    samples[i+1]+=drop*pan
  }
}
execFileSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar',String(hz),'-ac','2','-i','pipe:0','-af','volume=0.62','-b:a','128k','web/rain.mp3'],{input:samples})
