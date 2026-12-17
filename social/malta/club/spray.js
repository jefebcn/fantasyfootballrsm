// Vernice spray (macchie, colature, puntini) e filtro «pennello secco» per i post in stile club.
// spray([{x,y,r,colate,colore}], seme): x,y,r in px; colate = quante gocce cadono dal bordo basso.
(function(){
  const NS='http://www.w3.org/2000/svg';
  let s=1;const rnd=()=>{s=(s*16807)%2147483647;return (s-1)/2147483646};
  const el=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
  window.spray=function(macchie,seme){
    s=seme||7;
    const svg=el('svg',{class:'spray',viewBox:'0 0 1080 1350'});
    const defs=el('defs',{});
    defs.innerHTML=`<filter id="morbido" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="3" seed="${s%97}"/><feDisplacementMap in="SourceGraphic" scale="70"/><feGaussianBlur stdDeviation="3"/></filter>
<filter id="secco" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".006 .22" numOctaves="2" seed="9" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 7.2" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>`;
    svg.appendChild(defs);
    for(const m of macchie){
      const c=m.colore||'var(--acc)';
      const g=el('g',{style:`fill:${c}`});
      const nuvola=el('g',{filter:'url(#morbido)',opacity:m.opacita||1});
      for(let i=0;i<9;i++)nuvola.appendChild(el('circle',{cx:m.x+(rnd()-.5)*m.r*1.1,cy:m.y+(rnd()-.5)*m.r*.7,r:m.r*(.45+rnd()*.4)}));
      g.appendChild(nuvola);
      for(let i=0;i<(m.colate||0);i++){
        const x=m.x+(rnd()-.5)*m.r*1.3,w=10+rnd()*16,h=m.r*.4+rnd()*m.r*1.3,y=m.y+m.r*.15;
        g.appendChild(el('rect',{x:x-w/2,y,width:w,height:h,rx:w/2}));
        g.appendChild(el('circle',{cx:x,cy:y+h-w*.2,r:w*.72}));
      }
      for(let i=0;i<140;i++){const a=rnd()*6.283,d=m.r*(.7+rnd()*1.1);g.appendChild(el('circle',{cx:m.x+Math.cos(a)*d,cy:m.y+Math.sin(a)*d*.8,r:.8+rnd()*3.2,opacity:.5+rnd()*.5}))}
      svg.appendChild(g);
    }
    document.body.insertBefore(svg,document.querySelector('.dopo-spray'));
  };
  if(location.search.includes('lime'))document.documentElement.classList.add('lime');
})();
