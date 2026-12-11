export function setupCinema(canvas, transport, reducedMotion) {
  const ctx = canvas.getContext('2d');
  const {width:w, height:h} = canvas;
  const samples = new Float32Array(512);
  const stars = Array.from({length:103}, (_, i) => [(i*71.31)%w, (i*19.71)%(h*.53), i%11 === 0 ? 2 : 1]);
  const sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#091322');
  sky.addColorStop(.67,'#23464e');
  sky.addColorStop(1,'#122c38');
  function draw() {
    const time = reducedMotion.matches ? 0 : transport.position;
    ctx.fillStyle = sky;
    ctx.fillRect(0,0,w,h);
    for (const [x,y,r] of stars) {
      ctx.fillStyle = '#c3ece0';
      ctx.globalAlpha = .45 + .25 * Math.sin(x + time);
      ctx.fillRect(x,y,r,r);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#cdebd9';
    ctx.beginPath();
    ctx.arc(w*.5,h*.28,48,.84,5.15);
    ctx.quadraticCurveTo(w*.5-31,h*.28+6,w*.5+32,h*.28+36);
    ctx.fill();
    ctx.fillStyle = '#182f3c';
    ctx.beginPath();
    ctx.moveTo(0,h*.61);
    for (let x=0;x<=w;x+=28) ctx.lineTo(x,h*.60 + 17*Math.sin(x*.024)+11*Math.cos(x*.047));
    ctx.lineTo(w,h*.68);
    ctx.lineTo(0,h*.68);
    ctx.fill();
    samples.fill(0);
    if (transport.playing && !reducedMotion.matches) transport.synth.analyser.getFloatTimeDomainData(samples);
    for (let i=0;i<17;i++) {
      const breadth=25+i*16;
      ctx.strokeStyle = 'rgba(145,216,202,' + (.68-i*.028) + ')';
      ctx.beginPath();
      for(let x=0;x<=64;x++) {
        const y=h*.665+i*6+Math.sin(x*.31+time*2+i)*1.9+samples[x*7]*23;
        const px=w/2-breadth+x*breadth/32;
        if (x) ctx.lineTo(px,y);
        else ctx.moveTo(px,y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle='#97d3c4';
    ctx.beginPath();
    samples.forEach((v,i) => {
      const x=18+i*(w-36)/511, y=h-16-v*43;
      if (i) ctx.lineTo(x,y);
      else ctx.moveTo(x,y);
    });
    ctx.stroke();
  }
  return draw;
}
