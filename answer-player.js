(() => {
  'use strict';
  const player = document.querySelector('[data-answer-player]');
  if (!player) return;
  const $ = selector => player.querySelector(selector);
  const caseStudy = document.body.dataset.case === 'enno';
  const local = (zh, en) => document.documentElement.lang === 'zh' ? zh : en;
  const query = new URLSearchParams(location.search);
  const pad = n => String(n).padStart(2, '0');
  const clock = seconds => '0:' + pad(Math.floor(seconds));
  const frameSeconds = 2;

  // Numbers refer to artboards, not their positions in the prototype sidebar.
  // Each cut and its 4-column contact sheet share this exact sequence.
  const cuts = {
    dinner1: [5,32,22,21,19,18,17,16,15,1],
    dinner3: [5,33,31,20,30,29,28,27,26,25,24,23],
    film1: [48,46,41,40,39,38,37,36,35,14,34],
    film3: [48,47,13,12,11,10,9,8,45,44,7,6,43,42],
    start: [62,63,61,60,59,58,57,56,55,54,53,52,51,50,49,48],
    friends: [2,3,4]
  };
  const subjects = {
    dinner: ['餐厅','Dinner'], film: ['电影','Film'],
    start: ['初始偏好','Preferences'], friends: ['好友','Friends']
  };
  const copy = {};
  function cue(ids, zh, en) {
    for (const id of ids) copy[id] = [zh, en];
  }
  cue([5], '选择餐厅', 'Choosing a restaurant');
  cue([48], '选择电影', 'Choosing a film');
  cue([32,33,46,47], '一项推荐或三个备选', 'One suggestion or a shortlist');
  cue([22,25], '选择用餐同伴', 'Select dinner companions');
  cue([21,31], '约定见面时间', 'Set a meeting time');
  cue([19,20], '设定人均预算', 'Set a budget per person');
  cue([18,30], '选择至多三种菜系', 'Choose up to three cuisines');
  cue([17,29], '选定用餐地点', 'Choose a location');
  cue([16,24], '选择用餐氛围', 'Choose a dining atmosphere');
  cue([15,28], '选择餐厅服务', 'Select dining services');
  cue([27], '从三家餐厅中选择，或继续筛选', 'Choose one of three restaurants or refine the list');
  cue([26,44], '排除一个选项', 'Rule out one option');
  cue([1,23], '今晚的餐厅', 'Tonight’s table');
  cue([41,13], '真人电影或动画', 'Live action or animation');
  cue([40,12], '选择电影类型', 'Pick a genre');
  cue([39,11], '选择影片语言', 'Choose a language');
  cue([38,10], '选择上映时间范围', 'Select a release period');
  cue([37,9], '选择电影分级', 'Choose an age rating');
  cue([36,7], '是否偏好系列电影', 'Preference for a film series');
  cue([35,6], '选择偏好的结局', 'Choose a type of ending');
  cue([14,8], '选择播放格式', 'Pick a viewing format');
  cue([45], '从三部影片中选择，或继续筛选', 'Choose one of three films or refine the list');
  cue([43], '选择主演年龄段', 'Pick an age range for the lead');
  cue([34,42], '今晚的电影', 'Tonight’s film');
  cue([62], '从欢迎页进入', 'Open Answer');
  cue([63], '创建账户', 'Create an account');
  cue([61], '填写个人资料', 'Complete a profile');
  cue([60], '常吃的菜系', 'Favourite cuisines');
  cue([59], '喜欢的口味', 'Favourite flavours');
  cue([58], '宗教饮食习惯', 'Religious dietary practices');
  cue([57], '素食偏好', 'Vegetarian preferences');
  cue([56], '食物过敏', 'Food allergies');
  cue([55], '不喜欢的食材', 'Foods to avoid');
  cue([54], '生食偏好', 'Raw food preferences');
  cue([53], '常看的电影类型', 'Favourite genres');
  cue([52], '喜欢的演员', 'Favourite actors');
  cue([51], '喜欢的导演', 'Favourite directors');
  cue([50], '理想片长', 'Preferred running time');
  cue([49], '语言和字幕', 'Language and subtitles');
  cue([2], '个人主页与收藏', 'Profile and favourites');
  cue([3], '查看消息列表', 'Open messages');
  cue([4], '约朋友一起吃饭', 'Make dinner plans');

  const stage = $('.answer-studio');
  const video = $('video');
  const still = $('.answer-reel');
  const touch = $('.answer-touch');
  const tap = $('.answer-tap');
  const switcher = $('.answer-switches');
  switcher.innerHTML = '<div class="answer-tabs" role="group"></div><div class="answer-quantities" role="group"></div>';
  const tabs = $('.answer-tabs');
  const quantities = $('.answer-quantities');
  const transport = $('.answer-playback');
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12H20M13 5l7 7-7 7"/></svg>';
  transport.innerHTML = [
    '<div class="answer-cue"><span class="answer-caption" aria-live="polite"></span><span class="answer-counter"></span></div>',
    '<input type="range" class="answer-timeline" min="0" step="0.05" value="0">',
    '<div class="answer-transport">',
    '<button type="button" class="answer-play"><svg viewBox="0 0 18 18" aria-hidden="true"><path/></svg><span></span></button>',
    '<span class="answer-time"></span><div class="answer-keys">',
    '<button type="button" class="answer-step answer-prev">'+arrow+'</button>',
    '<button type="button" class="answer-step answer-next">'+arrow+'</button>',
    '</div></div><p class="answer-tip"></p>'
  ].join('');
  const previous = $('.answer-prev');
  const next = $('.answer-next');
  const play = $('.answer-play');
  const slider = $('.answer-timeline');
  const caption = $('.answer-caption');
  const time = $('.answer-time');
  const stepNumber = $('.answer-counter');
  const caseLink = $('[data-case-link]');
  const types = caseStudy ? Object.keys(subjects) : ['dinner','film'];
  let count = query.get('choices') === '1' ? 1 : 3;
  let subject = types.includes(query.get('story')) ? query.get('story') : 'dinner';
  let frames, duration, cut, lastIndex, elapsed = 0, playing = false, anim = 0;
  let selected = 1, excluded, manualResult = false;
  let origin = 0, playToken = 0, usingVideo = false, lastTick = 0, lastMedia = 0;
  const isFilm = () => subject === 'film';
  const isDecision = () => subject === 'dinner' || isFilm();
  const names = () => isFilm() ? ['RAW','Ema','Joker'] : ['Steak Frites','Nobo','Ding Dragon'];
  const index = () => Math.min(frames.length-1, Math.floor(elapsed / frameSeconds));
  const current = () => frames[index()];
  const isLast = () => index() === frames.length - 1;
  const results = () => [1,23,34,42].includes(current());
  const atEnd = () => elapsed >= duration;
  function button(parent, action) {
    const el = document.createElement('button');
    el.type = 'button';
    el.addEventListener('click', action);
    parent.append(el);
    return el;
  }
  for (const type of types) button(tabs, () => switchTo(type, count)).dataset.type = type;
  for (const n of [1,3]) {
    button(quantities, () => {
      if (n === count && index() === 1) return;
      switchTo(subject, n, 1);
    }).dataset.count = n;
  }
  function label(el, name) {
    el.title = name;
    el.setAttribute('aria-label', name);
  }
  function updateControls() {
    const title = playing ? local('暂停','Pause') : atEnd() ? local('重播','Replay')
      : elapsed > 0 ? local('继续播放','Resume') : local('播放演示','Play demo');
    play.querySelector('span').textContent = title;
    play.querySelector('path').setAttribute('d', playing ? 'M4 2h4v14H4zM11 2h4v14h-4z' : 'M3 1.5v15L16 9z');
    caption.setAttribute('aria-live',playing ? 'off' : 'polite');
    previous.disabled = index() === 0;
    next.disabled = isLast();
  }
  function translate() {
    label(tabs,local('演示场景','Walkthrough'));
    label(quantities,local('推荐数量','Number of suggestions'));
    for (const tab of tabs.children) {
      tab.textContent = local(...subjects[tab.dataset.type]);
      tab.setAttribute('aria-pressed',String(tab.dataset.type === subject));
    }
    for (const el of quantities.children) {
      el.textContent = el.dataset.count === '1' ? local('一项推荐','Suggest one') : local('三个备选','Show three');
      el.setAttribute('aria-pressed',String(Number(el.dataset.count) === count));
    }
    quantities.hidden = !isDecision();
    label(previous,local('上一步','Previous step'));
    label(next,local('下一步','Next step'));
    label(slider,local('演示进度','Walkthrough progress'));
    $('.answer-tip').textContent = isDecision()
      ? local('点选手机上的「1」「3」或推荐卡片。其余偏好已预设。','Tap 1, 3 or a card on the phone. Other preferences are preset.')
      : local('原型回放不会收集资料或发送消息。','This walkthrough collects no data and sends no messages.');
    if (caseLink) {
      const target = 'enno.html?story='+subject+'&choices='+count;
      caseLink.dataset.localLink = target+'#answer';
      caseLink.href = target+'&lang='+document.documentElement.lang+'#answer';
    }
    render(true);
  }

  // All hit regions are in the 428 × 926 design coordinate system.
  function area(name,x,y,w,h,action) {
    const el = button(touch,action);
    el.style.cssText = 'left:'+x/4.28+'%;top:'+y/9.26+'%;width:'+w/4.28+'%;height:'+h/9.26+'%';
    label(el,name);
    return el;
  }
  function pickCard(i) {
    selected = i;
    manualResult = true;
    pause();
    elapsed = duration;
    render(true);
  }
  function drawResult() {
    if (!manualResult || selected === 1) return;
    const box = document.createElement('div');
    box.className = 'answer-result';
    const cards = frames.indexOf(isFilm()?45:27);
    const image = document.createElement('img');
    image.src = still.src;
    image.alt = names()[selected];
    // Reuse the chosen card from the shortlist instead of inventing a recommendation.
    image.style.left = -((cards%4)*100+12)/.76+'%';
    image.style.top = -(Math.floor(cards/4)*100+14.35+selected*21.6)/.22+'%';
    box.append(image);
    touch.append(box);
  }
  function hotspots() {
    const hadFocus = touch.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    touch.replaceChildren();
    const n = current();
    let point = [214,711];
    const advance = () => seek(index()+1);
    const back = () => seek(index()-1);
    const forward = local('原型下一步','Next screen');
    if (n === 5 || n === 48) {
      point = [217,671];
      const start = isLast() ? () => switchTo('film',count) : advance;
      area(local('开始选择','Start choosing'),52,210,323,560,start);
    } else if (n === 2) {
      point = [264,854];
      area(local('查看偏好设置','See preferences'),339,44,88,94,()=>switchTo('start',count));
    } else if (n === 3) {
      point = [180,244];
      area(local('打开对话','Open chat'),30,182,368,124,advance);
    } else if (n === 4) {
      area(local('回到好友消息','Back to messages'),0,0,95,122,back);
    } else if (subject === 'start') {
      point = n === 62 ? [210,748] : [214,808];
      area(forward,31,630,365,245,advance);
    } else if (results()) {
      drawResult();
      area(local('重新选择','Choose again'),80,651,268,119,()=>switchTo(subject,count));
    } else if (n === 27 || n === 45) {
      point = [214,778];
      names().forEach((name,i) => area(local('选择 ','Choose ')+name,55,137+i*200,320,190,()=>pickCard(i)));
      area(local('继续筛选','Narrow down'),54,738,320,73,advance);
    } else {
      if ([32,33,46,47].includes(n)) {
        for (const [x,num] of [[41,1],[227,3]]) {
          const el = area(local('选','Choose ')+num,x,367,143,149,()=>switchTo(subject,num,1));
          el.setAttribute('aria-pressed',String(count===num));
        }
      }
      if (n === 26 || n === 44) {
        const options = [...names(),local('都保留','Keep all')];
        if (n === 26) [options[1],options[2]] = [options[2],options[1]];
        options.forEach((name,i)=>{
          const id = i===3 ? -1 : names().indexOf(name);
          const el = area((i===3?'':local('排除 ','Rule out '))+name,146,322+60*i,130,39,()=>{
            pause();
            excluded = id;
            selected = id===1 ? 0 : 1;
            manualResult = true;
            for (const opt of touch.querySelectorAll('.answer-option')) opt.setAttribute('aria-pressed',String(opt===el));
          });
          el.className='answer-option';
          el.textContent=name;
          el.setAttribute('aria-pressed',String(id===excluded));
        });
      }
      area(forward,75,657,278,93,advance);
      area(local('原型上一步','Back a screen'),115,751,198,60,back);
    }
    if (subject !== 'start' && n !== 4) {
      const dest = [['film',71],['dinner',148],['friends',225],['profile',303]];
      for (const [type,x] of dest) {
        const name = type === 'profile' ? local('个人主页','Profile') : local(...subjects[type]);
        area(local('原型导航 · ','App navigation · ')+name,x,814,76,79,()=>{
          if (!caseStudy && ['profile','friends'].includes(type)) {
            const link = document.createElement('a');
            link.href = 'enno.html?story=friends&step='+(type==='profile'?0:1)+'&lang='+document.documentElement.lang+'#answer';
            player.append(link);
            link.click();
            link.remove();
          } else if (type==='friends' || type==='profile') switchTo('friends',count,type==='profile'?0:1);
          else switchTo(type,count);
        });
      }
    }
    tap.style.left=point[0]/4.28+'%';
    tap.style.top=point[1]/9.26+'%';
    if (hadFocus) play.focus({preventScroll:true});
  }
  function render(force=false) {
    const i = index();
    if (i !== lastIndex || force) {
      lastIndex = i;
      const n = current();
      const title = local(...copy[n]) + (results() ? ' · '+names()[selected] : '');
      caption.textContent = title;
      still.alt = 'Answer · '+title;
      stepNumber.textContent = pad(i+1)+' / '+pad(frames.length);
      slider.setAttribute('aria-valuetext',stepNumber.textContent+' · '+title);
      still.style.transform = 'translate('+(-25*(i%4))+'%,'+(-100*Math.floor(i/4)/Math.ceil(frames.length/4))+'%)';
      updateControls();
      hotspots();
    }
    time.textContent = clock(elapsed)+' / '+clock(duration);
    slider.value = elapsed;
    slider.style.setProperty('--elapsed',elapsed/duration*100+'%');
    tap.classList.toggle('is-tapping',playing && !isLast() && elapsed%frameSeconds >= frameSeconds-.58);
    if (caseStudy) player.dispatchEvent(new CustomEvent('answer:frame',{
      detail:{index:i,count:frames.length,cut,progress:elapsed/duration,playing}
    }));
  }
  function pause() {
    playing = false;
    playToken++;
    usingVideo = false;
    cancelAnimationFrame(anim);
    video.pause();
    video.classList.remove('answer-running');
    tap.classList.remove('is-tapping');
    updateControls();
  }
  function seek(i) {
    pause();
    elapsed = Math.min(duration-frameSeconds,Math.max(0,i*frameSeconds));
    if ([27,45].includes(frames[index()])) {
      manualResult=false;
      selected=1;
      excluded=isFilm()?0:2;
    }
    render(true);
  }
  function switchTo(type,number,start=0) {
    if (frames) pause();
    subject=type;
    count=number;
    cut=subject+(isDecision()?count:'');
    player.dataset.story=cut;
    frames=cuts[cut];
    selected=1;
    excluded=isFilm()?0:2;
    manualResult=false;
    duration=frames.length*frameSeconds;
    elapsed=Math.min(duration-frameSeconds,Math.max(0,start*frameSeconds));
    slider.max=duration;
    if (video.dataset.cut && video.dataset.cut!==cut) {
      video.removeAttribute('src');
      video.removeAttribute('data-cut');
      video.load();
    }
    still.height=Math.ceil(frames.length/4)*926;
    still.src='assets/answer-'+cut+'.webp';
    translate();
  }

  // Start instantly from the matching sheet. Switch to the native video clock
  // once decoding is ready. Slow connections and low-power mode keep all controls.
  function tick(now) {
    if (!playing) return;
    if (usingVideo && (video.ended || (now-lastTick>750 && lastMedia===video.currentTime))) {
      if (video.ended) elapsed=duration;
      origin=now-elapsed*1000;
      usingVideo=false;
      video.pause();
      video.classList.remove('answer-running');
    }
    if (usingVideo && video.currentTime!==lastMedia) {
      lastTick=now;
      lastMedia=video.currentTime;
    }
    elapsed=Math.min(duration,usingVideo ? video.currentTime : Math.max(0,(now-origin)/1000));
    render();
    if (atEnd()) { pause(); return; }
    anim=requestAnimationFrame(tick);
  }
  function startPlaying() {
    if (playing) return;
    if (atEnd()) switchTo(subject,count);
    const bounds = stage.getBoundingClientRect();
    if (!player.closest('.folio-track') && (bounds.top < 74 || bounds.bottom > innerHeight - 6)) {
      const mobile = matchMedia('(max-width:760px)').matches;
      const fits = bounds.bottom - switcher.getBoundingClientRect().top + 108 < innerHeight;
      const target = mobile ? (fits ? switcher : $('.answer-transport')) : stage;
      target.scrollIntoView({block:'start',behavior:'instant'});
    }
    playing=true;
    const token=++playToken;
    origin=performance.now()-elapsed*1000;
    updateControls();
    anim=requestAnimationFrame(tick);
    if (!video.canPlayType('video/mp4')) return;
    if (video.dataset.cut!==cut) {
      video.dataset.cut=cut;
      video.src='assets/answer-'+cut+'.mp4';
    }
    video.muted=true;
    if (video.readyState >= 1) video.currentTime=elapsed;
    video.play().then(()=>{
      if (token!==playToken || !playing) return;
      if (Math.abs(video.currentTime-elapsed)>.08) video.currentTime=elapsed;
      lastMedia=video.currentTime;
      lastTick=performance.now();
      usingVideo=true;
      video.classList.add('answer-running');
    }).catch(()=>{ /* Inline playback unavailable. The synchronized sheet keeps playing. */ });
  }
  const toggle = () => playing ? pause() : startPlaying();
  play.addEventListener('click',toggle);
  previous.addEventListener('click',()=>seek(index()-1));
  next.addEventListener('click',()=>seek(index()+1));
  slider.addEventListener('input',()=>{
    pause();
    elapsed=Number(slider.value);
    if (index()===frames.length-1) updateControls();
    render();
  });
  player.addEventListener('keydown',event=>{
    if (event.target===slider || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault();
      seek(index()+(event.key==='ArrowRight'?1:-1));
    }
  });
  if (caseStudy) {
    player.addEventListener('answer:read',()=>render());
    player.addEventListener('answer:travel',event=>{
      pause();
      elapsed=Math.min(1,Math.max(0,event.detail))*duration;
      render();
      updateControls();
    });
  }
  player.addEventListener('answer:pause',pause);
  player.addEventListener('answer:play',()=>{
    play.focus({preventScroll:true});
    startPlaying();
  });
  document.addEventListener('field-notes:language',translate);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
  window.addEventListener('pagehide',pause);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      if (playing && !entry.isIntersecting) pause();
    }).observe(stage);
  }
  // Let the light move across the glass without moving touch targets.
  const shine = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  stage.addEventListener('pointermove',event=>{
    if (!shine.matches) return;
    const b=stage.getBoundingClientRect();
    stage.style.setProperty('--shine-x',((event.clientX-b.x)/b.width*100).toFixed(1)+'%');
    stage.style.setProperty('--shine-y',((event.clientY-b.y)/b.height*100).toFixed(1)+'%');
  });
  switchTo(subject,count,Number.parseInt(query.get('step'),10)||0);
})();
