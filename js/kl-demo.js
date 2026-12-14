(() => {
  const root=document.getElementById('kl-demo'); if(!root)return;
  const mean=document.getElementById('kl-mean'),sd=document.getElementById('kl-sd'),button=document.getElementById('kl-play');
  let playing=false,last=0,phase=0;
  const density=(x,m,s)=>Math.exp(-.5*((x-m)/s)**2)/(s*Math.sqrt(2*Math.PI));
  function draw(){
    const m=+mean.value,s=+sd.value;
    document.getElementById('kl-mean-value').textContent=m.toFixed(2);
    document.getElementById('kl-sd-value').textContent=s.toFixed(2);
    const path=(mu,sigma)=>Array.from({length:401},(_,i)=>{const x=-8+i*.04;return `${i?'L':'M'}${(55+i*1.25).toFixed(2)},${(250-150*density(x,mu,sigma)).toFixed(2)}`;}).join(' ');
    document.getElementById('kl-p-path').setAttribute('d',path(0,1));
    document.getElementById('kl-q-path').setAttribute('d',path(m,s));
    const forward=Math.log(s)+(1+m*m)/(2*s*s)-.5;
    const reverse=-Math.log(s)+(s*s+m*m)/2-.5;
    document.getElementById('kl-forward').textContent=Math.max(0,forward).toFixed(3)+' nats';
    document.getElementById('kl-reverse').textContent=Math.max(0,reverse).toFixed(3)+' nats';
    document.getElementById('kl-reading').textContent=forward<1e-9
      ? 'The distributions match. The KL penalty is zero.'
      : Math.abs(s-1)<1e-9
        ? 'Only the means differ. For these two Gaussians with equal spread, both directions give the same score.'
        : s<1
          ? 'The distribution for this site is narrower than the prior. Samples concentrate near the site mean, so the VAE incurs a penalty even if the means match.'
          : 'The distribution for this site is wider than the prior. It gives more weight to values far from the centre of the prior, increasing the VAE penalty.';
  }
  function stop(){playing=false;button.textContent='Animate mean';}
  [mean,sd].forEach(input=>input.addEventListener('input',()=>{stop();draw();}));
  button.addEventListener('click',()=>{playing=!playing;button.textContent=playing?'Pause':'Animate mean';});
  document.getElementById('kl-match').addEventListener('click',()=>{stop();mean.value=0;sd.value=1;draw();});
  function frame(t){if(playing&&t-last>50&&!document.hidden){phase+=.025;mean.value=(3*Math.sin(phase)).toFixed(2);draw();last=t;}requestAnimationFrame(frame);}
  draw();requestAnimationFrame(frame);
})();
