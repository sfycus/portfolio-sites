const santaEscape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const santaReady='Нажми «Смотреть поздравление», чтобы послушать новогоднее письмо.';
const santaGreeting='Здравствуй! Это я, Дед Мороз. Снегирь рассказал мне о твоём новогоднем приключении. Вот это работа! Желаю тебе чудес, верных друзей и радостных открытий. С Новым годом!';

/** One packaged recording works for every player, route and completed task count. */
export function santaMessage(){return santaGreeting;}

export function renderSantaFinale({videoUrl='./assets/ded-moroz.mp4',posterUrl='./assets/ded-moroz-poster.jpg',audioUrl='./assets/ded-moroz-greeting.mp3?v=1.23.0'}={}){
  return `<section class="santa-finale" data-santa-finale data-santa-state="idle" aria-label="Поздравление Деда Мороза"><span class="eyebrow red">Письмо из терема</span><h2>С Новым годом!</h2><p class="santa-copy">Снегирь передал твоё письмо. Дед Мороз уже ждёт. Нажми «Смотреть поздравление».</p><div class="santa-stage"><video data-santa-video muted loop playsinline preload="none" poster="${santaEscape(posterUrl)}" aria-label="Анимированный Дед Мороз у новогодней ёлки"><source src="${santaEscape(videoUrl)}" type="video/mp4">Поздравление можно прочитать ниже.</video><span class="santa-stage-label" aria-hidden="true">Северный терем</span></div><audio data-santa-audio preload="none"><source src="${santaEscape(audioUrl)}" type="audio/mpeg"></audio><div class="santa-controls"><button type="button" class="button" data-action="santa-play">Смотреть поздравление</button><button type="button" class="text-button" data-action="santa-stop" disabled>Остановить</button><button type="button" class="text-button" data-action="santa-replay" disabled>Ещё раз</button></div><p class="santa-status" data-santa-status role="status" aria-live="polite">${santaReady}</p><details class="santa-transcript"><summary>Текст поздравления</summary><p>${santaEscape(santaGreeting)}</p></details><details class="santa-voice-note"><summary>Взрослым об озвучке</summary><p>Для всех игроков звучит одно поздравление Деда Мороза без имён. Запись входит в игру и работает без интернета в скачанном файле.</p></details></section>`;
}

/** Construction and sync stay silent. Only a visible play button starts media. */
export function createSantaPlayer({root,onBeforePlay=()=>{},onChange=()=>{},timers}={}){
  const clock=timers||{setTimeout:(...args)=>globalThis.setTimeout(...args),clearTimeout:id=>globalThis.clearTimeout(id)};
  const doc=root?.ownerDocument||globalThis.document,win=doc?.defaultView||globalThis;
  let video=null,audio=null,audioEnded=null,audioError=null,videoError=null,timer=null,serial=0,started=false,bound=false,destroyed=false,view='idle';
  let settings={active:false,motionEnabled:true};
  let snapshot={playing:false,speaking:false,message:santaReady,voiceAvailable:false},last=JSON.stringify(snapshot);
  const state=()=>({...snapshot});
  function emit(){
    if(destroyed)return;
    root?.querySelector?.('[data-santa-finale]')?.setAttribute?.('data-santa-state',view);
    const status=root?.querySelector?.('[data-santa-status]');if(status)status.textContent=snapshot.message;
    for(const b of root?.querySelectorAll?.('[data-action="santa-play"]')||[])b.disabled=snapshot.playing;
    for(const b of root?.querySelectorAll?.('[data-action="santa-stop"]')||[])b.disabled=!snapshot.playing;
    for(const b of root?.querySelectorAll?.('[data-action="santa-replay"]')||[])b.disabled=!started;
    const next=JSON.stringify(snapshot);if(next===last)return;last=next;try{onChange(state());}catch{}
  }
  function pause(media){try{media?.pause?.();}catch{}try{if(media)media.currentTime=0;}catch{}}
  function unbindAudio(){audio?.removeEventListener?.('ended',audioEnded);audio?.removeEventListener?.('error',audioError);audioEnded=null;audioError=null;}
  function halt(message,nextView='idle'){
    const wasActive=snapshot.playing;serial++;if(timer!==null)clock.clearTimeout(timer);timer=null;
    unbindAudio();pause(audio);pause(video);view=nextView;snapshot={...snapshot,playing:false,speaking:false,...(message&&wasActive?{message}:{})};emit();
  }
  const stop=()=>halt('Поздравление остановлено. Нажми «Ещё раз», чтобы начать сначала.');
  const lifecycle=()=>{if(snapshot.playing)stop();};
  const visibility=()=>{if(doc?.hidden)lifecycle();};
  function sync(options={}){
    if(destroyed)return state();
    if(!bound){bound=true;doc?.addEventListener?.('visibilitychange',visibility);win?.addEventListener?.('pagehide',lifecycle);win?.addEventListener?.('blur',lifecycle);}
    const next={active:options.active===true,motionEnabled:options.motionEnabled!==false};
    const nextVideo=root?.querySelector?.('[data-santa-video]')||null,candidate=root?.querySelector?.('[data-santa-audio]')||null,nextAudio=candidate&&candidate.isConnected!==false&&typeof candidate.play==='function'?candidate:null;
    const changed=video!==nextVideo||audio!==nextAudio||next.motionEnabled!==settings.motionEnabled;
    if(changed||!next.active||doc?.hidden||nextVideo?.isConnected===false)halt();
    if(audio!==nextAudio){unbindAudio();audio=nextAudio;started=false;if(audio){audio.autoplay=false;audio.loop=false;audio.muted=false;audio.volume=1;}}
    if(video!==nextVideo){video?.removeEventListener?.('error',videoError);video=nextVideo;started=false;if(video){video.muted=true;video.loop=true;video.playsInline=true;video.autoplay=false;videoError=()=>{if(snapshot.playing)halt('Не удалось открыть видеоряд. Текст поздравления остаётся ниже.','error');};video.addEventListener?.('error',videoError);}}
    settings=next;if(changed){started=false;view='idle';snapshot={...snapshot,message:santaReady};}
    snapshot={...snapshot,voiceAvailable:!!audio};emit();return state();
  }
  function play(){
    if(destroyed||!settings.active||doc?.hidden||!video||video.isConnected===false)return Promise.resolve(false);
    halt();const current=++serial,clip=video,recording=audio,canMove=settings.motionEnabled&&typeof clip.play==='function';
    if(!recording&&!canMove){view='error';snapshot={...snapshot,message:'Не удалось открыть озвучку. Поздравление можно прочитать ниже.'};emit();return Promise.resolve(false);}
    started=true;view='playing';
    snapshot={...snapshot,playing:true,speaking:!!recording,voiceAvailable:!!recording,message:recording?'Дед Мороз поздравляет тебя. Можно остановить поздравление.':'Не удалось открыть озвучку. Посмотри анимацию и прочитай поздравление ниже.'};
    for(const [key,value] of Object.entries({'voice-name':recording?'Дед Мороз':'','voice-locale':recording?'ru-RU':'','voice-mode':recording?'recorded':'silent','voice-rate':'','voice-pitch':''}))clip.setAttribute?.('data-santa-'+key,value);
    try{onBeforePlay();}catch{halt('Не удалось начать поздравление. Текст остаётся ниже.','error');return Promise.resolve(false);}
    if(current!==serial)return Promise.resolve(false);
    if(recording){audioEnded=()=>{if(current===serial&&audio===recording&&recording.ended!==false)halt('Поздравление закончено. С Новым годом! Можно послушать ещё раз.','ended');};audioError=()=>{if(current===serial&&audio===recording)halt('Не удалось включить озвучку. Попробуй ещё раз или прочитай поздравление ниже.','error');};recording.addEventListener?.('ended',audioEnded);recording.addEventListener?.('error',audioError);}
    let audioRequest,videoRequest;try{if(recording)audioRequest=recording.play();if(canMove)videoRequest=clip.play();}catch{halt('Не удалось включить поздравление. Попробуй ещё раз или прочитай текст ниже.','error');return Promise.resolve(false);}
    if(current!==serial)return Promise.resolve(false);
    timer=clock.setTimeout(()=>{if(current===serial)halt(recording?'Не удалось завершить озвучку. Полный текст можно прочитать ниже.':'Поздравление закончено. С Новым годом!',recording?'error':'ended');},recording?60000:24000);emit();
    return Promise.all([Promise.resolve(audioRequest),Promise.resolve(videoRequest)]).then(()=>current===serial&&snapshot.playing,()=>{if(current===serial)halt('Браузер не смог включить поздравление. Попробуй ещё раз или прочитай текст ниже.','error');return false;});
  }
  function destroy(){if(destroyed)return;halt();destroyed=true;video?.removeEventListener?.('error',videoError);doc?.removeEventListener?.('visibilitychange',visibility);win?.removeEventListener?.('pagehide',lifecycle);win?.removeEventListener?.('blur',lifecycle);video=null;audio=null;}
  return {sync,play,stop,destroy,state};
}
