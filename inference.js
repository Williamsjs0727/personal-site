// Phase 1 represents continuous facility support, never a network hop.
// The application sends a request down to compute. Output travels back up.
export const phases = [
  {layer:1, duration:3000, direction:'power', zh:'持续供能　·　数据中心 → GPU 服务器', en:'Power supply　·　Data centre → GPU servers'},
  {layer:4, duration:3000, direction:'send', zh:'整理输入　·　AI 应用', en:'Prepare input　·　Application'},
  {layer:3, duration:3300, direction:'down', zh:'请求下行　·　AI 应用 → 模型服务', en:'Request　·　Application → Model service'},
  {layer:2, duration:3600, direction:'down', zh:'请求下行　·　模型服务 → GPU 集群', en:'Request　·　Model service → GPUs'},
  {layer:3, duration:3200, direction:'up', zh:'结果上行　·　GPU 集群 → 模型服务', en:'Response　·　GPUs → Model service'},
  {layer:4, duration:3200, direction:'up', zh:'结果上行　·　模型服务 → AI 应用', en:'Response　·　Model service → Application'}
]
export const lengthMs = phases.reduce((sum,p)=>sum+p.duration,0)
const clamp = n=>Math.min(1,Math.max(0,n))
const smooth = n=>clamp(n)**2*(3-2*clamp(n))
export function timeAt(i, fraction=0) {
  return phases.slice(0,i).reduce((sum,p)=>sum+p.duration,0)+phases[i].duration*clamp(fraction)
}
export function sample(ms) {
  let i=0
  while(i<phases.length-1 && ms>=phases[i].duration)ms-=phases[i++].duration
  const phase=phases[i]
  const progress=clamp(ms/phase.duration)
  return {...phase,i,progress}
}

// Each of the six equal-width controls represents its own duration.
export function timeOnStrip(fraction){
  const position=clamp(fraction)*phases.length
  const i=Math.min(phases.length-1,Math.floor(position))
  return timeAt(i,position-i)
}

export function bindTimeline(strip,seek){
  // A tap still visits a single step. A horizontal drag on the same strip
  // seeks continuously. Let the browser keep vertical scrolling and zoom.
  let drag=null,pending=0,suppressClick=false
  function scrub(){
    pending=0
    if(drag?.active)seek(timeOnStrip((drag.x-drag.left)/drag.width),'scrub')
  }
  strip.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return
    suppressClick=false
    const {left,width}=strip.getBoundingClientRect()
    drag={start:e.clientX,y:e.clientY,id:e.pointerId,left,width}
  })
  strip.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    if(!drag.active){
      const dx=Math.abs(e.clientX-drag.start),dy=Math.abs(e.clientY-drag.y)
      if(dy>6&&dy>dx){drag=null;return}
      if(dx<6)return
      strip.setPointerCapture(e.pointerId)
      drag.active=suppressClick=true
      strip.dataset.seeking=''
    }
    drag.x=e.clientX
    if(!pending)pending=requestAnimationFrame(scrub)
  })
  function release(e){
    // On touch, transferring implicit capture from a child button to the
    // strip fires a bubbling loss on that button. The drag is still active.
    if(e.type==='lostpointercapture'&&e.target!==strip)return
    if(e.pointerId!==drag?.id)return
    cancelAnimationFrame(pending)
    pending=0
    if(e.type==='pointerup'&&drag.active){drag.x=e.clientX;scrub()}
    delete strip.dataset.seeking
    drag=null
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])strip.addEventListener(type,release)
  strip.addEventListener('pointerleave',()=>{if(!drag?.active)drag=null})
  strip.addEventListener('click',e=>{
    if(suppressClick&&e.detail){e.preventDefault();e.stopPropagation()}
    suppressClick=false
  },true)
}

function install(diagram) {
  const one = selector=>diagram.querySelector(selector)
  const all = selector=>[...diagram.querySelectorAll(selector)]
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const planes=all('[data-plane]'), labels=all('[data-layer]'), notes=all('[data-frame]')
  const steps=all('.stack-progress button'), play=one('.stack-play')
  const prev=one('.stack-prev'), next=one('.stack-next')
  const position=one('.stack-position'), route=one('.stack-route')
  const rack=all('.rack-lamps path'), scan=one('.rack-scan'), power=one('.power-flow')
  const bus=one('.gpu-bus'), cores=all('.gpu-cores rect')
  const routes=one('.model-routing path'), ring=one('.model-routing ellipse')
  const lines=all('.app-lines path'), bubble=one('.app-bubble')
  const pulse=one('.stack-pulse'), packet=one('.packet'), track=one('.track')
  const traces=all('.stack-pulse>path'), tail=one('.packet-tail')
  const attr=(el,name,value)=>el.setAttribute(name,String(value))
  let elapsed=0, started=0, raf=0, playing=false, current=null, distance=0,renderer=null
  const pad=n=>String(n).padStart(2,'0')
  const demoProgress = new Map()
  function observeDemo(mode, step, ended = false) {
    let progress = demoProgress.get(mode)
    if (progress?.last === step && !ended) return
    const signal = (kind, detail = {}) => diagram.dispatchEvent(new CustomEvent('portfolio:idc', {
      bubbles: true, detail: {kind, mode, ...detail},
    }))
    if (!progress || (progress.completed && step === 1 && progress.last !== 1)) {
      progress = {steps: new Set(), completed: false, last: 0}
      demoProgress.set(mode, progress)
      signal('start')
    }
    progress.last = step
    if (!progress.steps.has(step)) {
      progress.steps.add(step)
      signal('step', {step})
    }
    const atEnd = mode === 'manual' ? step === phases.length : ended
    const complete = atEnd && (mode === 'autoplay' || progress.steps.size === phases.length)
    if (complete && !progress.completed) {
      progress.completed = true
      signal('complete', {outcome: mode === 'autoplay' ? 'end' : 'sequence'})
    }
  }

  function controls(){
    const zh=document.documentElement.lang==='zh'
    const words=zh?[renderer?'自动播放':'播放推理过程','暂停','继续播放','重新播放']:[renderer?'Autoplay':'Play inference','Pause','Resume','Replay']
    const label=playing?1:elapsed===0?0:elapsed>=lengthMs?3:2
    play.querySelector('span').textContent=words[label]
    attr(play.querySelector('path'),'d',playing?'M3 2h4v12H3zM9 2h4v12H9z':'M3 1v14l11-7Z')
    prev.disabled=current<=0
    next.disabled=current===phases.length-1
    position.textContent=current<0?(zh?'共 6 步':'6 steps'):pad(current+1)+' / '+pad(phases.length)
    route.textContent=current<0?'':phases[current][zh?'zh':'en']
  }

  function enter({i,layer,direction}){
    current=i
    diagram.dataset.direction=direction
    diagram.dataset.step=i+1
    for(const plane of planes)plane.classList.toggle('active',Number(plane.dataset.plane)===layer)
    for(const button of labels)attr(button,'aria-pressed',Number(button.dataset.layer)===layer)
    notes.forEach((note,j)=>note.classList.toggle('active',j===i))
    // Reset the previous output colour and any partial drawing when replaying
    // or seeking. A frame should look the same whichever step preceded it.
    if(layer!==4){
      for(const line of lines){
        line.removeAttribute('stroke-dasharray')
        line.removeAttribute('stroke-dashoffset')
        line.removeAttribute('stroke')
      }
      bubble.removeAttribute('transform')
      bubble.removeAttribute('opacity')
      attr(bubble.firstElementChild,'fill','url(#copper)')
    }
    if(layer!==2)cores.forEach(core=>core.removeAttribute('fill'))
    steps.forEach((step,j)=>{
      step.style.setProperty('--fill',j<i?'100%':'0%')
      if(i===j)attr(step,'aria-current','step')
      else step.removeAttribute('aria-current')
    })
    // The lightning bolt is the supply connection, not a request to the facility.
    if(!renderer&&(i===0||i>=2)){
      const from=i===0?406:94+(4-phases[i-1].layer)*104
      const to=i===0?302:94+(4-layer)*104
      for(const path of traces)attr(path,'d','M38 '+from+' C-32 '+from+' -32 '+to+' 34 '+to)
      distance=track.getTotalLength()
    }
    controls()
  }

  function render(source='refresh'){
    if(!renderer && !playing && elapsed===0){
      enter({i:-1,layer:0,direction:'overview'})
      return
    }
    const frame=sample(elapsed)
    const {i,layer,direction,progress}=frame
    if(current!==i)enter(frame)
    steps[i].style.setProperty('--fill',(progress*100).toFixed(2)+'%')
    if(renderer){
      renderer({...frame,elapsed,source})
      return
    }
    const fixed=motion.matches
    const t=fixed ? .58 : progress
    const time=fixed?900:elapsed
    const wave=n=>(1-Math.cos(n*Math.PI*2))/2
    // A travelling row of LEDs and rising conductors make the support layer
    // distinct from the API request and the returning stream.
    attr(power,'stroke-dashoffset',-time*.052)
    attr(power,'opacity',i===0?1:.55)
    rack.forEach((path,k)=>attr(path,'opacity',.24+.76*wave(time/880-k*.18)))
    attr(scan,'stroke-dasharray','.32 1')
    attr(scan,'stroke-dashoffset',.32-1.32*((t*2)%1))

    if(layer===4){
      const output=i===5
      const draw=output?t*1.58:smooth(t*2.2)
      lines.forEach((line,k)=>{
        attr(line,'stroke-dasharray','1 1')
        attr(line,'stroke-dashoffset',1-smooth((draw-k*.29)*2.35))
        attr(line,'stroke',output?'#79efdc':'#ffdaa3')
      })
      const amount=smooth(t*2.3)
      attr(bubble,'transform','translate(0 '+((output?1:-1)*18*(1-amount))+')')
      attr(bubble,'opacity',.26+.74*amount)
      attr(bubble.firstElementChild,'fill',output?'#188e86':'url(#copper)')
    }
    if(layer===3){
      attr(routes,'stroke-dashoffset',(i===4?1:-1)*t*4)
      const radius=wave(t*2)
      attr(ring,'rx',20+radius*78)
      attr(ring,'ry',9+radius*32)
      attr(ring,'opacity',1-radius*.55)
    }
    if(layer===2){
      attr(bus,'stroke-dashoffset',-t*210)
      cores.forEach((core,k)=>{
        const x=k%4,y=Math.floor(k/4)
        attr(core,'fill',wave(t*3-(x+y)*.12)>.46?'#ffec98':'#c16324')
      })
    }
    // Two passes with a directional marker, a persistent rail and a bright
    // trail. All geometry comes from one clock, including pause and resume.
    attr(pulse,'opacity',i===1?0:1)
    if(i!==1){
      const pos=fixed ? .5 : t===1 ? 1 : smooth((t*2)%1)
      const point=track.getPointAtLength(pos*distance)
      attr(packet,'transform','translate('+point.x+' '+point.y+') rotate('+(direction==='up'?180:0)+')')
      attr(tail,'stroke-dashoffset',.23-pos)
    }
  }
  const now=()=>Math.min(lengthMs,performance.now()-started)
  function tick(){
    elapsed=now()
    render('tick')
    observeDemo('autoplay', current + 1, elapsed === lengthMs)
    if(elapsed<lengthMs)raf=requestAnimationFrame(tick)
    else{playing=false;controls()}
  }
  function pause(){
    if(!playing)return
    cancelAnimationFrame(raf)
    playing=false
    elapsed=now()
    render('pause')
    controls()
  }
  function seek(ms,source='scroll'){
    const update=playing||elapsed===0||elapsed===lengthMs
    if(playing)cancelAnimationFrame(raf)
    playing=false
    elapsed=Math.max(0,Math.min(lengthMs,ms))
    render(source)
    if (source === 'step' || source === 'scrub') observeDemo('manual', current + 1)
    else if (elapsed > 0) observeDemo('scroll', current + 1, elapsed === lengthMs)
    if(update||elapsed===0||elapsed===lengthMs||source==='step')controls()
  }
  function select(i){
    if(i<0||i>=phases.length)return
    seek(timeAt(i,renderer?(i===1?.85:.5):.24),'step')
  }
  play.addEventListener('click',()=>{
    if(playing){pause();return}
    if(elapsed>=lengthMs)elapsed=0
    if(demoProgress.get('autoplay')?.completed)demoProgress.delete('autoplay')
    const box=diagram.getBoundingClientRect()
    const header=document.querySelector('.site-head').offsetHeight
    if(!diagram.closest('.depth-ready') && (box.top<header-1 || box.bottom>innerHeight+1)){
      diagram.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'})
    }
    started=performance.now()-elapsed
    playing=true
    tick()
    controls()
  })
  prev.addEventListener('click',()=>select(current-1))
  next.addEventListener('click',()=>select(current+1))
  steps.forEach((step,i)=>step.addEventListener('click',()=>select(i)))
  bindTimeline(one('.stack-progress'),seek)
  labels.forEach(button=>{
    const layer=Number(button.dataset.layer)
    const plane=one('[data-plane="'+layer+'"]')
    button.addEventListener('click',()=>select(phases.findIndex(phase=>phase.layer===layer)))
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')plane.classList.add('hovering')})
    button.addEventListener('pointerleave',()=>plane.classList.remove('hovering'))
  })
  motion.addEventListener('change',()=>render())
  document.addEventListener('field-notes:language',controls)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  window.addEventListener('pagehide',pause)
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)pause()
  }).observe(diagram)
  diagram.classList.add('ready')
  one('.stack-player').hidden=false
  render()
  return {
    pause,play,seek,lengthMs,get time(){return elapsed},get playing(){return playing},get ended(){return elapsed>=lengthMs},
    setRenderer(draw){
      renderer=draw
      current=null
      render()
    }
  }
}

if(typeof document!=='undefined'){
  const track=document.getElementById('ai-stack')
  if(track){
    const player=install(track.querySelector('.ai-stack'))
    // Browser scroll restoration runs before the lazy scene is ready. Reserve
    // its native scroll range so a reload partway through the film stays there.
    const navigation=performance.getEntriesByType('navigation')[0]?.type
    // Installing the controls collapses the six static captions. Realign
    // a direct record link once, leaving history restoration untouched.
    if(navigation==='navigate'){
      const record=document.querySelector('.rotation-record:target:not(#idc)')
      if(record)record.scrollIntoView({behavior:'instant'})
    }
    if((navigation==='reload'||navigation==='back_forward')&&'WebGL2RenderingContext' in window)
      track.classList.add('restore-walk')
    // The original player remains usable even without WebGL or the tour bundle.
    import('/src/idc/tour.js').then(({mount})=>mount(track,player))
      .catch(()=>track.classList.remove('depth-ready','restore-walk'))
  }
}
