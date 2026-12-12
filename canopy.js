// An interpretive model of the physical study, with a fixed drum and pivoting ribs.
// Project spherical panels from world coordinates, drawing their back faces first.
(() => {
  const canvas = document.querySelector('.canopy');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const orbit = document.querySelector('#model-orbit');
  const study = canvas.closest('[data-roof-study]');
  const output = study.querySelector('[data-angle]');
  const turn = Math.PI * 2;
  const rad = Math.PI / 180;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const initial = 312;
  let yaw = initial, elevation = 24;
  let opened = Number(study.querySelector('input[type=range]').value) / 24;
  let dirty = 0, drag;
  let width, height, size, sinX, cosX, sinY, cosY;
  function project(x,y,z) {
    const across = x * cosY + z * sinY;
    const depth = z * cosY - x * sinY;
    const down = depth * sinX - y * cosX;
    const towards = depth * cosX + y * sinX;
    const scale = 5 / (5 - towards);
    return [width * .5 + size * across * scale, height * .5 + size * (down * scale + .29 * cosX), towards];
  }
  function ring(angle, radius=1, h=0) {
    return project(Math.cos(angle)*radius,h,Math.sin(angle)*radius);
  }
  function curve(count, point) {
    return Array.from({length:count+1}, (_,i) => point(i/count));
  }
  function trace(points, stroke, weight, fill) {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function render() {
    dirty = 0;
    if (!orbit.checked || canvas.closest('[inert]')) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(width*density)) canvas.width = Math.round(width*density);
    if (canvas.height !== Math.round(height*density)) canvas.height = Math.round(height*density);
    ctx.setTransform(density,0,0,density,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.lineJoin = ctx.lineCap = 'round';
    sinY = Math.sin(yaw*rad); cosY = Math.cos(yaw*rad);
    cosX = Math.cos(elevation*rad); sinX = Math.sin(elevation*rad);
    size = Math.min(width*.37,height/(1.86+.77*sinX));
    const lat = (t) => Math.PI * .436 * t;
    const rib = (a,t) => ring(a,Math.cos(lat(t)),Math.sin(lat(t))*.92);
    const unit = clamp(size/170,.55,1.5);
    // Diagram scale, compass ticks, shadow and a machined glass plinth.
    for (let i=0;i<72;i++) {
      const a=i*turn/72;
      trace([ring(a,1.124,-.049),ring(a,i%6 ? 1.15:1.19,-.049)],i%6?'#b9dcec59':'#fae5bddb',unit);
    }
    const ellipse = (r,h) => curve(100,t=>ring(t*turn,r,h));
    trace(ellipse(1.08,-.09),'#1c2b34',3*unit,'#09161da8');
    trace(ellipse(1.08,-.045),'#c7f5ff96',unit,'#95c7d838');
    trace(ellipse(1,-.018),'#162c39',6*unit,'#06152238');
    trace(ellipse(.997,0),'#ffefd0bf',1.6*unit);
    const faces=[];
    // A fixed quarter shell with a round opening. Six mobile ribs share the cap.
    const opening = .56;
    const start = -opening;
    const span = (.16+.84*opened)*(turn-opening*2);
    const angles = Array.from({length:7},(_,i)=>start-span*i/6);
    function surface(a,b,solid) {
      const points=curve(20,t=>rib(a,t)).concat(curve(20,t=>rib(b,1-t)));
      const mid=(a+b)*.5;
      const depth = rib(mid,.4)[2];
      const shine = Math.pow(Math.abs(Math.cos(mid-yaw*rad+.36)),15);
      const face = Math.sin(mid-yaw*rad);
      const alpha = .075+.22*shine+.06*(1-Math.abs(face));
      const tint = solid ? 'rgba(13,40,53,.95)' : 'rgba(176,225,243,'+alpha+')';
      faces.push({depth,paint:()=>trace(points,tint,.55,tint)});
    }
    for(let i=0;i<angles.length-1;i++) {
      const a=angles[i], delta=(angles[i+1]-a)/10;
      for(let j=0;j<10;j++) surface(a+j*delta,a+(j+1)*delta,false);
    }
    // Hoop section around the circular hatch. Its boundary lies on the shell.
    const hole = t => Math.sqrt(Math.max(0,1-((t-.391)/.337)**2))*.414;
    for(let i=0;i<2;i++) {
      const sign=i?-1:1;
      const points=curve(40,t=>rib(sign*opening,t)).concat(curve(60,t=>rib(sign*hole(1-t),1-t)));
      const depth = rib(.28*sign,.4)[2];
      faces.push({depth,paint:()=>trace(points,'#87abbc',.65,'#112d3b')});
      const edge=curve(45,t=>rib(sign*hole(t*.674+.054),t*.674+.054));
      faces.push({depth:depth+.01,paint:()=>trace(edge,'#d0e5e8b5',1.4*unit)});
    }
    for(const [i,a] of [...angles,opening].entries()) {
      const pts=curve(32,t=>rib(a,t));
      faces.push({depth:rib(a,.4)[2]+.025,paint:()=>{
        trace(pts,'#0a1d29',5.8*unit);
        trace(pts,i===6?'#ffcb8b':'#c1e2ed',2.5*unit);
        trace(pts.map(([x,y])=>[x+.8*unit,y]),'#ffffffbd',.65*unit);
        const [x,y]=pts[0];
        ctx.beginPath();ctx.arc(x,y,3*unit,0,turn);ctx.fillStyle='#f2c086';ctx.fill();
      }});
    }
    faces.sort((a,b)=>a.depth-b.depth).forEach(f=>f.paint());
    trace(ellipse(.21,.908),'#0c2532',5*unit,'#203d4e');
    trace(ellipse(.21,.95),'#e2f3ffa6',1.5*unit,'#35586b');
    trace(ellipse(.107,.953),'#9dbcc8',unit,'#183343');
    trace(ellipse(.043,.965),null,0,'#ffce99');
    const degrees = ((Math.round(yaw)%360)+360)%360;
    canvas.setAttribute('aria-valuenow',degrees);
    output.textContent=String(degrees).padStart(3,'0')+'°';
  }
  function refresh() {
    if (!dirty) dirty = requestAnimationFrame(render);
  }
  canvas.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw,elevation};
  });
  canvas.addEventListener('pointermove',e=>{
    if (drag?.id !== e.pointerId) return;
    yaw = drag.yaw + 240*(e.clientX-drag.x)/canvas.clientWidth;
    elevation = clamp(drag.elevation + 85*(e.clientY-drag.y)/canvas.clientHeight,8,63);
    refresh();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  canvas.addEventListener('keydown',e=>{
    const delta = {ArrowLeft:-5,ArrowDown:-5,ArrowRight:5,ArrowUp:5}[e.key];
    if (delta) yaw+=delta;
    else if (e.key==='Home') yaw=0;
    else if (e.key==='End') yaw=359;
    else return;
    e.preventDefault();
    refresh();
  });
  study.querySelector('.orbit-home').addEventListener('click',()=>{
    yaw = initial; elevation = 24; refresh();
  });
  study.addEventListener('roof:paint',e=>{opened=e.detail;refresh();});
  orbit.hidden = false;
  document.querySelector('[for="model-orbit"]').hidden = false;
  orbit.checked = true;
  orbit.addEventListener('change',refresh);
  new ResizeObserver(refresh).observe(canvas);
  new MutationObserver(refresh).observe(canvas.closest('.cover-plate'),{attributes:true,attributeFilter:['inert']});
  refresh();
})();
